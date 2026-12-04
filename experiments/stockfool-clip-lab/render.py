"""Render a vertical local chess recap from a checked PGN, without hosted APIs."""
import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw, ImageFont
from pacing import RATE, plan, write_track

HERE = Path(__file__).resolve().parent
FONT = "DejaVuSans.ttf"
BOLD = "DejaVuSans-Bold.ttf"
GLYPH = dict(zip("kqrbnp", "♚♛♜♝♞♟"))
INK = "#112620"
IVORY = "#f9edcb"
GOLD = "#f4cf79"

def axes(side):
    return ("abcdefgh", "87654321") if side == "white" else ("hgfedcba", "12345678")

def pieces(fen):
    out = {}
    for rank, row in zip("87654321", fen.split()[0].split("/"), strict=True):
        file = 0
        for value in row:
            if value.isdigit():
                file += int(value)
            else:
                out["abcdefgh"[file] + rank] = value
                file += 1
    return out

def card(frame, data, side, title, focus):
    img = Image.new("RGB", (1080, 1920), INK)
    d = ImageDraw.Draw(img)
    def text(x, y, word, size, fill=IVORY, anchor="lm", bold=False):
        d.text((x, y), word, font=ImageFont.truetype(BOLD if bold else FONT, size), fill=fill, anchor=anchor)
    d.rounded_rectangle((65, 160, 925, 1680), radius=36, fill="#1a352d", outline="#446052", width=3)
    d.line((105, 232, 885, 232), fill="#446052", width=3)
    text(109, 203, "STOCKFOOL  /  CLIP LAB", 26, GOLD, bold=True)
    text(105, 318, title[:26], 51, bold=True)
    text(109, 380, "POWERED BY QUESTIONABLE MOVES.", 28, "#a9bdb0")
    files, ranks = axes(side)
    top = "black" if side == "white" else "white"
    text(111, 532, f"{top.upper()}  /  {data[top][:26]}", 28, bold=True)
    text(112, 1362, f"{side.upper()}  /  {data[side][:26]}", 28, bold=True)
    d.rounded_rectangle((91, 573, 899, 1327), radius=18, fill=INK)
    x0, y0, s = 127, 591, 92
    pos = pieces(frame["fen"])
    for row, rank in enumerate(ranks):
        for col, file in enumerate(files):
            square = file + rank
            x, y = x0+col*s, y0+row*s
            fill = "#cfc9a7" if (row+col)%2 == 0 else "#52766a"
            if square == frame.get("from"): fill = "#d8b777"
            if square == frame.get("to"): fill = GOLD
            d.rectangle((x,y,x+s-1,y+s-1), fill=fill)
            if square in pos:
                p = pos[square]
                c, edge = (IVORY, "#203832") if p.isupper() else ("#182320", "#d0c6a4")
                d.text((x+s/2, y+s/2-7), GLYPH[p.lower()], font=ImageFont.truetype(FONT,72),
                       anchor="mm", fill=c, stroke_width=2, stroke_fill=edge)
            if row == 7: text(x+s-8,y+s-12,file,15,INK,"mm",True)
            if col == 0: text(x+8,y+12,rank,15,INK,"mm",True)
    highlight = focus is not None and focus == frame.get("ply")
    d.rounded_rectangle((103, 1434, 887, 1567), radius=25, fill=GOLD if highlight else INK)
    text(133, 1468, "FEATURED MOVE" if highlight else "THE GAME", 21, INK if highlight else GOLD, bold=True)
    text(133, 1518, frame["label"], 37, INK if highlight else IVORY, bold=True)
    d.line((111, 1630, 875, 1630),fill="#446052",width=9)
    n = frame.get("ply", 0)
    if n: d.line((111,1630,111+764*n/(len(data["frames"])-1),1630),fill=GOLD,width=9)
    return img

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("pgn", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--bottom", choices=("white","black"), default="white")
    p.add_argument("--title", default="THE QUICK RECAP")
    p.add_argument("--focus-ply", type=int, help="Hold this half-move longer; no engine judgment is implied.")
    p.add_argument("--pace", choices=("steady","punchy"), default="steady")
    p.add_argument("--sound", action="store_true", help="Add original synthesized board and tactical cues.")
    a = p.parse_args()
    if a.output.suffix.lower() != ".mp4" or a.output.exists():
        p.error("Output must be a new .mp4 file; existing files are not overwritten.")
    data = json.loads(subprocess.check_output(["node", str(HERE/"positions.mjs"), str(a.pgn)]))
    frames = data["frames"]
    if a.focus_ply is not None and not 1 <= a.focus_ply < len(frames):
        p.error("--focus-ply must identify a move in the game.")
    with TemporaryDirectory(prefix="clip-lab-") as temp:
        work = Path(temp)
        starts, end = plan(frames, a.pace, a.focus_ply)
        playlist = ["ffconcat version 1.0"]
        for i, frame in enumerate(frames):
            filename = f"frame-{i:03d}.png"
            card(frame, data, a.bottom, a.title, a.focus_ply).save(work/filename)
            duration = starts[i][1] / RATE
            playlist.extend([f"file {filename}", f"duration {duration}"])
        playlist.append(f"file {filename}")
        (work/"replay.txt").write_text("\n".join(playlist)+"\n")
        command = ["ffmpeg","-hide_banner","-loglevel","error","-n","-f","concat","-safe","1",
                   "-i",str(work/"replay.txt")]
        if a.sound:
            track = work/"board.wav"
            write_track(track, frames, starts, end, a.focus_ply)
            command += ["-i",str(track),"-c:a","aac","-b:a","96k"]
        command += ["-t",f"{end / RATE:.6f}","-vf","fps=30","-c:v","libx264","-threads","4",
                    "-pix_fmt","yuv420p","-movflags","+faststart",str(a.output.resolve())]
        subprocess.run(command,check=True)

if __name__ == "__main__":
    main()
