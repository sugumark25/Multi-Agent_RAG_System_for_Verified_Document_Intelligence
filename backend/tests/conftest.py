import os
import tempfile
from pathlib import Path

os.environ.update(
    APP_ENV="test",
    DATABASE_URL="sqlite:///" + str(Path(tempfile.mkdtemp()) / "test.db"),
    JWT_SECRET="test-jwt-secret-" + "x" * 48,
    GOOGLE_CLIENT_ID="test-client.apps.googleusercontent.com",
    REDIS_URL="",
    HOST_EMAIL="host@gmail.com",
    ALLOWED_EMAIL_DOMAINS="",
    UPLOAD_DIR=tempfile.mkdtemp(),
)
import pytest
from fastapi.testclient import TestClient

from app.database.session import Base, get_engine
from app.main import app
from app.services import email_service, google_auth, rate_limit


@pytest.fixture
def client(monkeypatch):
    Base.metadata.drop_all(get_engine())
    credentials = {}

    def verify(credential, request, audience):
        assert audience == "test-client.apps.googleusercontent.com"
        if credential not in credentials:
            raise ValueError("Invalid token")
        return credentials[credential]

    monkeypatch.setattr(google_auth.id_token, "verify_oauth2_token", verify)
    monkeypatch.setattr(email_service, "send_task_assignment_email", lambda *args: None)
    rate_limit._cache.clear()
    with TestClient(app) as c:
        c.credentials = credentials
        yield c


def google_payload(client, email="alice@gmail.com", sub=None, **claims):
    import secrets

    challenge = client.post("/api/auth/google/challenge")
    assert challenge.status_code == 200, challenge.text
    credential = secrets.token_urlsafe(40)
    client.credentials[credential] = {
        "email": email,
        "sub": sub or email,
        "email_verified": True,
        "name": "Test User",
        "nonce": challenge.json()["nonce"],
        **claims,
    }
    return {"credential": credential}


def register(client, email="alice@gmail.com"):
    response = client.post("/api/auth/google", json=google_payload(client, email))
    assert response.status_code == 200, response.text
    return response.json()


def headers(token):
    return {"Authorization": "Bearer " + token["access_token"]}


@pytest.fixture
def accounts(client):
    return (
        register(client, "alice@gmail.com"),
        register(client, "bob@gmail.com"),
        register(client, "host@gmail.com"),
    )
