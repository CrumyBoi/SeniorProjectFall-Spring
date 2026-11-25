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
#BASE_URL = os.environ.get("BASE_URL", "http://localhost:8081")
#APP_ORIGIN = os.environ.get("APP_ORIGIN", "http://localhost:8081")
BASE_URL = os.environ.get("BASE_URL", "http://<YOUR_IPv4_HERE>:8081")
APP_ORIGIN = os.environ.get("APP_ORIGIN", "http://<YOUR_IPv4_HERE>:8081")

ENVIRONMENT = os.environ.get("ENVIRONMENT", "development")
IS_PRODUCTION = ENVIRONMENT == "production"

# cookies are Secure by default
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", str(IS_PRODUCTION)).lower() == "true"

# shared secret Epic sends in the X-API-Key header when requesting tickets
# empty means ticket issuing is off
EPIC_API_KEY = os.environ.get("EPIC_API_KEY", "")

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