"""Pick a size a model draws well, then bring the picture to the size that was asked for.

Diffusion models repeat or blur things far from the size they were trained at, and 4K does not fit
on most graphics cards. So the shape is kept, the drawing is done at a good size, and only then resized.
"""
import io
import re

from PIL import Image, ImageOps

MP = 1024 * 1024
# Workflow: smallest and largest area worth drawing.
AREA = {"hidream": (MP, 4*MP), "sdxl": (MP, MP), "sd": (MP//3, MP), "flow": (MP, 2*MP), "custom": (MP//4, 2*MP), "cloud": (MP, MP)}


def wanted(settings):
    return tuple(map(int, settings.resolution.split(" × ")))


def family(checkpoint):
    """SD 1.x learned at 512 pixels, SDXL and its descendants at 1024."""
    return "sdxl" if re.search(r"xl|pony|illustrious|noob", checkpoint.lower()) else "sd"


def scale(size, area, step):
    width, height = size
    factor = (area / (width * height)) ** .5
    return tuple(max(step, round(side * factor / step) * step) for side in size)


def drawn(size, kind, step=64):
    """The size to draw at: as asked when the model can, else the nearest it does well, in the same shape."""
    low, high = AREA[kind]
    return scale(size, min(max(size[0] * size[1], low), high), step)


def fits(data, size):
    """Whether a picture has about this shape already."""
    with Image.open(io.BytesIO(data)) as image:
        return abs(image.width * size[1] / (image.height * size[0]) - 1) < .1


def finish(data, size):
    """The PNG at exactly this size. What sticks out is trimmed evenly, nothing is stretched."""
    with Image.open(io.BytesIO(data)) as image:
        if image.size == size and data.startswith(b"\x89PNG"):
            return data
        buf = io.BytesIO()
        ImageOps.fit(image.convert("RGB"), size, Image.Resampling.LANCZOS).save(buf, "PNG")
        return buf.getvalue()
