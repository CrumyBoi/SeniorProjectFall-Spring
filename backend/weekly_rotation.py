# scheduled job that replaces every station's link each week
# creates the new token, send it to the station manager, then mark the old tokens replaced
# one station failing is logged and does not affect others

import logging
import sys

from datetime import datetime, timedelta, timezone
from station_tokens import new_station_link
from repos.stations_repo import get_all_stations
from repos.tokens_repo import create_token, get_latest_active_token, replace_other_active_tokens, revoke_token
from schema import StationCols, TokenCols

ROTATE_AFTER = timedelta(days=6, hours=12)
TOKEN_VALID_DAYS = 8

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

def send_link(phone: str, url: str) -> None:
    # TODO: replace with real SMS provider
    # until then this prints the link to terminal for local testing
    # never write links to log files, they contain a live token
    print(f"[DEV] would text {phone}: {url}")

def needs_rotation(station_id: str) -> bool:
    current = get_latest_active_token(station_id)
    if current is None:
        return True
    valid_from = datetime.fromisoformat(current[TokenCols.VALID_FROM])
    if valid_from.tzinfo is None:
        valid_from = valid_from.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) - valid_from >= ROTATE_AFTER

def rotate_station(station: dict) -> None:
    station_id = station[StationCols.ID]
    phone = station.get(StationCols.MANAGER_PHONE)
    if not phone:
        raise ValueError("station has no manager_phone")

    url, token_hash = new_station_link()

    # create the new token first so station always has a valid token
    new_token = create_token(station_id, token_hash)
   
    # send the link, if this raises error, the old token doesn't change
    try:
        send_link(phone, url)
    except Exception:
        revoke_token(new_token[TokenCols.ID])
        raise
   
    # only change tokens after a successful send
    replace_other_active_tokens(station_id, new_token[TokenCols.ID])

def run_weekly_rotation() -> int:
    stations = get_all_stations()
    failures = 0
    rotated = 0
    for station in stations:
        station_id = station.get(StationCols.ID)
        try:
            if not needs_rotation(station_id):
                continue
            rotate_station(station)
            rotated += 1
            logger.info("Rotated station %s", station_id)
        except Exception:
            failures += 1
            logger.exception("Failed to rotate station %s", station_id)
    logger.info("Done: %d stations, %d rotated, %d failed", len(stations), rotated, failures)
    return failures

if __name__ == "__main__":
    sys.exit(1 if run_weekly_rotation() else 0)