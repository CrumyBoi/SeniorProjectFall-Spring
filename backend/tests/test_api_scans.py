# Checks the scan and ticket routes reject bad requests

from fastapi.testclient import TestClient
from api import app

client = TestClient(app)
GOOD_BODY = {"ticket_token": "x" * 43}

def test_scan_without_cookie_is_401():
    assert client.post("/api/scans", json=GOOD_BODY).status_code == 401

def test_scan_with_bad_latitude_is_422(mocker):
    mocker.patch("auth.get_valid_session", return_value={"station_id": "s1"})
    client.cookies.set("station_session", "good-cookie")
    res = client.post("/api/scans", json={**GOOD_BODY, "latitude": 999})
    client.cookies.clear()
    assert res.status_code == 422

def test_tickets_without_key_is_401(mocker):
    mocker.patch("api.EPIC_API_KEY", "test-key-for-this-test")
    assert client.post("/api/tickets").status_code == 401

def test_tickets_with_key_returns_url(mocker):
    mocker.patch("api.EPIC_API_KEY", "test-key-for-this-test")
    mocker.patch("api.issue_ticket", return_value=("https://x/t/abc", {"expires_at": "2030-01-01T00:00:00+00:00"}))
    res = client.post("/api/tickets", headers={"X-API-Key": "test-key-for-this-test"})
    assert res.status_code == 200
    assert res.json()["url"] == "https://x/t/abc"

def test_scan_with_valid_session_runs_scan(mocker):
    mocker.patch("auth.get_valid_session", return_value={"station_id": "s1"})
    mocker.patch("api.process_scan", return_value={"success": True, "reason": None, "message": "ok"})
    client.cookies.set("station_session", "good-cookie")
    res = client.post("/api/scans", json=GOOD_BODY)
    client.cookies.clear()
    assert res.status_code == 200
    assert res.json()["success"] is True