# decides the outcome of a scan and records it
# every attempt is logged, including failures

from datetime import datetime, timezone

from repos.scan_events_repo import create_scan_event
from repos.tickets_repo import get_ticket_by_hash, redeem_ticket
from schema import ScanStatus, TicketCols, TicketStatus
from station_tokens import hash_token

import logging
logger = logging.getLogger(__name__)

MESSAGES = {
    "unknown_ticket": "Ticket not recognized.",
    "already_redeemed": "This ticket was already used.",
    "expired_ticket": "This ticket has expired.",
    "ticket_not_active": "This ticket can't be used.",
}

def _is_expired(ticket: dict) -> bool:
    expires_at = datetime.fromisoformat(ticket[TicketCols.EXPIRES_AT])
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at <= datetime.now(timezone.utc)

def _failure_reason(ticket: dict | None) -> str | None:
    if ticket is None:
        return "unknown_ticket"
    if ticket[TicketCols.REDEEMED_AT] or ticket[TicketCols.STATUS] == TicketStatus.REDEEMED:
        return "already_redeemed"
    if ticket[TicketCols.STATUS] != TicketStatus.ISSUED:
        return "ticket_not_active"
    if _is_expired(ticket):
        return "expired_ticket"
    return None

def process_scan(station_id: str, ticket_token: str,
                 latitude: float | None, longitude: float | None,
                 accuracy: float | None) -> dict:
    ticket = get_ticket_by_hash(hash_token(ticket_token))

    reason = _failure_reason(ticket)
    if reason is None and not redeem_ticket(ticket[TicketCols.ID]):
        reason = "already_redeemed"

    try:
        create_scan_event(
            status=ScanStatus.FAILED if reason else ScanStatus.SUCCESS,
            station_id=station_id,
            ticket_id=ticket[TicketCols.ID] if ticket else None,
            failure_reason=reason,
            latitude=latitude,
            longitude=longitude,
            gps_accuracy=accuracy,
        )
    except Exception:
        logger.exception("Could not save scan event for station %s", station_id)

    if reason:
        return {"success": False, "reason": reason, "message": MESSAGES[reason]}
    return {"success": True, "reason": None, "message": "Service verified."}