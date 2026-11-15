# creates the single shared Supabase client used by all repo files
# uses the service role key, so this must only run on the server

from supabase import create_client
from config import SUPABASE_URL, SUPABASE_KEY

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)