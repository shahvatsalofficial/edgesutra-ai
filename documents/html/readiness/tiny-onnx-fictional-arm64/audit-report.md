# EdgeSutra AI — Edge Readiness Audit Report

**Creator:** Vatsal Shah  
**Status:** REVIEW_REQUIRED  
**Integrity:** verified (SHA-256 recomputed)  
**Tool version:** 0.3.0  
**Recorded:** 2026-12-25T01:06:44.748Z  

> **Verdict: REVIEW_REQUIRED** — BLOCKED on any failed static check; REVIEW_REQUIRED otherwise; GO_CANDIDATE needs verified on-device evidence plus human sign-off, which this tool cannot produce.

**Model:** tiny.onnx  
**Device:** fictional-arm64-prototype  
**Runtime:** onnx-cpu-declared  
**Inputs:** user-supplied  
**Static compatibility:** REQUIRES_VERIFICATION  
**Environment:** Node v24.15.0 · win32/x64  

## Findings

| ID | Severity | Finding | Detail |
|---|---|---|---|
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
| host-profile.json | 3a376e2b705cf442950a3cb648dc71c1fef3473ead3bd4639c0a27677115bf29 | d3884d03cb6a51e5b792ab72849d89cbbff33c2e17a818665067e3714248d986 |
| compatibility.json | f927a513adc0f34ffbd0f46079a16e40fe50e6a912e1e5d4b81045f535409b7d | 129bd939d0c29ca556dc2c8a229028da9921ce5cb548a62216a3895717446341 |
| conversion-plan.json | 85dd8ff128296b2c2feb1bf7317d19cdc11c40953da79c2b5a5f84be217e0501 | e51456ecbed7e5b37168718751dd40466548f3942d5e32665078ad34549eabec |
| benchmark-results.json | ae4c68944d35cb9673cea0115639b4950607989e03eecdb2a5a5a44622a87d69 | ce42fdb101eb8e2ab96c9cf0f121498c444b170ed2f72673bf430b57c6f937c4 |
| model-inspection.json | f6460c33f82026a87146d78053810fa968ed943d9356db51c846d3b73597c7b9 | 2cbddc28ec3125f1cbdb70fb7c89232e3b802dea245abacf979da13555875845 |

_Human approval is required before any deployment. SHA-256 detects corruption; it is not a signature and does not prove origin._
