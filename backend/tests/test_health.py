from fastapi.testclient import TestClient

from backend.app.main import app


def test_health_lists_both_datasets():
    with TestClient(app) as c:
        r = c.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert set(body["datasets"]) == {"ausnut2023", "cn_food"}
    assert all(n > 0 for n in body["datasets"].values())
