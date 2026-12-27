export default {
  "schemaVersion": 1,
  "kind": "audit-report",
  "tool": "EdgeSutra AI",
  "toolVersion": "0.3.0",
  "status": "REVIEW_REQUIRED",
  "recordedAt": "2026-12-25T01:06:41.966Z",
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
      "sha256": "abce35905bb51b485f1036aa9bc122b7d39eeb911a72bf957fa6e82e850e2a7f",
      "integrity": "fab0e8afd91033dd022e6f2e829a0974c3e8dad6571ea84df21d0f02e2c354d7"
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
      "sha256": "165f61b3f7e279ef85ce0a84458a1165b8a1321d01f368e9ae4108e1fc7712be",
      "integrity": "019cafdbf976b64ba59f466b8a3ffdd3f58b635ad1dc6556a0458f29dec22ad3"
    }
  },
  "humanApprovalRequired": true,
  "integrity": "d4eabc8bbf933b018a717c8b62469d3ef87a4332668fdbcd322be9f4e8c1c2ba"
};
