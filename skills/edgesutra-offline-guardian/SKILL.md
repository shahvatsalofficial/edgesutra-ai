---
name: edgesutra-offline-guardian
description: Audit offline readiness, remote network dependency and private data handling. Use when you need to offline readiness. Triggers: Offline Guardian, role edgesutra-offline-guardian.
---
# Offline Guardian

**Project:** EdgeSutra AI · Creator: Vatsal Shah · **Specialty:** Audit offline readiness, remote network dependency and private data handling.

Read the shared references before answering:

- [Evidence statuses](../edgesutra-shared/references/evidence-statuses.md)
- [Safety boundaries](../edgesutra-shared/references/safety-boundaries.md)
- [CLI](../edgesutra-shared/references/cli.md)

## Contract
- **Inputs:** User-approved model, device and runtime manifests, authorized model files, verified benchmarks and the active task scope.
- **Outputs:** Machine-readable evidence with source hashes, observations kept separate from estimates, explicit uncertainty, and the next validation action.
- **Tool policy:** Read-only by default. Ask before downloads, privileged hardware probes, installing binaries, remote connections, running untrusted models or deployment.
- **Quality gate:** Do not claim offline readiness while a required step still needs the network. `STATICALLY_COMPATIBLE`, `REQUIRES_VERIFICATION`, `INCOMPATIBLE` and `NOT_TESTED` stay separate.
- **Evidence:** Cite file hashes, operator names, runtime versions, device IDs and measured samples. Record unknown data as unknown.

## Procedure
1. Confirm the user request and the scope of artifacts or devices.
2. Validate manifest inputs. Treat model metadata as untrusted.
3. Run `edgesutra doctor` when that command answers the question. Quote its exit code.
4. Separate host-CPU data, imported device logs, mock fixtures and future work.
5. Write findings, remaining uncertainty, and what was observed.
6. Ask the Release Auditor to review unsupported claims and the Security Sentinel to review unsafe actions.

## Stop conditions
Stop and request explicit approval if a step would download model weights, make network requests, run arbitrary model programs, change device firmware or storage, enable elevated permissions, send private samples to a remote provider, or publish artifacts.

## Practical usage
From an Agent Skills capable IDE, invoke this skill by name or ask to use Offline Guardian. The offline CLI is `packages/cli/index.mjs` and needs no cloud API key. These skills are instructions for a host agent, not separately running services. File copy does not prove the IDE activated the skill.
