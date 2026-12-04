# Neon Seal
A local cyberpunk zine press. Sign a headline and dispatch in the browser; the message and signing key generate the poster's geometric pattern. Save the art as SVG or save a signed JSON packet that can be independently checked. Open the packet in another copy of the app and it will reconstruct the art rather than trust an external SVG. Flip a word in the demo and watch the artwork change and verification fail.

## Try it
Use Node 20.19+ to build:

```sh
npm ci --ignore-scripts
npm test
node build.mjs
```

Open `neon-seal-offline.html` in Chromium or another browser that supports secure-context Web Crypto from a local file. The app never sends data over the network. The generated 32-byte private key stays in the active tab, is not exported or persisted, and is replaced on reload. This is an art and provenance demonstration, not a key-management tool.

## What the signature means
- The fixed payload is UTF-8 JSON of the ordered array `[format, publicKey, title, slogan]`. It authenticates those exact text fields, not the bytes of any standalone SVG.
- Without a public-key fingerprint learned independently, the verifier says a valid packet's signer is untrusted. A matching fingerprint ties it to the corresponding key, not to a real name. A mismatching fingerprint is never treated as trusted.
- Do not rely on similarities in the geometric pattern or its shortened printed fingerprint. The full SHA-256 fingerprint is used for checking. Locally altered preview packets are never displayed as authenticated art.
- Packet import accepts only bounded JSON and escapes text before constructing the regenerated SVG. There is no executable content or URL field in the packet.

## Components and tests
Uses pinned [@noble/ed25519 3.0.0](https://github.com/paulmillr/noble-ed25519/releases/tag/3.0.0) for Ed25519 and [@noble/hashes 2.0.1](https://github.com/paulmillr/noble-hashes) for SHA-256 (MIT), with [esbuild 0.28.0](https://github.com/evanw/esbuild/releases/tag/v0.28.0) at build time. The lockfile fixes package integrity, and the standalone output carries the runtime notices.

Three Node tests verify trust states, tamper rejection, key substitution rejection, deterministic art and inert text. Offline Chromium at 320 and 1280 CSS pixels distinguished trusted, untrusted, and wrong-key packets; detected local edits; restored the original; exported and reloaded a packet after the tab changed keys; reconstructed the same poster; and made no external requests. Real-device Safari was not tested.
