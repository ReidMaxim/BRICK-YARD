"""Write a synthetic stereo recording, or verify the browser's actual downloads."""
import array
import sys
import struct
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
    casts = [folder / f"{width}-tail.stl" for width in (320, 1280)]
    if any(path.exists() for path in casts):
        a, b = (path.read_bytes() for path in casts)
        assert a[80:] == b[80:]
        n, = struct.unpack_from("<I", a, 80)
        assert n > 0 and len(a) == 84 + n * 50
        vertices = [struct.unpack_from("<fff", a, 96 + i * 50 + 12 * j) for i in range(n) for j in range(3)]
        spans = [max(v[k] for v in vertices) - min(v[k] for v in vertices) for k in range(2)]
        assert abs(spans[0] - 96) < 0.001 and abs(spans[1] - 6) < 0.001
        print(f"Late-window Press casts match across widths: {n} triangles, 96 x 6 mm footprint.")
    print("Python verified 96,000 stereo samples across 4 browser downloads (error <= 1 PCM16 unit), plus 2 mono clips.")

fixture() if len(sys.argv) == 3 and sys.argv[2] == "--fixture" else verify()
