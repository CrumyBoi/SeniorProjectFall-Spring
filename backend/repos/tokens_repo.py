# reads and writes the weekly station links
# contains all supabase queries for this table

from datetime import datetime, timedelta, timezone
from db import supabase
from schema import STATION_TOKENS, TokenCols as C, TokenStatus

def create_token(station_id: str, token_hash: str, valid_days: int = 7) -> dict:
    now = datetime.now(timezone.utc)
    result = supabase.table(STATION_TOKENS).insert({
        C.STATION_ID: station_id,
        C.VALUE: token_hash,
        C.STATUS: TokenStatus.ACTIVE,
        C.VALID_FROM: now.isoformat(),
        C.VALID_TO: (now + timedelta(days=valid_days)).isoformat(),
    }).execute()
    return result.data[0]

def replace_other_active_tokens(station_id: str, new_token_id: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    supabase.table(STATION_TOKENS).update({
        C.STATUS: TokenStatus.REPLACED,
        C.VALID_TO: now,
        C.REPLACED_BY: new_token_id,
        C.UPDATED_AT: now,
    }).eq(C.STATION_ID, station_id) \
      .eq(C.STATUS, TokenStatus.ACTIVE) \
      .neq(C.ID, new_token_id) \
      .execute()

def get_valid_token(token_hash: str) -> dict | None:
    now = datetime.now(timezone.utc).isoformat()
    result = supabase.table(STATION_TOKENS).select("*") \
        .eq(C.VALUE, token_hash) \
        .eq(C.STATUS, TokenStatus.ACTIVE) \
        .lte(C.VALID_FROM, now) \
        .gt(C.VALID_TO, now) \
        .limit(1).execute()
    return result.data[0] if result.data else None

def get_latest_active_token(station_id: str) -> dict | None:
    result = supabase.table(STATION_TOKENS).select("*") \
        .eq(C.STATION_ID, station_id) \
        .eq(C.STATUS, TokenStatus.ACTIVE) \
        .order(C.VALID_FROM, desc=True) \
        .limit(1).execute()
    return result.data[0] if result.data else None

def revoke_token(token_id: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    supabase.table(STATION_TOKENS).update({
        C.STATUS: TokenStatus.REVOKED,
        C.VALID_TO: now,
        C.UPDATED_AT: now,
    }).eq(C.ID, token_id).execute()