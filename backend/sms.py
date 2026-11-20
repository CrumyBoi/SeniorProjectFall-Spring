# sends texts through Twilio
# never log message bodies or links, they contain live tokens

import logging
import re

from twilio.rest import Client

from config import (SMS_ENABLED, SMS_TEST_RECIPIENT, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
                    TWILIO_FROM_NUMBER, TWILIO_MESSAGING_SERVICE_SID)

logger = logging.getLogger(__name__)
_client: Client | None = None

def _get_client() -> Client:
    global _client
    if _client is None:
        _client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
    return _client

def normalize_phone(raw: str) -> str:
    # "(661) 555-0100" -> "+16615550100", raises ValueError if it can't
    cleaned = re.sub(r"[^\d+]", "", raw or "")
    digits = cleaned.lstrip("+")
    if cleaned.startswith("+") and 8 <= len(digits) <= 15:
        return "+" + digits
    if len(digits) == 10:
        return "+1" + digits
    if len(digits) == 11 and digits.startswith("1"):
        return "+" + digits
    raise ValueError("invalid phone number")      # don't put the number in the message

def send_message(to: str, body: str, media_url: str | None = None) -> str:
    # returns Twilio's message id, raises on failure
    recipient = normalize_phone(SMS_TEST_RECIPIENT or to)

    if not SMS_ENABLED:
        logger.info("SMS disabled, not sending to ***%s", recipient[-4:])
        return "sms-disabled"

    params = {"to": recipient, "body": body}
    if TWILIO_MESSAGING_SERVICE_SID:
        params["messaging_service_sid"] = TWILIO_MESSAGING_SERVICE_SID
    else:
        params["from_"] = TWILIO_FROM_NUMBER
    if media_url:
        params["media_url"] = [media_url]

    message = _get_client().messages.create(**params)
    logger.info("SMS queued to ***%s (%s)", recipient[-4:], message.sid)
    return message.sid