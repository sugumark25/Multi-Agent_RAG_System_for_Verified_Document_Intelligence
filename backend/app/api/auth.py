import logging
import random
from pydantic import BaseModel

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)
from fastapi.security import (
    OAuth2PasswordBearer,
)
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import User
from app.schemas.schemas import (
    UserCreate,
    UserLogin,
    TokenOut,
    UserOut,
)
from app.config.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
)
from app.services.email_service import send_verification_email
from app.config.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/auth",
    tags=["auth"],
)

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login"
)


class VerifyPayload(BaseModel):
    email: str
    code: str


def is_allowed_email(email: str) -> bool:
    if not settings.allowed_email_domains:
        return True
    domains = [d.strip().lower() for d in settings.allowed_email_domains.split(",") if d.strip()]
    if not domains:
        return True
    email_domain = email.split("@")[-1].strip().lower()
    return email_domain in domains


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    user_id = decode_access_token(token)

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
        )

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="User not found",
        )

    if not user.is_verified:
        raise HTTPException(
            status_code=403,
            detail="Email verification required",
        )

    return user


def require_admin(
    user: User = Depends(get_current_user),
):
    if user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin access required",
        )
    return user


@router.post(
    "/register",
    response_model=TokenOut,
)
def register(
    payload: UserCreate,
    db: Session = Depends(get_db),
):
    if not is_allowed_email(payload.email):
        raise HTTPException(
            status_code=400,
            detail=f"Registration restricted. Only emails from {settings.allowed_email_domains} are allowed.",
        )

    existing_user = (
        db.query(User).filter(User.email == payload.email).first()
    )

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered",
        )

    # Generate 6-digit verification code
    otp = str(random.randint(100000, 999999))

    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        role="user",
        is_verified=False,
        verification_code=otp,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Dispatch verification code via email
    send_verification_email(user.email, otp)

    token = create_access_token(user.id)

    return TokenOut(
        access_token=token,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/login",
    response_model=TokenOut,
)
def login(
    payload: UserLogin,
    db: Session = Depends(get_db),
):
    if not is_allowed_email(payload.email):
        raise HTTPException(
            status_code=400,
            detail=f"Login restricted. Only emails from {settings.allowed_email_domains} are allowed.",
        )

    user = db.query(User).filter(User.email == payload.email).first()

    if (
        not user
        or not verify_password(
            payload.password,
            user.hashed_password,
        )
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password",
        )

    if not user.is_verified:
        raise HTTPException(
            status_code=403,
            detail="Email verification required",
        )

    token = create_access_token(user.id)

    return TokenOut(
        access_token=token,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/verify",
    response_model=TokenOut,
)
def verify_otp(
    payload: VerifyPayload,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    if user.is_verified:
        token = create_access_token(user.id)
        return TokenOut(
            access_token=token,
            user=UserOut.model_validate(user),
        )

    if not user.verification_code or user.verification_code != payload.code.strip():
        raise HTTPException(
            status_code=400,
            detail="Invalid verification code",
        )

    user.is_verified = True
    user.verification_code = None
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return TokenOut(
        access_token=token,
        user=UserOut.model_validate(user),
    )


@router.get(
    "/me",
    response_model=UserOut,
)
def me(
    user: User = Depends(get_current_user),
):
    return UserOut.model_validate(user)