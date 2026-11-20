# hosts a QR image at a short-lived private link so Twilio can attach it to an MMS
# files stay until the next run, because Twilio fetches the image after the send call returns

import uuid

from config import QR_BUCKET, QR_URL_SECONDS
from db import supabase
from qr_codes import qr_png_bytes

def upload_qr(data: str) -> str:
    # returns a signed url that stops working after QR_URL_SECONDS
    path = f"{uuid.uuid4().hex}.png"
    bucket = supabase.storage.from_(QR_BUCKET)
    bucket.upload(path, qr_png_bytes(data), {"content-type": "image/png"})
    signed = bucket.create_signed_url(path, QR_URL_SECONDS)
    return signed.get("signedURL") or signed.get("signedUrl")

def purge_qr_files() -> int:
    # removes QR images left from earlier runs
    bucket = supabase.storage.from_(QR_BUCKET)
    names = [f["name"] for f in bucket.list() if f.get("name")]
    if names:
        bucket.remove(names)
    return len(names)