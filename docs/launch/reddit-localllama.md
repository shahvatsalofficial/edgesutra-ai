# EdgeSutra AI: check a local model's declared contract before you buy hardware

Offline Node.js CLI, no API key. It does not run GGUF or llama.cpp. It reads ONNX metadata when you pass an ONNX file, and it checks declared manifests.

Measured: operator names, file SHA-256, and static agreement of model / device / runtime files. Recorded run: 393 tests (384 passed).

Not measured: tokens per second on your GPU, memory on device, or that a quantized export still answers well.

https://github.com/shahvatsalofficial/edgesutra-ai
