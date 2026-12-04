# STOCKFOOL Clip Lab

A local BRICK-YARD recipe: turn one legal chess PGN into a vertical H.264 MP4, put either side on the bottom, and optionally give one move a longer hold and gold treatment. Uses a synthetic demonstration game. No login, watermark, subscription, engine analysis, network calls during rendering, or bundled third-party binaries. The clip uses stepped positions and can add synthesized sound cues. It has no animation between positions, voiceover, or graphical import screen.

## Run
Use Node 24, Python 3.12, FFmpeg with `libx264` and `ffprobe` on PATH, and locally installed **DejaVu Sans** regular and bold available to Pillow (`DejaVuSans.ttf`, `DejaVuSans-Bold.ttf`). Tested on Debian Linux; Windows, macOS and phone playback have not been tested.

```sh
npm ci --ignore-scripts
python -m pip install -r requirements.txt
python render.py demo.pgn quick-mate.mp4 --bottom black --focus-ply 5 --title "A QUICK CHECKMATE"
python render.py demo.pgn punchy.mp4 --bottom black --pace punchy --sound --focus-ply 5
python smoke.py
```

`--focus-ply 5` highlights the fifth half-move, not the fifth full turn. The prototype accepts a single game, up to 128 kB and 240 half-moves. Use a new output filename. The input file is not uploaded, and no fonts are embedded in the video.

## Evidence and reuse

- [chess.js 1.4.0](https://github.com/jhlywa/chess.js/releases/tag/v1.4.0), [BSD-2-Clause license](https://github.com/jhlywa/chess.js/blob/v1.4.0/LICENSE): parse legal main-line positions; npm integrity recorded in the lockfile.
- [Pillow 13.0.0](https://github.com/python-pillow/Pillow/blob/13.0.0/LICENSE), MIT-CMU: draw the cards. [DejaVu font license](https://dejavu-fonts.github.io/License.html): use the installed glyphs, not font redistribution.
- [FFmpeg](https://ffmpeg.org/legal.html): external encoder, no binary distribution; license terms depend on the build and options. Tested with FFmpeg 7.1.5 with `libx264`. Tested runtime: Node 24.22.3, Python 3.12.16.
- [CHECKMATE-STUDIO](https://github.com/ReidMaxim/CHECKMATE-STUDIO/tree/0523a990724d29cfbabb19ae3d07b757b577e44a) already supports authored storyboards, orientation and rich Remotion output. Keep that for full episodes. This smaller prototype is a fast path from raw PGN and does not copy or modify CHECKMATE-STUDIO. Next candidate: generate reusable storyboard metadata for editorial timing, without coupling the projects or committing to an engine.
- Smoke tests check legality, rejection of malformed and multiple games, highlight placement after 180° rotation, focus timing, a full decode of both 1080 × 1920, 30 FPS MP4s, and output overwrite protection.

## Sound and timing

Steady and silent remain the defaults. `--pace punchy` trims ordinary moves while holding the chosen move and the finish. `--sound` generates distinct move, capture, check and checkmate cues with oscillators, not samples. Picture and sound share the same timeline. This adds no dependencies. The smoke test also fully decodes the AAC export and checks for audible, unclipped cues at the expected move times. Platform playback and perceived loudness still need a phone check.
