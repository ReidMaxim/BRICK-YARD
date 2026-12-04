# Loop Lantern
Make a postcard that animates without a screen. An original koi loop (or six of your own frames) becomes a printed motion plate. Slide a striped transparency across it to expose one frame at a time. A companion GIF shows the intended loop, decoded from the actual interlaced plate.

## Run
Requires Node 20+ and npm.

```sh
npm ci --ignore-scripts
npm test
node cli.mjs --demo /tmp/loop-lantern
node cli.mjs /path/to/six-frames /tmp/my-lantern
```

For custom artwork, supply six 40 × 32 PNGs in that directory, named `frame-01.png` through `frame-06.png`. Up to 500 kB each. Input maps to a four-color palette and alpha composites over the dark backing. Output directory must be new. No files are sent over the network.

The output is a US Letter PDF (motion plate, then separate mask) and an animated GIF. Print page 1 on opaque paper and page 2 on clear transparency if the printer supports it. Print both at 100% and check the 50 mm line. Lay the upright mask over the plate, align the horizontal guides, and slide it a few millimeters sideways. The mask covers five stripes out of every six. Each shift of one stripe (0.635 mm) exposes the next frame. Actual print contrast and alignment were not tested.

## Components
This is a classic [barrier-grid animation](https://hcie.csail.mit.edu/research/fabobscura/fabobscura.html), not a new optical technique. The prototype's own art and layout are original. [PNGJS 7.0.0](https://github.com/pngjs/pngjs) loads frames, [pdf-lib 1.17.1](https://github.com/Hopding/pdf-lib/releases/tag/v1.17.1) writes vector plates, and [gifenc 1.0.3](https://github.com/mattdesl/gifenc) encodes the digital control. All three package distributions have MIT notices and their versions/tarball integrities are locked. No upstream code is bundled in the outputs.

## Verification
Three unit tests passed. Both the demo plate and a separately authored six-PNG set were rendered to images by Poppler and reconstructed by translating the raster mask. On each output, all six phases matched their decoded GIF (7,680 color samples), and the other 5 stripe modes were masked for every sample. The CLI also refused to overwrite an existing output directory. To repeat the independent check with Poppler and Pillow:

```sh
pdftocairo -png -r 240 /tmp/loop-lantern/loop-lantern-plates.pdf /tmp/loop-lantern/plate
python verify_plate_raster.py /tmp/loop-lantern
```
