"""Independent parser/checker for this probe's standard-format single MIDI tracks."""
from pathlib import Path
from collections import Counter
import json
import struct
import sys


def notes(path):
    stream = path.read_bytes()
    tag, size, fmt, tracks, ppq = struct.unpack(">4sIHHH", stream[:14])
    assert (tag, size, fmt, tracks, ppq) == (b"MThd", 6, 0, 1, 128)
    tag, size = struct.unpack(">4sI", stream[14:22])
    assert tag == b"MTrk" and size == len(stream) - 22
    at, tick, status, tempo = 22, 0, None, None
    on, off = Counter(), Counter()

    def vlq():
        nonlocal at
        value = 0
        for _ in range(4):
            b = stream[at]
            at += 1
            value = (value << 7) | (b & 127)
            if b < 128:
                return value
        raise ValueError("Invalid VLQ")

    while at < len(stream):
        tick += vlq()
        code = stream[at]
        if code == 255:
            kind = stream[at+1]
            at += 2
            length = vlq()
            if kind == 81:
                tempo = int.from_bytes(stream[at:at+length], "big")
            if kind == 47:
                assert length == 0 and at == len(stream)
                break
            at += length
            status = None
            continue
        if code & 128:
            status = code
            at += 1
        kind, chan = status >> 4, (status & 15) + 1
        assert kind in (8, 9)
        pitch, velocity = stream[at:at+2]
        at += 2
        target = on if kind == 9 and velocity else off
        target[(tick, pitch, chan)] += 1
    return on, off, tempo


def main():
    if len(sys.argv) == 3 and sys.argv[1] == '--import':
        for width in (320,1280):
            path = Path(sys.argv[2])/f"imported-duet-{width}.mid"
            on, off, tempo = notes(path)
            assert tempo == 600_000
            assert on == Counter([(0,62,1),(256,64,1),(256,67,2),(448,71,1),(960,75,1)]), on
            assert off == Counter({(tick+52,pitch,ch): n for (tick,pitch,ch),n in on.items()})
            print(f"imported {width}: five voiced notes, exact MIDI delta timing and 100 BPM")
        sys.exit(0)

    root = Path(sys.argv[1])
    score = json.loads((root/"score.json").read_text())
    for mode in ["base", "left", "right", "winner", "duet"]:
        rows = score["union"] if mode in ("winner", "duet") else score[mode]
        expected = Counter((row["slot"]*64, pitch, n+1) for row in rows
                           for n, pitch in enumerate(row["choices"] if mode == "duet" else [row["pitch"]]) if pitch)
        on, off, tempo = notes(root/f"split-signal-{mode}.mid")
        assert tempo == 625_000
        assert on == expected, (mode, on-expected, expected-on)
        assert off == Counter({(tick+52, pitch, ch): n for (tick, pitch, ch), n in on.items()})
        print(f"{mode}: {sum(on.values())} notes, timing and pitch verified")


if __name__ == '__main__':
    main()
