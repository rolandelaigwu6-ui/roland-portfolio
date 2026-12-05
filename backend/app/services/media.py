from io import BytesIO
from pathlib import Path
from uuid import uuid4

from cloudinary import uploader, utils
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 24_000_000
FORMAT_MIMES = {
    "JPEG": {"image/jpeg"},
    "PNG": {"image/png"},
    "WEBP": {"image/webp"},
    "GIF": {"image/gif"},
    "BMP": {"image/bmp", "image/x-ms-bmp"},
    "TIFF": {"image/tiff", "image/tif"},
}


def normalize_media(data: bytes, mime: str, certificate: bool = False):
    if not data or len(data) > MAX_BYTES:
        raise ValueError("File must be between 1 byte and 10 MiB")
    if mime == "application/pdf" and certificate:
        if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-1024:]:
            raise ValueError("Invalid certificate PDF")
        return data, mime, None, None
    if not mime.startswith("image/"):
        raise ValueError("Choose a supported image, or a certificate PDF")
    try:
        with Image.open(BytesIO(data)) as source:
            allowed_mimes = FORMAT_MIMES.get(source.format or "")
            if not allowed_mimes or mime not in allowed_mimes:
                raise ValueError("Choose a JPEG, PNG, WebP, GIF, BMP, or TIFF image")
            if source.width * source.height > MAX_PIXELS:
                raise ValueError("Image dimensions are too large")
            # Animated formats are flattened from their first frame for the
            # portfolio's static, optimized WebP media pipeline.
            source.seek(0)
            clean = ImageOps.exif_transpose(source)
            clean.thumbnail((2400, 2400))
            mode = "RGBA" if clean.has_transparency_data else "RGB"
            clean = Image.frombytes(mode, clean.size, clean.convert(mode).tobytes())
            output = BytesIO()
            clean.save(output, "WEBP", quality=85, method=4)
            return output.getvalue(), "image/webp", clean.width, clean.height
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Invalid image") from exc


def local_path(settings, key: str):
    if not key or Path(key).name != key or key in {".", ".."}:
        raise ValueError("Invalid storage key")
    return settings.media_root.resolve() / key


def cloud_config(settings):
    return {
        "cloud_name": settings.cloudinary_cloud_name,
        "api_key": settings.cloudinary_api_key,
        "api_secret": settings.cloudinary_api_secret.get_secret_value(),
        "secure": True,
    }


def store_media(settings, data: bytes, mime: str):
    key = uuid4().hex
    if settings.media_provider == "cloudinary":
        result = uploader.upload(
            data,
            public_id=key,
            type="authenticated",
            resource_type="raw" if mime == "application/pdf" else "image",
            **cloud_config(settings),
        )
        return result["public_id"]
    key += ".pdf" if mime == "application/pdf" else ".webp"
    path = local_path(settings, key)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as file:
        file.write(data)
    return key


def signed_media_url(settings, key: str, mime: str):
    from time import time

    return utils.private_download_url(
        key,
        "pdf" if mime == "application/pdf" else "webp",
        resource_type="raw" if mime == "application/pdf" else "image",
        type="authenticated",
        expires_at=int(time()) + 120,
        attachment=mime == "application/pdf",
        **cloud_config(settings),
    )


def delete_media(settings, provider: str, key: str, mime: str):
    if provider == "cloudinary":
        uploader.destroy(
            key,
            type="authenticated",
            resource_type="raw" if mime == "application/pdf" else "image",
            timeout=15,
            **cloud_config(settings),
        )
    else:
        path = local_path(settings, key)
        path.unlink(missing_ok=True)
        for width in (360, 640, 960, 1440, 1920):
            path.with_name(f"{path.stem}-{width}.webp").unlink(missing_ok=True)


def image_derivative(path: Path, width: int):
    from tempfile import NamedTemporaryFile

    with Image.open(path) as image:
        if image.width <= width:
            return path
        variant = path.with_name(f"{path.stem}-{width}.webp")
        if variant.is_file():
            return variant
        image.thumbnail((width, image.height))
        with NamedTemporaryFile(
            dir=path.parent, suffix=".webp", delete=False
        ) as output:
            intermediate = Path(output.name)
            try:
                image.save(output, "WEBP", quality=82)
                output.close()
                intermediate.replace(variant)
            finally:
                intermediate.unlink(missing_ok=True)
        return variant
