# EdgeSutra AI — Edge Readiness Audit Report

**Creator:** Vatsal Shah  
**Status:** BLOCKED  
**Integrity:** verified (SHA-256 recomputed)  
**Tool version:** 0.2.2  
**Recorded:** 2026-12-23T21:20:26.095Z  

> **Verdict: BLOCKED** — BLOCKED on any failed static check; REVIEW_REQUIRED otherwise; GO_CANDIDATE needs verified on-device evidence plus human sign-off, which this tool cannot produce.

**Model:** unsupported.onnx  
**Device:** fictional-arm64-prototype  
**Runtime:** onnx-cpu-declared  
**Inputs:** user-supplied  
**Static compatibility:** INCOMPATIBLE  
**Environment:** Node v24.15.0 · win32/x64  

## Findings

| ID | Severity | Finding | Detail |
|---|---|---|---|
| ES-COMPAT-OPERATORS | blocker | Check failed: operators | Missing declared ops: CustomMagic |
| ES-UNKNOWN-MEMORY-ESTIMATE | review | Unverified: memory-estimate | No declared model memory requirement |
| ES-UNKNOWN-RUNTIME-PRESENT | review | Unverified: runtime-present | Installation not verified on target |
| ES-UNKNOWN-REAL-DEVICE-EXECUTION | review | Unverified: real-device-execution | No model execution or performance measurement on this target has occurred |
| ES-NOT-RUN-DEVICE | review | No target-device execution | No model was executed on the target device. Static manifest checks and a host-only toy benchmark do not prove device support. |
| ES-NOT-MEASURED-ENERGY | info | Energy, carbon and peak memory not measured | Reported as NOT_MEASURED; never estimated or substituted. |
| ES-SYNTHETIC-INPUT | info | User-supplied manifests are declarations | Manifests are declared claims, not observations. |

## Evidence tiers

| Artifact | Tier | Proves | Does not prove |
|---|---|---|---|
| compatibility.json | STATIC_MATCH | Declared model/runtime/device contracts agree or disagree | That the model runs on the device |
| benchmark-results.json | MEASURED_HOST_ONLY | A toy Node.js model ran on this host CPU with timed samples | Target-device latency, energy, peak memory or edge-runtime behavior |
| conversion-plan.json | NOT_RUN | A reviewable plan exists | That any conversion was executed |
| model-inspection.json | METADATA_ONLY | Operator names, opsets and SHA-256 were read from ONNX protobuf bytes | ONNX validity, shape inference or inference correctness |

## Not tested

- Physical or virtual target-device inference
- ONNX Runtime / LiteRT / ExecuTorch execution
- Quantized-model task quality on held-out data
- Energy, thermal and battery behavior
- Offline reliability under interruption
- Package signing and provenance beyond SHA-256

## Artifact hashes

| File | SHA-256 | Embedded integrity |
|---|---|---|
| host-profile.json | 01c8dd595ce934ac5dfaf83b721a910c46dcf08441775e77cdc5eeec6f8c49aa | 6d258eb798c429f661a25b04296b23364fc74ef02b8fbd6b2c842979459f80d3 |
| compatibility.json | 8002f682130531780bca0a62d60c2f8c5396e9031f608728634cdf031adbb716 | 993d9d559de4ff2d2f958a29c6cfad82e712085ba78d6676f6b72239835b52b5 |
| conversion-plan.json | c058619bb53ebd44bc2ae3cb8cd0a0847965997250c2310226d21acdb77016c0 | 76911d01071f57620a163421d49c4b8a7dc2902388aaec0d12326eaa96a36bc3 |
| benchmark-results.json | d68df7017f601c4a2f640c7130f6e57913980965867f537d535771fcc6fbb450 | 37e70746d498a8cf47caca5437a28ef039df27bbf850b98323a4205eea6dc4f5 |
| model-inspection.json | d5a5953d95aa0ee5273a4df66b0e668407f1b64b2fceced0bd458f1d27a0cbfc | 1b1aa2fd0c55bacfb1058a5d461c9497cb03fa11e2e170df74c4fff9851e67f3 |

_Human approval is required before any deployment. SHA-256 detects corruption; it is not a signature and does not prove origin._
