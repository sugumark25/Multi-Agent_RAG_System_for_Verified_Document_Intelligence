import time

import jwt
from conftest import google_payload, headers, register
from sqlalchemy import select, update

from app.config.config import get_settings
from app.database.session import SessionLocal
from app.models import GoogleLoginChallenge, User


def test_google_signin_creates_account_and_reuses_subject(client):
    first = register(client)
    second = register(client)
    assert first["user"]["id"] == second["user"]["id"]
    assert first["user"]["is_verified"]
    assert client.get("/api/auth/me", headers=headers(first)).json()["email"] == "alice@gmail.com"
    assert (
        client.post("/api/auth/login", json={"email": "alice@gmail.com", "password": "anything"}).status_code
        == 404
    )
    assert client.post("/api/auth/register", json={}).status_code == 404
    assert client.post("/api/auth/verify-otp", json={}).status_code == 404


def test_fake_token_and_email_only_rejected(client):
    assert client.post("/api/auth/google", json={"credential": "fake" * 10}).status_code == 401
    assert client.post("/api/auth/google", json={"email": "alice@gmail.com"}).status_code == 422


def test_unverified_and_non_google_email_rejected(client):
    assert (
        client.post("/api/auth/google", json=google_payload(client, email_verified=False)).status_code == 403
    )
    assert (
        client.post("/api/auth/google", json=google_payload(client, email="other@example.com")).status_code
        == 403
    )
    result = client.post(
        "/api/auth/google", json=google_payload(client, email="student@example.com", hd="example.com")
    )
    assert result.status_code == 200, result.text


def test_domain_restriction_uses_verified_hosted_domain(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "allowed_email_domains", "college.edu")
    assert (
        client.post("/api/auth/google", json=google_payload(client, email="student@college.edu")).status_code
        == 403
    )
    assert (
        client.post(
            "/api/auth/google", json=google_payload(client, email="student@college.edu", hd="college.edu")
        ).status_code
        == 200
    )


def test_nonce_replay_and_expiry(client):
    payload = google_payload(client)
    assert client.post("/api/auth/google", json=payload).status_code == 200
    assert client.post("/api/auth/google", json=payload).status_code == 401
    expired = google_payload(client)
    with SessionLocal() as db:
        db.execute(update(GoogleLoginChallenge).values(expires_at=int(time.time()) - 1))
        db.commit()
    assert client.post("/api/auth/google", json=expired).status_code == 401
    assert client.post("/api/auth/google", json=google_payload(client, nonce="x" * 43)).status_code == 401


def test_host_is_configured_only_and_role_injection_rejected(client):
    normal = register(client)
    assert normal["user"]["role"] == "user"
    host = register(client, "host@gmail.com")
    assert host["user"]["role"] == "host"
    assert client.post("/api/auth/google", json={**google_payload(client), "role": "host"}).status_code == 422
    # A different subject cannot inherit the Host account, even if the email matches.
    assert (
        client.post(
            "/api/auth/google", json=google_payload(client, "host@gmail.com", sub="different")
        ).status_code
        == 409
    )


def test_legacy_google_link_preserves_id_and_rejects_old_jwt(client):
    with SessionLocal() as db:
        user = User(email="legacy@gmail.com", full_name="Old account", is_verified=True, role="user")
        db.add(user)
        db.commit()
        uid = user.id
    old = jwt.encode(
        {
            "sub": uid,
            "iss": "docchat",
            "aud": "docchat-api",
            "iat": int(time.time()),
            "exp": int(time.time()) + 300,
        },
        get_settings().jwt_secret,
        algorithm="HS256",
    )
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer " + old}).status_code == 401
    response = client.post("/api/auth/google", json=google_payload(client, "legacy@gmail.com"))
    assert response.status_code == 200, response.text
    assert response.json()["user"]["id"] == uid
    with SessionLocal() as db:
        assert db.scalar(select(User).where(User.id == uid)).google_sub == "legacy@gmail.com"


def test_existing_workspace_legacy_identity_requires_review(client):
    with SessionLocal() as db:
        db.add(User(email="legacy@example.com", full_name="Old workspace", is_verified=True, role="user"))
        db.commit()
    assert (
        client.post(
            "/api/auth/google", json=google_payload(client, "legacy@example.com", hd="example.com")
        ).status_code
        == 409
    )


def test_wrong_origin_rejected(client):
    assert (
        client.post("/api/auth/google/challenge", headers={"Origin": "https://evil.example"}).status_code
        == 403
    )
