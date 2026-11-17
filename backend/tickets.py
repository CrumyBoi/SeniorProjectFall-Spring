# issues patient tickets
# a random token goes in the link/QR code, only the hash is stored

import secrets
from datetime import datetime, timedelta, timezone

from config import BASE_URL
from repos.tickets_repo import create_ticket
from station_tokens import hash_token

TICKET_VALID_DAYS = 30      # TODO: confirm
TICKET_PATH = "/t"

def build_ticket_url(token: str) -> str:
    return f"{BASE_URL.rstrip('/')}{TICKET_PATH}/{token}"

def issue_ticket() -> tuple[str, dict]:
    # returns (url for the patient, ticket row), the raw token only exists in the url
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(days=TICKET_VALID_DAYS)
    ticket = create_ticket(hash_token(token), expires_at.isoformat())
    return build_ticket_url(token), ticket