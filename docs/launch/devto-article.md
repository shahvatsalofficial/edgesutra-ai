# EdgeSutra AI: receipts for "will this model fit?"

Edge AI write-ups often mix a static operator list with a device claim. EdgeSutra AI keeps those apart.

## Measured

- Static checks of declared model, device and runtime manifests.
- ONNX metadata only: operators, opsets, SHA-256. No inference.
- A toy dense layer timed on this host, labelled host-only.
- Recorded proof: 393 tests, 384 passed, 9 skipped; 2000 fuzz inputs, 0 crashes.
- 20 portable agent skills (instructions, not an autonomous agent).
- Needs Node.js 22 or later.

## Not measured

On-device inference, energy, carbon, peak memory, and quantized-model task quality. Those stay NOT_RUN or NOT_MEASURED.

Share a result with `edgesutra card` (1200 by 630, no paths or host names) or `edgesutra badge` (the badge states the evidence tier).

https://github.com/shahvatsalofficial/edgesutra-ai
