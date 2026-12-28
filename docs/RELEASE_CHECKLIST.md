# Release audit checklist

- [ ] Verify global brand, domain, package and trademark availability.
- [ ] Run CI on supported operating systems and exact Node versions.
- [ ] Build `edgesutra-win-x64.exe` and `edgesutra-linux-x64` via `.github/workflows/binaries.yml` (`workflow_call`), smoke with `node scripts/smoke-binary.mjs`, attach binaries, `SHA256SUMS`, and the GitHub attestation. Do not ship `esbuild` or `postject`.
- [ ] Verify all CLI artifacts with negative and tamper tests.
- [ ] Run actual hardware benchmark only on authorized test devices and state device IDs.
- [ ] Distinguish metadata-only checks from official runtime execution.
- [ ] Prove accuracy parity with real labeled/held-out datasets, not just toy examples.
- [ ] Threat model, supply-chain scan, redaction, licensing and provenance review.
- [ ] Add official ONNX Runtime adapter before advertising ONNX inference or conversion.
- [ ] Confirm server authentication and hardening before external hosting.
- [ ] Validate every claimed IDE skill discovery and actual role activation.
- [ ] Obtain release sign-off from human maintainer.

Track work in JIRA project `OSC` only. Comment the `OSC` issue after merge or release. Transition to Done only when acceptance is true. Do not use ClickUp.
