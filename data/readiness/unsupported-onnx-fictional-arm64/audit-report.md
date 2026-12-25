# EdgeSutra AI — Edge Readiness Audit Report

**Creator:** Vatsal Shah  
**Status:** BLOCKED  
**Integrity:** verified (SHA-256 recomputed)  
**Tool version:** 0.3.0  
**Recorded:** 2026-12-25T01:06:45.468Z  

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
| host-profile.json | aee741916c5a6c9c0034671d9f4194ca2f88a221ff8cb34b549561e0e5ed0298 | 97d8ff092f159ecae35ff1606246bed30363b7d31596488dcfadc9f87f669c96 |
| compatibility.json | 8002f682130531780bca0a62d60c2f8c5396e9031f608728634cdf031adbb716 | 993d9d559de4ff2d2f958a29c6cfad82e712085ba78d6676f6b72239835b52b5 |
| conversion-plan.json | c058619bb53ebd44bc2ae3cb8cd0a0847965997250c2310226d21acdb77016c0 | 76911d01071f57620a163421d49c4b8a7dc2902388aaec0d12326eaa96a36bc3 |
| benchmark-results.json | e7fb9dbcaa0e7b081f7b1a218e0fd39356c2cefb75c4de25a208f6ebf21096b3 | 752a0e0caedb4eb59f601e0d2c63170f9557c81bd058375cb40de0793478a5bd |
| model-inspection.json | d5a5953d95aa0ee5273a4df66b0e668407f1b64b2fceced0bd458f1d27a0cbfc | 1b1aa2fd0c55bacfb1058a5d461c9497cb03fa11e2e170df74c4fff9851e67f3 |

_Human approval is required before any deployment. SHA-256 detects corruption; it is not a signature and does not prove origin._
