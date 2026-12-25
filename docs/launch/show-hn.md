Title: Show HN: EdgeSutra AI – offline edge-AI checks with receipts

I built EdgeSutra AI, an offline CLI that asks whether an AI model fits a device and writes down what it actually checked.

Measured: static checks of declared model, device and runtime files; ONNX operator names and a SHA-256 of the file; a toy host-only timing on this machine. The recorded proof run has 393 tests (384 passed, 9 skipped) and 2000 fuzz cases with 0 crashes.

Not measured: on-device inference, energy, peak memory, or any claim that a model "runs" on a board. Device execution is always NOT_RUN.

https://github.com/shahvatsalofficial/edgesutra-ai
