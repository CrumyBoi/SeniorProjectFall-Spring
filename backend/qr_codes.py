# turns any string (station URL or patient ticket URL) into a QR code image
# it does not know where the string came from

import io
import qrcode

def make_qr_image(data: str):
    qr = qrcode.QRCode(
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(data)
    qr.make(fit=True)
    return qr.make_image(fill_color="black", back_color="white")

def qr_png_bytes(data: str) -> bytes:
    # same image as make_qr_image, returned as PNG bytes so it can be saved or sent
    buffer = io.BytesIO()
    make_qr_image(data).save(buffer, format="PNG")
    return buffer.getvalue()