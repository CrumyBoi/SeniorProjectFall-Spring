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