# Clockwork Alibi
A fictional, offline micro-mystery. A museum label has been swapped. The printer and gallery can't agree on the time, but they both logged a bell that was known to ring at 19:00. Use it to correct the clocks, then prove a candidate job matches both the recorded ribbon color and the two-minute transfer. The graph updates as you correct timestamps; each part can be investigated in the text evidence instead of using the graph.

This is a deduction toy, not forensic software. Every person, recording and event is generated from the case number. The shortest playable loop runs entirely in one HTML file with no server, accounts or file access.

## Run
Node.js 20+ and npm from this folder:

```sh
npm ci --ignore-scripts
npm test
node build.mjs
```

Open `clockwork-alibi-offline.html`. Case numbers 1–9999 regenerate the same evidence and rotate labels, times, and the winning print-job slot. Cases share the same museum scenario and puzzle rule; they are not 9,999 distinct stories.

## Open-source parts
- [sql.js 1.15.0](https://github.com/sql-js/sql.js/releases/tag/v1.15.0), MIT, tag commit `2824d38946bab8b81d3000d5db8435411cb212ff`. Uses its new single-file WASM build of SQLite (public domain). The browser stores original fictional documents as rows and uses parameterized queries to compare corrected timestamps without changing the originals.
- [Cytoscape.js 3.34.3](https://github.com/cytoscape/cytoscape.js/releases/tag/v3.34.3), MIT, tag commit `716a1cb6c6015d57b674abe626deaeb5e817ee30`. The graph projects those live query results as one-clue and two-clue links. SQLite is the source of truth; changing the graph cannot change the evidence.

The lockfile pins package versions and integrity. The local HTML build embeds both upstream MIT notices. No upstream library files are committed.

## Verified
Three Node tests passed, including 150 seeds with exactly one two-clue solution, plausible one-clue decoys, deterministic cases, and preservation of original timestamps. Offline Chromium at 320 and 1280 CSS pixels loaded the actual inline WASM and rendered the Cytoscape board. Both checks calibrated clocks, rejected a one-clue claim, accepted a proved claim, and reset into another case without external requests, overflow, or page errors. Real-device Safari and screen readers were not tested.
