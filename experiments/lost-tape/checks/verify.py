"""Read browser downloads with Python's independent RIFF/WAV parser."""
from hashlib import sha256
from pathlib import Path
import sys
import wave

root=Path(sys.argv[1])
expected=(root / "source.pcm").read_bytes()
for width in (320,1280):
    with wave.open(str(root / f"{width}.wav"), "rb") as wav:
        assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()) == (1,2,16000,72000)
        pcm=wav.readframes(wav.getnframes())
    assert pcm==expected
    print(f"{width}px download: all 72,000 PCM samples match; SHA-256 {sha256(pcm).hexdigest()}")
