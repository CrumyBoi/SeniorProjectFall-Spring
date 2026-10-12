# reads BASE_URL, Supabase URL and service role key from environment

import os
from dotenv import load_dotenv

load_dotenv()

BASE_URL = os.environ.get("BASE_URL", "")
SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]