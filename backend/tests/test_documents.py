from conftest import headers
from qdrant_client import QdrantClient

from app.rag.chunking import Chunk
from app.rag.hybrid_search import hybrid_retrieve
from app.services import document_service, llm_client
from app.vectorDB import vector_store


def test_upload_dedup_delete(client, accounts, monkeypatch):
    alice, bob, _ = accounts
    monkeypatch.setattr(document_service, "ingest_document", lambda *args: (3, 1))
    monkeypatch.setattr(vector_store, "delete_document", lambda *args: None)
    h = headers(alice)
    assert (
        client.post("/api/documents/upload", headers=h, files={"file": ("bad.pdf", b"bad")}).status_code
        == 400
    )

    def upload():
        return client.post("/api/documents/upload", headers=h, files={"file": ("good.pdf", b"%PDF-fake")})

    result = upload()
    assert result.status_code == 202, result.text
    did = result.json()["id"]
    assert client.get(f"/api/documents/{did}", headers=h).json()["status"] == "ready"
    assert upload().json()["id"] == did
    assert client.delete(f"/api/documents/{did}", headers=headers(bob)).status_code == 404
    assert client.delete(f"/api/documents/{did}", headers=h).status_code == 200
    assert not client.get("/api/documents", headers=h).json()


def test_real_local_qdrant_hybrid_scope(monkeypatch):
    local = QdrantClient(":memory:")
    monkeypatch.setattr(vector_store, "get_client", lambda: local)

    # Deterministic test vectors; actual Qdrant filtering and search run locally.
    def embeddings(texts, **kwargs):
        return [[1.0] + [0.0] * 383 for _ in texts]

    monkeypatch.setattr(llm_client, "embed_texts", embeddings)
    vector_store.upsert_chunks("alice", "a", "a.pdf", [Chunk("FastAPI framework", 1, 0)])
    vector_store.upsert_chunks("bob", "b", "b.pdf", [Chunk("FastAPI private secret", 1, 0)])
    assert not vector_store.vector_search("FastAPI", "bob", ["a"])
    result = hybrid_retrieve("FastAPI", "alice", ["a", "b"])
    assert result and {r["document_id"] for r in result} == {"a"}
    vector_store.delete_document("alice", "a")
    assert vector_store.vector_search("FastAPI", "alice", ["a"]) == []


def test_actual_pdf_ingestion_and_grounded_query(client, accounts, monkeypatch):
    import io

    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): writer._add_object(font)})}
    )
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 72 700 Td (DocChat uses FastAPI.) Tj ET")
    page[NameObject("/Contents")] = writer._add_object(stream)
    buf = io.BytesIO()
    writer.write(buf)

    local = QdrantClient(":memory:")
    monkeypatch.setattr(vector_store, "get_client", lambda: local)
    monkeypatch.setattr(llm_client, "embed_texts", lambda texts, **kw: [[1.0] + [0.0] * 383 for _ in texts])
    monkeypatch.setattr(llm_client, "chat_completion", lambda *a, **k: "DocChat uses FastAPI [S1].")
    monkeypatch.setattr(
        llm_client,
        "chat_completion_json",
        lambda *a, **k: {
            "verified": True,
            "verified_claims": 1,
            "unsupported_claims": 0,
            "issues": [],
            "confidence": 0.9,
        },
    )
    h = headers(accounts[0])
    upload = client.post("/api/documents/upload", headers=h, files={"file": ("actual.pdf", buf.getvalue())})
    assert upload.status_code == 202, upload.text
    did = upload.json()["id"]
    info = client.get(f"/api/documents/{did}", headers=h).json()
    assert info["status"] == "ready", info
    assert info["num_pages"] == 1 and info["num_chunks"] == 1
    answer = client.post(
        "/api/chat/query",
        headers=h,
        json={"question": "Which framework does DocChat use?", "document_ids": [did]},
    ).json()
    assert answer["verification_status"] == "verified", answer
    assert answer["citations"][0]["document_id"] == did
    assert "FastAPI" in answer["citations"][0]["chunk_text"]


def test_document_integrity(client, accounts, monkeypatch):
    monkeypatch.setattr(document_service, "ingest_document", lambda *args: (1, 1))
    alice, bob, _ = accounts
    response = client.post(
        "/api/documents/upload", headers=headers(alice), files={"file": ("test.pdf", b"%PDF-example")}
    )
    did = response.json()["id"]
    assert client.get(f"/api/documents/{did}/download", headers=headers(alice)).content == b"%PDF-example"
    assert client.post(f"/api/documents/{did}/verify-integrity", headers=headers(bob)).status_code == 404
    assert (
        client.post(f"/api/documents/{did}/verify-integrity", headers=headers(alice)).json()[
            "verification_status"
        ]
        == "integrity_verified"
    )
