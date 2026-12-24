# Share results safely

A result card, a README badge, a Try page and a gallery let you show an EdgeSutra result without leaking a path, a host name or a secret.

## Result card

```bash
edgesutra audit --out ./edge-audit
edgesutra card ./edge-audit
```

`card` writes a 1200 by 630 SVG and PNG in light and dark, plus `share.txt`. The image shows the model name, the device name, the evidence tier in plain words, the verdict, the tool version, the brand mark and the line "checked offline" (or "prepared offline" when nothing was checked). It never draws a file path, a user name, a host name or model bytes.

If a name in the report looks like a path, an address or a claim word such as "passed", the card says "unnamed" instead. `--name` and `--device-name` let you choose a safe label.

## Badge

```bash
edgesutra badge ./edge-audit --device-name "Raspberry Pi 5"
```

Writes `edge-badge.svg` and prints a Markdown snippet. The badge always states the evidence tier. A `STATIC_MATCH` badge says "static only". A `NOT_RUN` badge never uses the words pass, ready or compatible.

## Try page

The Try page on the documentation site reads a report in the browser. Nothing is uploaded. The Share button copies a share-safe sentence, or uses the Web Share API when the browser has it.

## Results gallery

People add a result by pull request to `data/gallery.json`. The Pages path is `/results/`. Device examples stay at `/gallery/`. `node scripts/check-gallery.mjs` rejects a missing evidence tier, a leak, or a claim word. Nothing is published automatically.

## What is not proven

A card or a badge is a picture of a report. It is not a signature, and it is not proof that a model runs on a device.
