import time

import jwt

from app.config.config import get_settings


def create_access_token(user_id: str) -> str:
    settings = get_settings()
    now = int(time.time())
    return jwt.encode(
        {
            "sub": user_id,
            "iat": now,
            "exp": now + settings.jwt_expire_minutes * 60,
            "iss": "docchat-google",
            "aud": "docchat-api",
        },
        settings.jwt_secret,
        algorithm="HS256",
    )


def decode_access_token(token: str) -> str | None:
    try:
        data = jwt.decode(
            token,
            get_settings().jwt_secret,
            algorithms=["HS256"],
            issuer="docchat-google",
            audience="docchat-api",
            options={"require": ["sub", "exp", "iat"]},
        )
        return str(data["sub"])
    except jwt.InvalidTokenError:
        return None
