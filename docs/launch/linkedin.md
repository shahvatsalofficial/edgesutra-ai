EdgeSutra AI is an offline CLI for one question: what did we actually check about this model and this device?

Measured: static checks of declared files, ONNX metadata, and a host-only toy timing. Recorded proof run: 393 tests, 384 passed.

Not measured: on-device inference, energy, or a production deployment gate. The tool never says a model ran on a board when it did not.

Share-safe result cards and README badges state the evidence tier. Drafts only; I post when I choose.

https://github.com/shahvatsalofficial/edgesutra-ai
