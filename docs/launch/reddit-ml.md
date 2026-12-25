# EdgeSutra AI: evidence-first edge AI checks (offline CLI)

I maintain an Apache-2.0 CLI that separates measured, declared and unknown when you ask if a model fits an edge device.

Measured: declared-file static checks; ONNX metadata (no execution); a host-only toy benchmark labelled as host-only. Proof run: 393 tests, 384 passed, 9 skipped; 2000 fuzz cases, 0 crashes.

Not measured: target-device latency, energy, carbon, or task quality of a quantized model. The default verdict is BLOCKED or REVIEW_REQUIRED. GO_CANDIDATE is never emitted.

Repo: https://github.com/shahvatsalofficial/edgesutra-ai
