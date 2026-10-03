import qrcode

def make_qr_image(data: str):
    qr = qrcode.QRCode(
        error_correction = qrcode.constants.ERROR_CORRECT_M,
        box_size = 10,
        border = 4,
    )
    qr.add_data(data)
    qr.make(fit=True)
    return qr.make_image(fill_color="black", back_color="white")