import hashlib
import secrets
import time
from dataclasses import dataclass

from fastapi import HTTPException
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport.requests import Request
from google.oauth2 import id_token
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.config.config import get_settings
from app.models import GoogleLoginChallenge


@dataclass(frozen=True)
class GoogleIdentity:
    sub: str
    email: str
    full_name: str
    nonce: str
    is_gmail: bool


def _nonce_hash(nonce: str) -> str:
    return hashlib.sha256(nonce.encode()).hexdigest()


class GoogleRequest(Request):
    """Bound the network time for fetching Google's signing certificates."""

    def __call__(self, *args, **kwargs):
        kwargs["timeout"] = 10
        return super().__call__(*args, **kwargs)


def issue_nonce(db: Session) -> tuple[str, int]:
    settings = get_settings()
    if not settings.google_client_id:
        raise HTTPException(503, "Google sign-in is not configured")
    now = int(time.time())
    nonce = secrets.token_urlsafe(32)
    db.execute(delete(GoogleLoginChallenge).where(GoogleLoginChallenge.expires_at <= now))
    db.add(
        GoogleLoginChallenge(
            nonce_hash=_nonce_hash(nonce), expires_at=now + settings.google_nonce_expire_seconds
        )
    )
    db.commit()
    return nonce, settings.google_nonce_expire_seconds


def verify_google_credential(credential: str) -> GoogleIdentity:
    s = get_settings()
    if not s.google_client_id:
        raise HTTPException(503, "Google sign-in is not configured")
    # google-auth checks the signature, token audience, expiration and issuer.
    try:
        claims = id_token.verify_oauth2_token(credential, GoogleRequest(), s.google_client_id)
    except TransportError as exc:
        raise HTTPException(503, "Google sign-in is temporarily unavailable") from exc
    except (ValueError, GoogleAuthError) as exc:
        raise HTTPException(401, "Invalid or expired Google credential") from exc
    if claims.get("email_verified") is not True:
        raise HTTPException(403, "Google has not verified this email")
    try:
        email = str(TypeAdapter(EmailStr).validate_python(claims.get("email"))).lower()
    except ValidationError as exc:
        raise HTTPException(403, "Google did not provide a valid email") from exc
    sub = claims.get("sub")
    nonce = claims.get("nonce")
    if not isinstance(sub, str) or not 1 <= len(sub) <= 255:
        raise HTTPException(401, "Invalid Google account identity")
    if not isinstance(nonce, str) or len(nonce) != 43:
        raise HTTPException(401, "Missing or invalid Google sign-in challenge")
    # Gmail and Workspace addresses are controlled by Google. Do not accept
    # third-party addresses merely because a Google Account exists for them.
    email_domain = email.rsplit("@", 1)[1]
    is_gmail = email_domain == "gmail.com"
    hosted_domain = claims.get("hd")
    if not is_gmail and not (isinstance(hosted_domain, str) and hosted_domain.strip()):
        raise HTTPException(403, "Use a verified Gmail or Google Workspace account")
    allowed = {value.strip().lower() for value in s.allowed_email_domains.split(",") if value.strip()}
    effective_domain = "gmail.com" if is_gmail else hosted_domain.strip().lower()
    if allowed and effective_domain not in allowed:
        raise HTTPException(403, "This Google account domain is not allowed")
    name = claims.get("name")
    full_name = name.strip()[:100] if isinstance(name, str) and name.strip() else email.split("@", 1)[0][:100]
    return GoogleIdentity(sub=sub, email=email, full_name=full_name, nonce=nonce, is_gmail=is_gmail)


def consume_nonce(db: Session, nonce: str) -> None:
    result = db.execute(
        delete(GoogleLoginChallenge).where(
            GoogleLoginChallenge.nonce_hash == _nonce_hash(nonce),
            GoogleLoginChallenge.expires_at > int(time.time()),
        )
    )
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(401, "Google sign-in challenge expired or already used; try again")
