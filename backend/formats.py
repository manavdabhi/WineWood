"""File formats: what a sound is, how long it may be, and the formats a creation can be saved in."""
import io

import numpy
import soundfile
from PIL import Image

MIME = {".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
        ".flac": "audio/flac", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg"}
IMAGES, SOUNDS = {"png", "jpg", "webp"}, {"mp3", "wav", "flac"}
BLOCK = 65536


def suffix(data):
    """The file ending for these bytes, or None when they are not audio."""
    if data[:4] == b"fLaC":
        return ".flac"
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return ".wav"
    if data[:4] == b"OggS":
        return ".ogg"
    if data[:3] == b"ID3" or len(data) > 1 and data[0] == 0xFF and data[1] & 0xE0 == 0xE0:
        return ".mp3"
    return None


def fit(data, seconds):
    """A song that came back longer than it was asked to be ends on time, with a short fade."""
    try:
        with soundfile.SoundFile(io.BytesIO(data)) as song:
            rate, most = song.samplerate, seconds * song.samplerate
            if song.frames <= most + rate:
                return data
            sound = song.read(most, dtype="float32", always_2d=True)
            subtype = song.subtype if song.format == "FLAC" else "PCM_16"
    except soundfile.SoundFileError:
        return data
    fade = min(2 * rate, len(sound))
    sound[-fade:] *= numpy.linspace(1, 0, fade, dtype="float32")[:, None]
    out = io.BytesIO()
    soundfile.write(out, sound, rate, format="FLAC", subtype=subtype)
    return out.getvalue()


def convert(path, kind):
    """The file at path as png, jpg, webp, mp3, wav or flac."""
    out = io.BytesIO()
    if kind in IMAGES:
        with Image.open(path) as image:
            image.convert("RGB").save(out, {"jpg": "JPEG"}.get(kind, kind.upper()),
                                      **({} if kind == "png" else {"quality": 95}))
        return out.getvalue()
    options = {"mp3": {"bitrate_mode": "CONSTANT", "compression_level": 0.0}, "wav": {"subtype": "PCM_16"}, "flac": {}}[kind]
    with soundfile.SoundFile(path) as song, soundfile.SoundFile(
            out, "w", song.samplerate, song.channels, format=kind.upper(), **options) as copy:
        for block in song.blocks(BLOCK, dtype="float32"):  # In pieces, because long songs are large.
            copy.write(block)
    return out.getvalue()
