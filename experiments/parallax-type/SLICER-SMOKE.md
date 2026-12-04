# STOCK / FOOL slicer smoke test

This is an offline software check of the stock STL already shared for review:
`sha256:d1185292716cb421652dd72641bbffcfc28d1b517f2459e7c225e46ec06403ff`.
It is **not** a printer profile, print recommendation, or G-code delivery. The engine is a local tool; no machine connection is used. Do not send smoke outputs to a printer.

## Pinned setup

- Debian amd64 [CuraEngine](https://packages.debian.org/trixie/cura-engine) `1:5.0.0-6`, reports Cura_SteamEngine 5.0.0. Package SHA-256 `d7506324458f70eb2ab7defc92fb008b1a0ff3ab4816d2f7f3f2f2fad6ed380d`. [Upstream CuraEngine 5.0.0](https://github.com/Ultimaker/CuraEngine/tree/5.0.0), AGPL-3.0-or-later per Debian and the executable. Used unmodified; not bundled.
- Debian binary libraries: libarcus5 `5.0.0-6+b4` (`33409e81f8b8cdc91ed1c0544d239f95944adf8c246de6aa229d1369f8ddec90`) and libpolyclipping22 `6.4.2-9+b1` (`c16905d70a0e1a0dc1564b56a8837a7a4fccde182871c628346b209c1650088b`). Debian packages were extracted into an isolated folder, not installed on a system or linked to a printer.
- Generic unmodified Cura 5.0.0 definitions: [fdmprinter](https://github.com/Ultimaker/Cura/blob/71f256830da76474c914db9f0fab65c6fd357c26/resources/definitions/fdmprinter.def.json) SHA-256 `077d194b2252a8b04b7d1ab6df05a5a4ecfaef730a4fd56eb6a26364cbd8c5a7` and [fdmextruder](https://github.com/Ultimaker/Cura/blob/71f256830da76474c914db9f0fab65c6fd357c26/resources/extruders/fdmextruder.def.json) SHA-256 `556f9d2d1d0232ff19576b6dd96895dfb2a0f6a0e33b2b1c3f942b833685ed46`. These definition files are not included; keep them together when testing.

Set the shell paths to the engine, definition, mesh and a scratch directory on your test host:

```sh
case_mode=true # Run once with true and once with false
"$engine" slice -m2 -j "$definition" \
  -s machine_width=220 -s machine_depth=220 -s machine_height=220 -s machine_center_is_zero=false \
  -s layer_height=0.20 -s layer_height_0=0.20 -s machine_nozzle_size=0.4 -s line_width=0.4 \
  -s mesh_position_x=0 -s mesh_position_y=0 -s center_object=true \
  -s support_enable="$case_mode" -s support_type=everywhere -s support_angle=50 -s adhesion_type=none \
  -s machine_start_gcode= -s machine_end_gcode= \
  -l "$mesh" -o "$scratch/validation-$case_mode.gcode"
```

The generic definition is not a Kobra Neo profile. It uses 2.85 mm filament and printed warnings about unsupported polygon settings. The analyzer measures geometry and layering from actual XY extrusion commands, not the machine-boundary warning or header coordinates.

```sh
python checks/slice_stats.py "$scratch/validation-true.gcode" "$scratch/validation-false.gcode"
```

The comparison checks the printed layer count, positive model extrusion on every layer, actual extrusion-position bounds, and whether adding support changes toolpaths. It does not test underextrusion, bed adhesion, overhang reliability, support removal, or whether a real print matches the two views. Support disabled is a diagnostic control, not a recommendation.

## Observed result

Both cases exited successfully and ended at layer 159 (160 layers counting from zero), with model extrusion on each layer. Parsed extrusion endpoints in both were X 24.2–195.8 mm, Y 46.2–173.8 mm, and Z 0.2–32.0 mm in the nominal 220 mm test envelope.

| Diagnostic run | Model layers | Layers with support paths | Positive XY extrusion moves | Support-only moves |
|---|---:|---:|---:|---:|
| Support enabled | 160 | 139 | 460,725 | 206,388 |
| Support disabled | 160 | 0 | 254,422 | 0 |

The enabled case is support-heavy: roughly 45% of positive XY extrusion moves were labeled support. The disabled case completing is not evidence that unsupported pieces can print. Cura's time, filament and coordinate headers were placeholder values in this CLI run, so no print time, actual material use, or hardware fit estimate is claimed. Do not use the full-size sample as a first print without a printer-specific setup and an overhang/support-removal review; a smaller intentionally scoped coupon would be the next physical experiment.
