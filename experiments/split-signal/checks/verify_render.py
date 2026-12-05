"""Render exact Split Signal fixtures in FluidSynth and test audible pitch evidence."""
from argparse import ArgumentParser
from array import array
from collections import defaultdict
from math import cos, log10, pi, sin
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import sys
import wave

from verify_midi import notes

RATE = 44100
TICKS = 128


def materialize(exe, soundfont, midi, out):
    cmd = [str(exe), "-n", "-i", "-a", "file", "-C", "0", "-R", "0", "-r", str(RATE),
           "-F", str(out), str(soundfont), str(midi)]
    proc = run(cmd, check=False, capture_output=True, text=True, timeout=35)
    if proc.returncode:
        raise RuntimeError(proc.stderr or proc.stdout)
    with wave.open(str(out), "rb") as wav:
        assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) == (2, 2, RATE)
        assert 0 < wav.getnframes() < RATE * 12
        pcm = array("h", wav.readframes(wav.getnframes()))
    if sys.byteorder == "big":
        pcm.byteswap()
    assert max(abs(v) for v in pcm) < 32767, "unexpected clipping"
    return [(pcm[i] + pcm[i + 1]) / 65536 for i in range(0, len(pcm), 2)]


def pitch_levels(audio, onset, pitches):
    # Stable portion of the note; neither previous attack nor next eighth note.
    samples = audio[round((onset + .065) * RATE) : round((onset + .205) * RATE)]
    assert len(samples) >= .13 * RATE
    weighted = [v * (.5 - .5 * cos(2 * pi * k / (len(samples) - 1))) for k, v in enumerate(samples)]
    result = {}
    for pitch in pitches:
        omega = 2 * pi * 440 * 2 ** ((pitch - 69) / 12) / RATE
        energy = sum(v * complex(cos(omega * k), sin(omega * k)) for k, v in enumerate(weighted))
        result[pitch] = 20 * log10(max(4 * abs(energy) / len(samples), 1e-12))
    return result


def grouped(midi):
    events, _, tempo = notes(midi)
    by_tick = defaultdict(set)
    for tick, pitch, _ in events:
        by_tick[tick].add(pitch)
    return by_tick, tempo


def verify(parser_args, winner, duet, expected_count):
    win, tempo = grouped(winner)
    both, other_tempo = grouped(duet)
    assert tempo == other_tempo and tempo in (600_000, 625_000)
    with TemporaryDirectory(prefix="split-signal-render-") as tmp:
        root = Path(tmp)
        rend = [
            materialize(parser_args.exe, parser_args.soundfont, midi, root / f"test-{i}.wav")
            for i, midi in enumerate((winner, duet))
        ]
        results = []
        for tick, pitches in both.items():
            if len(pitches) != 2:
                continue
            assert len(win[tick]) == 1 and win[tick] <= pitches
            omitted, = pitches - win[tick]
            survivor, = win[tick]
            pairs = [pitch_levels(a, tick / TICKS * tempo / 1_000_000, pitches) for a in rend]
            gain = pairs[1][omitted] - pairs[0][omitted]
            assert pairs[0][survivor] > -65 and all(v > -65 for v in pairs[1].values()), pairs
            assert gain >= 24, pairs
            print(f"{duet.name} tick {tick}: restored MIDI {omitted}, +{gain:.1f} dB at its fundamental.")
            results.append(gain)
        assert len(results) == expected_count, results
    return results


def main():
    p = ArgumentParser(description=__doc__)
    p.add_argument("exe", type=lambda s: Path(s).resolve())
    p.add_argument("soundfont", type=lambda s: Path(s).resolve())
    p.add_argument("demo", type=lambda s: Path(s).resolve())
    p.add_argument("cards", type=lambda s: Path(s).resolve())
    a = p.parse_args()
    demo = verify(a, a.demo / "split-signal-winner.mid", a.demo / "split-signal-duet.mid", 4)
    imported = []
    for width in (320, 1280):
        imported += verify(a, a.cards / f"imported-winner-{width}.mid", a.cards / f"imported-duet-{width}.mid", 1)
    print(f"Offline synthesis passed: demo {min(demo):.1f}–{max(demo):.1f} dB; exchanged cards {min(imported):.1f} dB minimum.")


if __name__ == "__main__":
    main()
