export default {
  "schemaVersion": 1,
  "kind": "audit-report",
  "tool": "EdgeSutra AI",
  "toolVersion": "0.2.2",
  "status": "REVIEW_REQUIRED",
  "recordedAt": "2026-11-24T19:48:47.517Z",
  "environment": {
    "node": "v24.15.0",
    "platform": "win32",
    "architecture": "x64"
  },
  "subject": {
    "modelId": "toy-dense-model-v1",
    "deviceId": "fictional-arm64-prototype",
    "runtimeId": "toy-js",
    "modelSha256": null,
    "inputs": "bundled-synthetic-fixtures"
  },
  "compatibilityStatus": "STATICALLY_COMPATIBLE",
  "verdict": "REVIEW_REQUIRED",
  "verdictRule": "BLOCKED on any failed static check; REVIEW_REQUIRED otherwise; GO_CANDIDATE needs verified on-device evidence plus human sign-off, which this tool cannot produce.",
  "findings": [
    {
      "id": "ES-UNKNOWN-REAL-DEVICE-EXECUTION",
      "severity": "review",
      "title": "Unverified: real-device-execution",
      "detail": "No model execution or performance measurement on this target has occurred"
    },
    {
      "id": "ES-NOT-RUN-DEVICE",
      "severity": "review",
      "title": "No target-device execution",
      "detail": "No model was executed on the target device. Static manifest checks and a host-only toy benchmark do not prove device support."
    },
    {
      "id": "ES-NOT-MEASURED-ENERGY",
      "severity": "info",
      "title": "Energy, carbon and peak memory not measured",
      "detail": "Reported as NOT_MEASURED; never estimated or substituted."
    },
    {
      "id": "ES-SYNTHETIC-INPUT",
      "severity": "info",
      "title": "Bundled synthetic fixtures used",
      "detail": "Manifests are declared claims, not observations."
    }
  ],
  "evidence": [
    {
      "artifact": "compatibility.json",
      "tier": "STATIC_MATCH",
      "proves": "Declared model/runtime/device contracts agree or disagree",
      "doesNotProve": "That the model runs on the device"
    },
    {
      "artifact": "benchmark-results.json",
      "tier": "MEASURED_HOST_ONLY",
      "proves": "A toy Node.js model ran on this host CPU with timed samples",
      "doesNotProve": "Target-device latency, energy, peak memory or edge-runtime behavior"
    },
    {
      "artifact": "conversion-plan.json",
      "tier": "NOT_RUN",
      "proves": "A reviewable plan exists",
      "doesNotProve": "That any conversion was executed"
    }
  ],
  "notTested": [
    "Physical or virtual target-device inference",
    "ONNX Runtime / LiteRT / ExecuTorch execution",
    "Quantized-model task quality on held-out data",
    "Energy, thermal and battery behavior",
    "Offline reliability under interruption",
    "Package signing and provenance beyond SHA-256"
  ],
  "artifacts": {
    "host-profile.json": {
      "sha256": "7b14ac9b781048d084abc850c76417059ed519fcceb3f671739055f270495728",
      "integrity": "c1650c93f612225424f2a33d5916c07066800f07dd98b42ee053bc78bdc29ae1"
    },
    "compatibility.json": {
      "sha256": "2a4bb2c9baf1708af3f9adbbc33b9e0b5da35a820c3f1be2688df8b5b8d2b3a5",
      "integrity": "d4da6f0546f78b373837db320167c6d47badbc2c214c7bba9134593eefb7a803"
    },
    "conversion-plan.json": {
      "sha256": "32882eb2c46c05c1db7e849ebaad18babea1bec519d8507ce87b81e5292ef8c9",
      "integrity": "a7f25ca36e6bf90bb74c025c5734db54a4849f55313b64d5bff2cf5fb28bf00b"
    },
    "benchmark-results.json": {
      "sha256": "8bce89f5d967c66982287a98ebe964d6cda81938ff02dd7edceab8ed513f373c",
      "integrity": "28b4bce6b03a2b1984b708309acffb0183fb749ae6ea8bb4bbace94a1915173a"
    }
  },
  "humanApprovalRequired": true,
  "integrity": "799b38f79b1b734d9e8627f552dc13727a31eafae5add53420946c95a7eca6de"
};
