# EdgeSutra AI for embedded: say NOT_RUN when nothing ran on the board

If you ship firmware, you already know a host timing is not a device timing. This CLI writes that down.

Measured: static contract of declared files; ONNX metadata; host-only toy timing. Proof: 2000 fuzz cases, 0 crashes.

Not measured: interrupt latency, energy, thermal, or any physical board. Device execution is NOT_RUN in this release.

https://github.com/shahvatsalofficial/edgesutra-ai
