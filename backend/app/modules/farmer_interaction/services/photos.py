"""Photo validation. The declared content type is ignored: the bytes must decode fully as an
allowed format within the configured limits, so a renamed or truncated file is refused."""

import warnings
from dataclasses import dataclass
from io import BytesIO

from PIL import Image, UnidentifiedImageError

FORMATS = {
    "JPEG": ("image/jpeg", "jpg"),
    "PNG": ("image/png", "png"),
    "WEBP": ("image/webp", "webp"),
}


@dataclass(frozen=True)
class PhotoLimits:
    max_bytes: int = 15 * 1024 * 1024
    max_pixels: int = 50_000_000
    min_side: int = 64


@dataclass(frozen=True)
class PhotoInfo:
    content_type: str
    extension: str
    width: int
    height: int


class PhotoInvalid(Exception):
    """The upload is not an acceptable photo; the message is safe to show the farmer."""


class PhotoTooLarge(PhotoInvalid):
    pass


def inspect_photo(data: bytes, limits: PhotoLimits) -> PhotoInfo:
    if not data:
        raise PhotoInvalid("The upload is empty.")
    if len(data) > limits.max_bytes:
        raise PhotoTooLarge(f"Photos can be at most {limits.max_bytes // (1024 * 1024)} MB.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(data)) as image:
                kind = image.format
                width, height = image.size
                if kind not in FORMATS:
                    raise PhotoInvalid("Send the photo as JPEG, PNG or WebP.")
                if width * height > limits.max_pixels:
                    raise PhotoTooLarge("The photo has too many pixels. Send a smaller photo.")
                if min(width, height) < limits.min_side:
                    raise PhotoInvalid(
                        f"The photo is too small; each side needs at least {limits.min_side} px."
                    )
                image.load()  # decode everything: catches truncated and corrupt files
    except PhotoInvalid:
        raise
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
        OSError,
        SyntaxError,
        ValueError,
    ) as exc:
        raise PhotoInvalid("The file is not a readable photo.") from exc
    content_type, extension = FORMATS[kind]
    return PhotoInfo(content_type, extension, width, height)
