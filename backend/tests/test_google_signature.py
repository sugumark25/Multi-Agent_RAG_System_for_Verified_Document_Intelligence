"""Use the real google-auth verifier with a local RSA fixture, not live Google."""

import json
import time
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException

from app.config.config import get_settings
from app.services import google_auth


def test_google_signature_audience_issuer_and_expiry(monkeypatch):
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_pem = (
        private_key.public_key()
        .public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
        .decode()
    )
    # Fake Google's certificate endpoint; the official JWT validation is not mocked.
    monkeypatch.setattr(
        google_auth.GoogleRequest,
        "__call__",
        lambda self, *args, **kwargs: SimpleNamespace(
            status=200, data=json.dumps({"test-key": public_pem}).encode()
        ),
    )
    now = int(time.time())
    base = {
        "iss": "https://accounts.google.com",
        "aud": get_settings().google_client_id,
        "sub": "stable-google-id",
        "email": "alice@gmail.com",
        "email_verified": True,
        "nonce": "a" * 43,
        "iat": now - 1,
        "exp": now + 120,
    }

    def sign(claims, key=private_key):
        return jwt.encode(claims, key, algorithm="RS256", headers={"kid": "test-key"})

    assert google_auth.verify_google_credential(sign(base)).sub == "stable-google-id"
    wrong_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    for credential in (
        sign({**base, "aud": "another-client"}),
        sign({**base, "iss": "https://untrusted.example"}),
        sign({**base, "exp": now - 120}),
        sign(base, wrong_key),
    ):
        with pytest.raises(HTTPException) as err:
            google_auth.verify_google_credential(credential)
        assert err.value.status_code == 401
