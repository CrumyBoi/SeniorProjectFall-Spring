# reads and writes station_sessions (24-hour station cookies)

from datetime import datetime, timedelta, timezone
from db import supabase
from schema import STATION_SESSIONS, SessionCols as S

def create_session(station_id: str, session_hash: str, hours: int = 24) -> dict:
    expires = datetime.now(timezone.utc) + timedelta(hours=hours)
    result = supabase.table(STATION_SESSIONS).insert({
        S.STATION_ID: station_id,
        S.HASH: session_hash,
        S.EXPIRES_AT: expires.isoformat(),
    }).execute()
    return result.data[0]

def get_valid_session(session_hash: str) -> dict | None:
    now = datetime.now(timezone.utc).isoformat()
    result = supabase.table(STATION_SESSIONS).select("*") \
        .eq(S.HASH, session_hash) \
        .is_(S.REVOKED_AT, "null") \
        .gt(S.EXPIRES_AT, now) \
        .limit(1).execute()
    return result.data[0] if result.data else None