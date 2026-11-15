# Checks scan outcomes and that every attempt is logged

from datetime import datetime, timedelta, timezone
import pytest
import scans
from schema import ScanStatus

FUTURE = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
PAST = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()

def ticket(**overrides):
    base = {"ticket_id": "t1", "status": "issued", "redeemed_at": None, "expires_at": FUTURE}
    return {**base, **overrides}

@pytest.fixture
def fakes(mocker):
    return {
        "lookup": mocker.patch("scans.get_ticket_by_hash"),
        "redeem": mocker.patch("scans.redeem_ticket", return_value=True),
        "log": mocker.patch("scans.create_scan_event"),
    }

def scan():
    return scans.process_scan("station-1", "x" * 43, 34.0, -118.0, 10.0)

def test_valid_ticket_succeeds(fakes):
    fakes["lookup"].return_value = ticket()
    result = scan()
    assert result["success"] is True
    fakes["redeem"].assert_called_once_with("t1")
    assert fakes["log"].call_args.kwargs["status"] == ScanStatus.SUCCESS
    assert fakes["log"].call_args.kwargs["station_id"] == "station-1"

def test_unknown_ticket_fails_and_is_logged(fakes):
    fakes["lookup"].return_value = None
    result = scan()
    assert result["reason"] == "unknown_ticket"
    fakes["redeem"].assert_not_called()
    assert fakes["log"].call_args.kwargs["ticket_id"] is None
    assert fakes["log"].call_args.kwargs["status"] == ScanStatus.FAILED

def test_already_redeemed_fails(fakes):
    fakes["lookup"].return_value = ticket(status="redeemed", redeemed_at=PAST)
    assert scan()["reason"] == "already_redeemed"
    fakes["redeem"].assert_not_called()

def test_expired_ticket_fails(fakes):
    fakes["lookup"].return_value = ticket(expires_at=PAST)
    assert scan()["reason"] == "expired_ticket"
    fakes["redeem"].assert_not_called()

def test_lost_race_is_reported_as_already_redeemed(fakes):
    fakes["lookup"].return_value = ticket()
    fakes["redeem"].return_value = False
    assert scan()["reason"] == "already_redeemed"
    assert fakes["log"].call_args.kwargs["status"] == ScanStatus.FAILED

def test_location_is_optional(fakes):
    fakes["lookup"].return_value = ticket()
    assert scans.process_scan("station-1", "x" * 43, None, None, None)["success"] is True

def test_logging_failure_does_not_change_the_result(fakes):
    fakes["lookup"].return_value = ticket()
    fakes["log"].side_effect = RuntimeError("database down")
    assert scan()["success"] is True