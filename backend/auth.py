# creates and validates the 24-hour station session cookie
# cookie holds a random session ID, only hash is stored in database

import secrets
from fastapi import Cookie, Header, HTTPException
from station_tokens import hash_token
from repos.tokens_repo import get_valid_token
from repos.sessions_repo import create_session, get_valid_session
from schema import TokenCols

COOKIE_NAME = "station_session"
SESSION_HOURS = 24

def activate_station(token: str) -> tuple[str, dict] | None:
    # Check the weekly link. If valid, create a session and return (raw_cookie_value, session_row)
    record = get_valid_token(hash_token(token))
    if record is None:
        return None
    raw_session = secrets.token_urlsafe(32)
    session = create_session(record[TokenCols.STATION_ID], hash_token(raw_session), SESSION_HOURS)
    return raw_session, session

def require_station(
    station_session: str | None = Cookie(default=None),
    x_station_session: str | None = Header(default=None, alias="X-Station-Session"),
) -> dict:
    # Dependency for either browser cookie or React Native header authentication
    raw_session = x_station_session or station_session
    if not raw_session:
        raise HTTPException(status_code=401, detail="Station not activated")
    session = get_valid_session(hash_token(raw_session))
    if session is None:
        raise HTTPException(status_code=401, detail="Session expired")
    return session

def require_station_optional(
    station_session: str | None = Cookie(default=None),
    x_station_session: str | None = Header(default=None, alias="X-Station-Session"),
) -> dict | None:
    raw_session = x_station_session or station_session
    if not raw_session:
        return None
    session = get_valid_session(hash_token(raw_session))
    if session is None:
        return None
    return session