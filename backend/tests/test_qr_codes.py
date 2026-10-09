from qr_codes import make_qr_image

def test_make_qr_image():
    image = make_qr_image("https://www.google.com")
    assert image is not None
    assert image.width > 0
    assert image.height > 0