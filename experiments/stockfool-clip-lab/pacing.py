"""Shared storyboard timing and synthesized audio; no samples or music assets."""
from array import array
from math import exp, pi, sin
import sys
import wave

RATE = 48_000

def plan(frames, pace, focus):
    # Multiples of 40 ms align the ffconcat input's default 25 Hz time base.
    starts = []
    end = 0
    for i, frame in enumerate(frames):
        dur = 0.64
        if i in (0, len(frames) - 1) or i == focus:
            dur = 1.52
        if pace == "punchy":
            dur = 0.36
            if frame.get("cue") in ("capture", "check"):
                dur = 0.60
            if i == 0: dur = 0.92
            if i == focus: dur = 1.36
            if i == len(frames)-1: dur = 1.64
        starts.append((end, round(dur * RATE)))
        end += starts[-1][1]
    return starts, end

def effect(cue, featured=False):
    tones = {
        "start": ((160, 0.16, 0.12, 0), (320, 0.18, 0.08, 0)),
        "move": ((1120, 0.052, 0.23, 0), (390, 0.048, 0.15, 0)),
        "capture": ((165, 0.17, 0.36, 0), (730, 0.05, 0.19, 0)),
        "check": ((440, 0.18, 0.27, 0), (660, 0.15, 0.19, 0.07)),
        "mate": ((294, 0.32, 0.30, 0), (440, 0.29, 0.18, 0.08), (587, 0.30, 0.15, 0.16)),
    }[cue]
    if featured:
        tones += ((90, 0.24, 0.10, 0),)
    return tones

def write_track(path, frames, starts, end, focus):
    samples = array("h", [0]) * end
    for i, frame in enumerate(frames):
        for freq, length, gain, delay in effect(frame.get("cue", "start"), i == focus):
            origin = starts[i][0] + round(delay * RATE)
            for j in range(min(round(length*RATE), end-origin)):
                t = j / RATE
                envelope = min(1, t/0.004) * exp(-5*t/length) * min(1, (length-t)/0.008)
                samples[origin+j] = max(-32767, min(32767,
                    samples[origin+j] + round(32000 * gain * envelope * sin(2*pi*freq*t))))
    if sys.byteorder != "little":
        samples.byteswap()
    with wave.open(str(path), "wb") as out:
        out.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        out.writeframes(samples.tobytes())
