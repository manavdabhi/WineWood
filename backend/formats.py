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
            if not 0 < rate <= 192000 or not 0 < song.channels <= 8 or song.frames <= 0:
                raise ValueError("Invalid audio stream")
            if song.frames <= most + rate:
                decoded = sum(len(block) for block in song.blocks(BLOCK, dtype="float32"))
                if decoded != song.frames:
                    raise ValueError("Incomplete audio stream")
                return data
            subtype = song.subtype if song.format == "FLAC" else "PCM_16"
            fade = min(2 * rate, most)
            offset = 0
            out = io.BytesIO()
            with soundfile.SoundFile(out, "w", rate, song.channels, format="FLAC", subtype=subtype) as dest:
                for block in song.blocks(BLOCK, frames=most, dtype="float32", always_2d=True):
                    positions = numpy.arange(offset, offset + len(block))
                    gain = numpy.clip((most - 1 - positions) / max(1, fade - 1), 0, 1)
                    dest.write(block * gain[:, None])
                    offset += len(block)
            if offset != most:
                raise ValueError("Incomplete audio stream")
            return out.getvalue()
    except soundfile.SoundFileError as exc:
        raise ValueError("Invalid audio stream") from exc


def convert(path, kind, destination):
    """The file at path as png, jpg, webp, mp3, wav or flac."""
    if kind in IMAGES:
        with Image.open(path) as image:
            image.convert("RGB").save(destination, {"jpg": "JPEG"}.get(kind, kind.upper()),
                                      **({} if kind == "png" else {"quality": 95}))
        return
    options = {"mp3": {"bitrate_mode": "CONSTANT", "compression_level": 0.0}, "wav": {"subtype": "PCM_16"}, "flac": {}}[kind]
    with soundfile.SoundFile(path) as song, soundfile.SoundFile(
            destination, "w", song.samplerate, song.channels, format=kind.upper(), **options) as copy:
        for block in song.blocks(BLOCK, dtype="float32"):  # In pieces, because long songs are large.
            copy.write(block)
