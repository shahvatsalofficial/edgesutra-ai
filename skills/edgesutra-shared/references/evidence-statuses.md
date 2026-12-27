# Evidence statuses

Use only these words. Do not invent a status that sounds like success.

| Status | Meaning |
|---|---|
| `STATICALLY_COMPATIBLE` | Declared model, device and runtime manifests agree. Nothing ran on a device. |
| `REQUIRES_VERIFICATION` | A declared field is missing or could not be checked. |
| `INCOMPATIBLE` | A declared check failed. `edgesutra check` exits 1. |
| `NOT_TESTED` | The check was not performed. |
| `NOT_RUN` | Target-device execution did not happen. |
| `NOT_MEASURED` | A quantity such as energy, peak memory or target latency was not measured. |
| `HOST_ONLY_TEST` | A toy benchmark ran on this host CPU, not on an edge device. |
| `METADATA_ONLY` | ONNX bytes were read. The model was not executed. |
| `REVIEW_REQUIRED` | Audit verdict: no static blocker, but device evidence is missing. |
| `BLOCKED` | Audit verdict: at least one static check failed. |
| `GO_CANDIDATE` | Reserved. This tool never emits it without verified on-device evidence and human sign-off, which it cannot produce. |

A faster host number is not a device result. A manifest claim is not an observation.
