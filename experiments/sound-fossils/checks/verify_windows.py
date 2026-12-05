"""Write a synthetic stereo recording, or verify the browser's actual downloads."""
import array
import sys
import wave
from pathlib import Path

RATE = 16000
folder = Path(sys.argv[1])
source = folder / "specimen.wav"

def pcm(data):
    values = array.array("h")
    values.frombytes(data)
    if sys.byteorder == "big":
        values.byteswap()
    return values

def fixture():
    folder.mkdir(parents=True, exist_ok=True)
    values = array.array("h")
    for i in range(RATE * 33 // 2):
        values.extend(((i * 131 + 1717) % 60001 - 30000, (i * 241 + 9007) % 52001 - 26000))
    if sys.byteorder == "big":
        values.byteswap()
    with wave.open(str(source), "wb") as wav:
        wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(values.tobytes())

def verify():
    with wave.open(str(source), "rb") as wav:
        expected = pcm(wav.readframes(wav.getnframes()))
    for width in (320, 1280):
        with wave.open(str(folder / f"{width}-demo.wav"), "rb") as wav:
            assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()) == (1, 2, RATE, RATE)
            assert any(pcm(wav.readframes(RATE)))
        for name, start, frames in (("middle", 14 * RATE, RATE), ("tail", 16 * RATE, RATE // 2)):
            with wave.open(str(folder / f"{width}-{name}.wav"), "rb") as wav:
                assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()) == (2, 2, RATE, frames)
                got = pcm(wav.readframes(frames))
            ref = expected[2 * start : 2 * (start + frames)]
            assert len(got) == len(ref) and max(abs(x - y) for x, y in zip(got, ref)) <= 1
    print("Python verified 96,000 stereo samples across 4 browser downloads (error <= 1 PCM16 unit), plus 2 mono clips.")

fixture() if len(sys.argv) == 3 and sys.argv[2] == "--fixture" else verify()
