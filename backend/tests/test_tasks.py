from conftest import headers


def test_task_permissions(client, accounts):
    alice, bob, host = accounts
    payload = {"title": "Review results", "assigned_to_email": alice["user"]["email"]}
    assert client.post("/api/tasks", json=payload, headers=headers(bob)).status_code == 403
    result = client.post("/api/tasks", json=payload, headers=headers(host))
    assert result.status_code == 201, result.text
    tid = result.json()["id"]
    assert client.get("/api/tasks", headers=headers(bob)).json() == []
    assert (
        client.patch(f"/api/tasks/{tid}", json={"status": "completed"}, headers=headers(bob)).status_code
        == 404
    )
    assert (
        client.patch(f"/api/tasks/{tid}", json={"status": "completed"}, headers=headers(alice)).json()[
            "status"
        ]
        == "completed"
    )
    assert client.delete(f"/api/tasks/{tid}", headers=headers(alice)).status_code == 403
    assert client.delete(f"/api/tasks/{tid}", headers=headers(host)).status_code == 200
