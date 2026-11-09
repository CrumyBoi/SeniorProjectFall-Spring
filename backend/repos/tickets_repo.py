# reads and writes the tickets table, queries only

from datetime import datetime, timezone
from db import supabase
from schema import TICKETS, TicketCols as C, TicketStatus

def create_ticket(ticket_hash: str, expires_at: str) -> dict:
    result = supabase.table(TICKETS).insert({
        C.CODE: ticket_hash,
        C.STATUS: TicketStatus.ISSUED,
        C.EXPIRES_AT: expires_at,
    }).execute()
    return result.data[0]

def get_valid_ticket(ticket_hash: str) -> dict | None:
    now = datetime.now(timezone.utc).isoformat()
    result = supabase.table(TICKETS).select("*") \
        .eq(C.CODE, ticket_hash) \
        .eq(C.STATUS, TicketStatus.ISSUED) \
        .is_(C.REDEEMED_AT, "null") \
        .gt(C.EXPIRES_AT, now) \
        .limit(1).execute()
    return result.data[0] if result.data else None

def redeem_ticket(ticket_id: str) -> bool:
    """Atomic: only succeeds if the ticket is still unredeemed. Returns True if this call redeemed it."""
    result = supabase.table(TICKETS).update({
        C.STATUS: TicketStatus.REDEEMED,
        C.REDEEMED_AT: datetime.now(timezone.utc).isoformat(),
    }).eq(C.ID, ticket_id).is_(C.REDEEMED_AT, "null").execute()
    return bool(result.data)