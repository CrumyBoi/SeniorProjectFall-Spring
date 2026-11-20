# reads settings from environment variables
# secrets stay in backend/.env

import os
from pathlib import Path
from dotenv import load_dotenv

# load backend/.env no matter which folder the code is run from
load_dotenv(Path(__file__).parent / ".env")

def _require(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"Missing environment variable: {name}. Add it to backend/.env")
    return value

SUPABASE_URL = _require("SUPABASE_URL")
SUPABASE_KEY = _require("SUPABASE_SERVICE_ROLE_KEY")

# backup values for running on a local machine
BASE_URL = os.environ.get("BASE_URL", "http://localhost:8081")
APP_ORIGIN = os.environ.get("APP_ORIGIN", "http://localhost:8081")
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "false").lower() == "true"

ENVIRONMENT = os.environ.get("ENVIRONMENT", "development")
IS_PRODUCTION = ENVIRONMENT == "production"

# cookies are Secure by default
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", str(IS_PRODUCTION)).lower() == "true"

# shared secret Epic sends in the X-API-Key header when requesting tickets
# empty means ticket issuing is off
EPIC_API_KEY = os.environ.get("EPIC_API_KEY", "")

TWILIO_ACCOUNT_SID = os.environ.get("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "")
TWILIO_MESSAGING_SERVICE_SID = os.environ.get("TWILIO_MESSAGING_SERVICE_SID", "")
TWILIO_FROM_NUMBER = os.environ.get("TWILIO_FROM_NUMBER", "")

# off by default, nothing texts anyone until this is switched on
SMS_ENABLED = os.environ.get("SMS_ENABLED", "false").lower() == "true"

# when set, every text goes to this one number, for testing with real station data
SMS_TEST_RECIPIENT = os.environ.get("SMS_TEST_RECIPIENT", "")

QR_BUCKET = os.environ.get("QR_BUCKET", "station-qr")
QR_URL_SECONDS = int(os.environ.get("QR_URL_SECONDS", "600"))

RATE_LIMIT_ENABLED = os.environ.get("RATE_LIMIT_ENABLED", "true").lower() == "true"
RATE_LIMIT_ACTIVATE = os.environ.get("RATE_LIMIT_ACTIVATE", "10/minute")
RATE_LIMIT_ME = os.environ.get("RATE_LIMIT_ME", "60/minute")
RATE_LIMIT_SCAN = os.environ.get("RATE_LIMIT_SCAN", "60/minute")
RATE_LIMIT_TICKETS = os.environ.get("RATE_LIMIT_TICKETS", "30/minute")

if IS_PRODUCTION:
    if not COOKIE_SECURE:
        raise RuntimeError("COOKIE_SECURE must be true in production")
    if not APP_ORIGIN.startswith("https://"):
        raise RuntimeError("APP_ORIGIN must be an https URL in production")
    if len(EPIC_API_KEY) < 32:
        raise RuntimeError("EPIC_API_KEY must be set (32+ characters) in production")
    if SMS_ENABLED and not (TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN
                            and (TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM_NUMBER)):
        raise RuntimeError("Twilio credentials must be sent when SMS_ENABLED is true")