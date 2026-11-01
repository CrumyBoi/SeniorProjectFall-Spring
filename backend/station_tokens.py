# token generator, hasher, and URL builder
# generate_token creates secret token for URL
# hash_token turns token into cryptographic signature
# build_station_url attaches token to base domain
# new_station_link generates token, builds URL, and hashes it. then returns URL and hash as a pair

import hashlib
import secrets
from config import BASE_URL

STATION_PATH = "/s"

def generate_token() -> str:
    return secrets.token_urlsafe(32)

def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()

def build_station_url(token: str) -> str:
    return f"{BASE_URL.rstrip('/')}{STATION_PATH}/{token}"

def new_station_link() -> tuple[str, str]:
    token = generate_token()
    return build_station_url(token), hash_token(token)