# Moonprint
Two noisy patterns on two clear sheets. Stack and align them and an image appears. This is a printable optical puzzle for a gallery, card, or escape-room prop, not a tool for protecting sensitive information. Work stays local.

## Make a pair
Requires Node.js 20+ and npm.

```sh
npm ci --ignore-scripts
npm test
node cli.mjs --demo /tmp/moonprint-demo
node cli.mjs your-icon.png /tmp/moonprint-custom
```

The output directory must not exist. Each run creates a two-page US Letter PDF and a separate three-panel PNG; the third panel shows the combined image. Source PNGs are at most 128 × 128 and 2 MB. A clean binary silhouette works best. Transparency is treated as white, and the CLI does not preserve color.

If your printer supports clear transparency media, print each page at 100% scale, without Fit to Page. Check the 50 mm scale bar and overlay the crosses without flipping either sheet. Both panels require the same scale and orientation. The optical stack has not been tested on physical transparencies.

## What the components do
[PNGJS 7.0.0](https://github.com/pngjs/pngjs/blob/main/CHANGELOG.md#700---19022023) (MIT) reads a local bitmap and writes the preview. [pdf-lib 1.17.1](https://github.com/Hopding/pdf-lib/releases/tag/v1.17.1) (MIT, tag commit `4beebbef7a261ed0be089bb1d63a5b6e28cc488a`) turns the mask into aligned, resolution-independent print vectors. Exact npm archives are locked by version and integrity; no upstream binaries or assets are included.

The optical method comes from [Naor and Shamir's visual cryptography](https://www.torsten-schuetze.de/sommerakademie2009/papers/Naor_Shamir_Visual_Cryptography_1994.pdf). Each source pixel expands into a tile of four cells. Each individual sheet has two black cells per tile. When a source pixel is dark, the masks complement each other and the stack makes four black cells. For a bright pixel they overlap and the stack keeps two black cells. New sheets are randomized per run. Keep the digital preview separate if you want someone's first look to be the optical reveal.

## What I tested
Three Node tests verify every balanced tile and exact reconstruction, PNG validation and alpha handling, and the two PDF page sizes. The actual CLI exported the original crescent sample and a separate 2 × 2 PNG; it refused an existing output directory. Poppler `pdftocairo` 25.03.0 rasterized the PDF at 288 dpi; an independent Pillow checker matched all 12,288 sample cells on each plate and all four registration crosses. Reproduce the raster test on a fresh demo output:

```sh
pdftocairo -png -r 288 /tmp/moonprint-demo/moonprint-plates.pdf /tmp/moonprint-demo/raster
python verify_demo_raster.py /tmp/moonprint-demo
```
