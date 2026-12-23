from conftest import headers

from app.services import llm_client


def test_chat_persists_and_isolates(client, accounts, monkeypatch):
    alice, bob, _ = accounts
    monkeypatch.setattr(llm_client, "chat_completion", lambda *args, **kwargs: "Hello")
    res = client.post("/api/chat/query", headers=headers(alice), json={"question": "Hi", "mode": "general"})
    assert res.status_code == 200, res.text
    cid = res.json()["chat_id"]
    history = client.get(f"/api/chat/{cid}/messages", headers=headers(alice)).json()
    assert [m["role"] for m in history] == ["user", "assistant"]
    assert history[1]["content"] == "Hello"
    assert client.get(f"/api/chat/{cid}/messages", headers=headers(bob)).status_code == 404
