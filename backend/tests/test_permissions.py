from conftest import headers

from app.database.session import SessionLocal
from app.models import Document


def test_document_and_chat_isolation(client, accounts):
    alice, bob, host = accounts
    with SessionLocal() as db:
        doc = Document(
            owner_id=alice["user"]["id"],
            filename="private.pdf",
            storage_path="private.pdf",
            content_hash="a" * 64,
            status="ready",
        )
        db.add(doc)
        db.commit()
        doc_id = doc.id
    for actor in (bob, host):
        h = headers(actor)
        assert client.get(f"/api/documents/{doc_id}", headers=h).status_code == 404
        assert client.get("/api/documents", headers=h).json() == []
        assert client.delete(f"/api/documents/{doc_id}", headers=h).status_code == 404
        assert (
            client.post(
                "/api/chat/query", headers=h, json={"question": "Reveal it", "document_ids": [doc_id]}
            ).status_code
            == 404
        )
    new = client.post("/api/chat/new", headers=headers(alice), json={"title": "Private chat"}).json()
    assert client.get(f"/api/chat/{new['id']}/messages", headers=headers(bob)).status_code == 404
    assert client.get(f"/api/chat/{new['id']}/messages", headers=headers(host)).status_code == 404


def test_host_scope(client, accounts):
    alice, _, host = accounts
    assert client.get("/api/host/overview", headers=headers(alice)).status_code == 403
    assert client.get("/api/host/overview", headers=headers(host)).status_code == 200
    assert client.get("/api/admin/users", headers=headers(host)).status_code == 404
    assert client.get("/api/health/services", headers=headers(alice)).status_code == 403
    assert client.get("/api/health").status_code == 200


def test_personal_analytics_isolated(client, accounts):
    alice, bob, host = accounts
    with SessionLocal() as db:
        db.add(
            Document(
                owner_id=alice["user"]["id"],
                filename="private.pdf",
                storage_path="private.pdf",
                content_hash="b" * 64,
                status="ready",
            )
        )
        db.commit()
    assert client.get("/api/analytics/summary", headers=headers(alice)).json()["total_documents"] == 1
    assert client.get("/api/analytics/summary", headers=headers(bob)).json()["total_documents"] == 0
    assert client.get("/api/host/overview", headers=headers(host)).json()["total_documents"] == 1


def test_database_enforces_single_host(client, accounts):
    import pytest
    from sqlalchemy.exc import IntegrityError

    from app.models import User

    with SessionLocal() as db:
        db.add(
            User(
                email="other-host@example.com",
                full_name="Other Host",
                google_sub="another-host",
                role="host",
                is_verified=True,
            )
        )
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
