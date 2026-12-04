"""Integration test: PGN validation, board orientation, and two decoded MP4s."""
from array import array
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from render import axes, card
from pacing import RATE, plan

def probe(video, sound=False):
    raw = subprocess.check_output(["ffprobe","-v","error","-show_entries",
        "stream=codec_name,width,height,r_frame_rate:format=duration","-of","json",str(video)])
    data = json.loads(raw)
    assert data["streams"][0] == dict(codec_name="h264", width=1080, height=1920, r_frame_rate="30/1"), data
    assert [stream["codec_name"] for stream in data["streams"][1:]] == (["aac"] if sound else []), data
    subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(video),"-f","null","-"],check=True)
    return float(data["format"]["duration"])

def main():
    data = json.loads(subprocess.check_output(["node","positions.mjs","demo.pgn"]))
    assert len(data["frames"]) == 8
    assert data["frames"][-1]["label"] == "4. Qxf7#"
    assert data["frames"][-1]["cue"] == "mate"
    assert [tuple(axis[0] for axis in axes(side)) for side in ("white","black")] == [("a","8"),("h","1")]
    assert [axes(side)[1][-1] for side in ("white","black")] == ["1","8"]
    # With White on the bottom e4 is the fifth file and fifth row;
    # after a 180° flip its highlight moves to the fourth file and fourth row.
    move = data["frames"][1]
    for side, col, row in [("white",4,4),("black",3,3)]:
        img = card(move, data, side, "DEMO", 1)
        assert img.getpixel((127 + col*92 + 2,591 + row*92 + 2)) == (244,207,121)
    with TemporaryDirectory() as d:
        work = Path(d)
        for n, pgn in enumerate(("1. e5 *", Path("demo.pgn").read_text()*2)):
            bad = work/f"bad-{n}.pgn"
            bad.write_text(pgn)
            assert subprocess.run(["node","positions.mjs",str(bad)],capture_output=True).returncode != 0
        lengths = {}
        for side in ("white","black"):
            out = work/f"{side}.mp4"
            args = [sys.executable,"render.py","demo.pgn",str(out),"--bottom",side]
            if side == "black": args += ["--focus-ply","5"]
            subprocess.run(args,check=True)
            lengths[side] = probe(out)
            assert subprocess.run(args,capture_output=True).returncode != 0
        assert 0.75 < lengths["black"] - lengths["white"] < 0.95, lengths
        scored = work/"scored.mp4"
        subprocess.run([sys.executable,"render.py","demo.pgn",str(scored),"--sound",
                        "--pace","punchy","--bottom","black","--focus-ply","5"],check=True)
        duration = probe(scored, sound=True)
        starts, end = plan(data["frames"], "punchy", 5)
        assert abs(duration - end/RATE) < 0.08, duration
        assert duration < lengths["black"] - 1, lengths
        pcm = subprocess.check_output(["ffmpeg","-v","error","-i",str(scored),"-map","0:a:0",
                                       "-ar",str(RATE),"-ac","1","-f","s16le","-"])
        samples = array("h")
        samples.frombytes(pcm)
        if sys.byteorder != "little": samples.byteswap()
        assert max(abs(x) for x in samples) < 26_000
        for start, _ in starts:
            assert max(abs(x) for x in samples[start:start+RATE//25]) > 400
            if start != starts[-1][0]:
                assert max(abs(x) for x in samples[start+RATE//4:start+RATE//4+RATE//50]) < 100
    print("Passed: PGN, board flip, no overwrite, silent and AAC full decodes, cue levels and timing, and faster punchy export.")

if __name__ == "__main__":
    main()
