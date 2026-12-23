from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config.config import get_settings
from app.config.security import create_access_token, decode_access_token
from app.database.session import get_db
from app.models import User
from app.schemas.schemas import GoogleChallengeOut, GoogleLogin, TokenOut, UserOut
from app.services import google_auth
from app.services.rate_limit import limit

router = APIRouter(prefix="/api/auth", tags=["auth"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    uid = decode_access_token(credentials.credentials) if credentials else None
    user = db.get(User, uid) if uid else None
    if not user or not user.google_sub or not user.is_verified:
        raise HTTPException(401, "Sign in with Google", headers={"WWW-Authenticate": "Bearer"})
    if user.role == "host" and user.email != get_settings().host_email.strip().lower():
        raise HTTPException(403, "Host account is no longer configured")
    return user


def require_host(user: User = Depends(get_current_user)) -> User:
    if user.role != "host":
        raise HTTPException(403, "Host access required")
    return user


def _validate_origin(request: Request) -> None:
    # This is the JSON/JavaScript callback flow, not the GIS form-POST redirect flow.
    origin = request.headers.get("origin")
    if origin and origin not in get_settings().origins:
        raise HTTPException(403, "Request origin is not allowed")
    if request.headers.get("sec-fetch-site") == "cross-site" and not origin:
        raise HTTPException(403, "Request origin is required")


def throttle(request: Request, action: str):
    ip = request.client.host if request.client else "unknown"
    limit(f"google:{action}:ip:{ip}", 60, 300)


@router.post("/google/challenge", response_model=GoogleChallengeOut)
def google_challenge(request: Request, response: Response, db: Session = Depends(get_db)):
    _validate_origin(request)
    throttle(request, "challenge")
    nonce, expires_in = google_auth.issue_nonce(db)
    response.headers["Cache-Control"] = "no-store"
    return GoogleChallengeOut(nonce=nonce, expires_in=expires_in)


@router.post("/google", response_model=TokenOut)
def google_login(payload: GoogleLogin, request: Request, response: Response, db: Session = Depends(get_db)):
    _validate_origin(request)
    throttle(request, "login")
    identity = google_auth.verify_google_credential(payload.credential)
    google_auth.consume_nonce(db, identity.nonce)
    # The database transaction has a write lock from nonce consumption.
    # Resolve by Google's stable subject, never just by a claimed email address.
    user = db.scalar(select(User).where(User.google_sub == identity.sub))
    email_owner = db.scalar(select(User).where(User.email == identity.email))
    host_email = get_settings().host_email.strip().lower()
    is_host = bool(host_email and identity.email == host_email)

    if email_owner and (user is None or email_owner.id != user.id):
        if user is not None or email_owner.google_sub:
            raise HTTPException(409, "Email belongs to another Google identity")
        # V2 verified Gmail accounts can link to their Google-controlled address.
        # Old Workspace users require explicit operator-reviewed account linking.
        if not (identity.is_gmail and email_owner.is_verified) and not (
            is_host and email_owner.role == "host"
        ):
            raise HTTPException(409, "Existing account requires reviewed migration")
        user = email_owner
    if user and user.role == "host" and not is_host:
        raise HTTPException(403, "Host account is no longer configured")
    if is_host:
        existing_host = db.scalar(select(User).where(User.role == "host"))
        if existing_host and (user is None or existing_host.id != user.id):
            raise HTTPException(409, "A different Host already exists")
    if not user:
        user = User(
            email=identity.email,
            google_sub=identity.sub,
            full_name=identity.full_name,
            role="host" if is_host else "user",
            is_verified=True,
        )
        db.add(user)
    else:
        user.google_sub = identity.sub
        user.email = identity.email
        user.full_name = identity.full_name
        user.is_verified = True
        user.role = "host" if is_host else "user"
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Account state changed; try signing in again") from exc
    response.headers["Cache-Control"] = "no-store"
    return TokenOut(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
