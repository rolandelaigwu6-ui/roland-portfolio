from io import BytesIO

import pytest
from PIL import Image

from app.services.media import normalize_media


@pytest.mark.parametrize(
    ("image_format", "mime"),
    [
        ("JPEG", "image/jpeg"),
        ("PNG", "image/png"),
        ("WEBP", "image/webp"),
        ("GIF", "image/gif"),
        ("BMP", "image/bmp"),
        ("TIFF", "image/tiff"),
    ],
)
def test_supported_raster_images_are_normalized_to_webp(image_format, mime):
    source = BytesIO()
    Image.new("RGB", (24, 16), (48, 64, 96)).save(source, image_format)

    data, result_mime, width, height = normalize_media(source.getvalue(), mime)

    assert result_mime == "image/webp"
    assert (width, height) == (24, 16)
    with Image.open(BytesIO(data)) as normalized:
        assert normalized.format == "WEBP"


def test_rejects_svg_and_mismatched_image_mime():
    with pytest.raises(ValueError, match="Invalid image"):
        normalize_media(b"<svg/>", "image/svg+xml")

    source = BytesIO()
    Image.new("RGB", (8, 8)).save(source, "GIF")
    with pytest.raises(ValueError, match="JPEG, PNG, WebP, GIF, BMP, or TIFF"):
        normalize_media(source.getvalue(), "image/png")
