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

def get_ticket_by_hash(ticket_hash: str) -> dict | None:
    # any status, so the scan logic can explain why a ticket was rejected
    result = supabase.table(TICKETS).select("*") \
        .eq(C.CODE, ticket_hash).limit(1).execute()
    return result.data[0] if result.data else None

def redeem_ticket(ticket_id: str) -> bool:
    # atomic: the update only matches a ticket that is still issued, unredeemed, and unexpired
    # returns True only for the one call that actually redeemed it
    now = datetime.now(timezone.utc).isoformat()
    result = supabase.table(TICKETS).update({
        C.STATUS: TicketStatus.REDEEMED,
        C.REDEEMED_AT: now,
    }).eq(C.ID, ticket_id) \
      .eq(C.STATUS, TicketStatus.ISSUED) \
      .is_(C.REDEEMED_AT, "null") \
      .gt(C.EXPIRES_AT, now) \
      .execute()
    return bool(result.data)