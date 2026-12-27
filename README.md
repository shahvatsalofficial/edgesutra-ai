<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shahvatsalofficial/edgesutra-ai/main/assets/brand/svg/logo-horizontal-dark.svg">
    <img src="https://raw.githubusercontent.com/shahvatsalofficial/edgesutra-ai/main/assets/brand/svg/logo-horizontal-light.svg" alt="EdgeSutra AI" width="180">
  </picture>
</p>

# EdgeSutra AI

**Measure on devices. Prove every trade-off.**
An evidence-first edge-AI compatibility, quantization-planning and benchmark-auditing toolkit — a keyless offline CLI plus 20 portable agent skills for Claude Code, Cursor, Codex, GitHub Copilot, Gemini CLI, OpenCode and Antigravity. Created by [Vatsal Shah](https://github.com/shahvatsalofficial).

[![CI](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/ci.yml)
[![CodeQL](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/codeql.yml/badge.svg)](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/codeql.yml) [![Quality](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/quality.yml/badge.svg)](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/quality.yml) [![Security](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/security.yml/badge.svg)](https://github.com/shahvatsalofficial/edgesutra-ai/actions/workflows/security.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/shahvatsalofficial/edgesutra-ai/badge)](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/edgesutra-ai)
[![npm](https://img.shields.io/npm/v/edgesutra-ai)](https://www.npmjs.com/package/edgesutra-ai)
[![Docs](https://img.shields.io/badge/docs-github.io-A8281C)](https://shahvatsalofficial.github.io/edgesutra-ai/)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
![Node](https://img.shields.io/badge/node-%3E%3D22-green)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)

> **Honest scope.** EdgeSutra is **not** an inference framework and does **not** run models on edge hardware today. It tells you what is *measured*, what is only *declared*, and what is *unknown* — and refuses to blur them. See [What is and is not proven](#what-is-and-is-not-proven).

## Why

Exporting or quantizing a model is easy. Proving it runs well on a *specific* device is not, and "it's INT8 so it's faster" is a common, unproven claim. EdgeSutra separates four things that are often conflated:

1. **Model metadata** — operators, opsets and SHA-256 read from ONNX bytes (no execution).
2. **Static compatibility** — declared model / runtime / device manifests agree or disagree.
3. **Host-only measurement** — a real timed run on *this* machine's CPU (never labelled as device evidence).
4. **On-device evidence** — not yet implemented; reported as `NOT_RUN`, never faked.

The output is a reviewable **audit report** (Markdown + HTML + JSON) with a default-deny verdict: `BLOCKED` or `REVIEW_REQUIRED`. `GO_CANDIDATE` is never emitted without verified on-device evidence and human sign-off.

## Install (Windows first)

Download `edgesutra-win-x64.exe` from the GitHub release, then verify the SHA-256 in PowerShell:

```powershell
Get-FileHash .\edgesutra-win-x64.exe -Algorithm SHA256
.\edgesutra-win-x64.exe --version
.\edgesutra-win-x64.exe audit --out .\edge-audit
```

Linux: download `edgesutra-linux-x64`, then `chmod +x edgesutra-linux-x64 && ./edgesutra-linux-x64 audit --out ./edge-audit`. Compare the hash with `SHA256SUMS`. The binary embeds Node.js; a separate Node install is not required. Verify the GitHub artifact attestation with `gh attestation verify`. There is no auto-update and no telemetry.

## Quick start (2 minutes, Node.js 22+, no API key, no network)

Scaffold declared manifests for *your* model, then audit them:

```bash
npx edgesutra-ai init --yes --model path/to/model.onnx --dir .
npx edgesutra-ai audit --out ./edge-audit --model model.json --device device.json --runtime runtime.json
```

Without a model, this still works as a demo on bundled fictional fixtures:

```bash
npx edgesutra-ai audit --out ./edge-audit
```

Writes `audit-report.html`, `audit-report.md`, `audit-report.json`, every supporting artifact and `SHA256SUMS.txt`. Open the HTML file in a browser. Bring your own inputs:

```bash
npx edgesutra-ai audit --out ./edge-audit --model model.json --device device.json --runtime runtime.json
npx edgesutra-ai audit --out ./edge-audit --onnx path/to/model.onnx
```

Exit codes: `0` ok · `1` blocked/incompatible · `2` invalid input or tool error (CI-friendly).

## Device gallery

Five example targets live in [`devices/`](devices/README.md): Raspberry Pi 5, Jetson Orin Nano, Pixel 10 (Android), a Windows Copilot+ NPU laptop class minimum, and ESP32-S3 TinyML. Every figure is **as declared by vendor**, with a cited spec sheet. Nothing was probed. Device execution is `NOT_RUN`. Unmeasured latency, energy and peak memory are shown as a dash.

```bash
npx edgesutra-ai devices --json
node scripts/check-devices.mjs
node scripts/audit-devices.mjs
```

The Pages gallery is generated by `npm run docs`. Contributors: [CONTRIBUTING.md](CONTRIBUTING.md).

## Use as a library

```js
import {check, verify} from 'edgesutra-ai';
```

The supported functions are `audit`, `inspect`, `check`, `plan`, `compare`, `verify` and `render`. Types ship with the package. Deep paths under `packages/` are private. See [docs/API.md](docs/API.md).

## CLI reference

```bash
edgesutra help check                      # options, examples and exit codes for one command
edgesutra explain ES-COMPAT-OPERATORS     # meaning, why it matters, fix, what is NOT proven
edgesutra check --model m.json --device d.json --runtime r.json --json
```

Global options work with every command: `--json` (exactly one JSON object on stdout, errors included), `--quiet` (exit code only), `--verbose` (diagnostics on stderr) and `--help`. `NO_COLOR` turns colour off; piped output never has it. A mistyped command or option gets a "did you mean" hint.

Errors carry a stable code, a cause and a fix:

```text
EdgeSutra error [ES-E1001]: Unknown command: audti
  Did you mean "audit"?
  Cause: The first argument is not a command this version provides.
  Fix:   Run "edgesutra help" to list commands.
  More:  edgesutra explain ES-E1001
```

### Exit codes

| Code | Meaning | Commands |
|---|---|---|
| `0` | Success, including a `REVIEW_REQUIRED` verdict | all |
| `1` | Blocked or incompatible | `audit`, `check` |
| `2` | Invalid input, failed integrity check or tool error | all |

Full list of options, error codes and finding ids: [docs/CLI.md](docs/CLI.md).

Tab completion (Windows PowerShell; bash and zsh are analogous):

```powershell
edgesutra completion powershell | Out-String | Invoke-Expression
# persist: add that line to $PROFILE
```

### Commands

| Command | What it does | Evidence tier |
|---|---|---|
| `audit` | Full report bundle: JSON + MD + HTML + checksums + verdict | mixed, labelled per artifact |
| `inspect --input m.onnx` | Bounded protobuf metadata reader (≤ 32 MiB) | metadata only |
| `check` | Static model/device/runtime contract check | `STATIC_MATCH` |
| `plan` | Non-executing conversion plan with manifest fingerprints | `NOT_RUN` |
| `benchmark` / `compare` | Toy FP32 vs simulated INT8 on this host; comparability guard | `MEASURED_HOST_ONLY` |
| `profile` | Host OS/CPU/RAM (GPU, NPU, storage explicitly *not probed*) | host only |
| `verify` / `render` | Recompute SHA-256 integrity; render MD/HTML | integrity |
| `install --ide …` | Install, list or update the 20 skills; never overwrites a file it did not install | n/a |
| `uninstall --ide …` | Remove only the skill files this tool installed | n/a |
| `serve` | Read-only, bearer-token, 127.0.0.1-only report server | n/a |
| `devices` | List the examples gallery with provenance labels | declared, not probed |
| `doctor` | List what this installation can and cannot do | n/a |
| `explain` | Explain a finding id or error code | n/a |
| `help` / `version` | Help with examples; version | n/a |
| `init` | Write manifests, `edgesutra.config.json` and an optional CI workflow | declared, not measured |
| `completion` | Print PowerShell, bash or zsh completion from the command registry | n/a |
| `card` | Share-safe 1200×630 result card (SVG and PNG) | same tier as the report |
| `badge` | Static README badge that states the evidence tier | same tier as the report |

## Share a result

```bash
npx edgesutra-ai audit --out ./edge-audit
npx edgesutra-ai card ./edge-audit
npx edgesutra-ai badge ./edge-audit --device-name "Raspberry Pi 5"
```

The card never includes a path, a user name, a host name or model bytes. A `STATIC_MATCH` badge says "static only". A `NOT_RUN` badge never says pass, ready or compatible. Try a report in the browser (no upload): [Try page](https://shahvatsalofficial.github.io/edgesutra-ai/try/). Results gallery entries go in by pull request at `/results/`. Device examples stay at `/gallery/`. Launch drafts live in [`docs/launch/`](docs/launch/); nothing in this repo posts them.

## What is and is not proven

| Claim | Status |
|---|---|
| Parses ONNX operators/opsets, rejects truncated, oversized, malformed and symlinked input | **Tested** (see [proof](docs/proof/README.md)) |
| Static compatibility, plan, benchmark, report, server, installer behave as documented | **Tested** — full suite green on the recorded run (counts in [proof](docs/proof/README.md)) |
| Reports never present host-only timing as device latency; energy/carbon/peak memory are `NOT_MEASURED` | **Tested** |
| Inference on ONNX Runtime / LiteRT / ExecuTorch / llama.cpp | **Not implemented** (roadmap P1+) |
| Any physical or virtual edge device execution | **Not implemented** → `NOT_RUN` |
| Native skill discovery in each IDE | **NOT_TESTED** — `scripts/check-ide-files.mjs` checks that files land on the documented paths only |
| SHA-256 report integrity | Detects corruption. It is **not** a signature and proves nothing about origin |

Full detail: [docs/STATUS.md](docs/STATUS.md) · [Evidence model](docs/EVIDENCE_MODEL.md) · [Audit reports](docs/AUDIT_REPORTS.md).

## Documentation

Full documentation site (executive, functional, architecture, technical, user guide, security, evidence, test report, legal, roadmap): **<https://shahvatsalofficial.github.io/edgesutra-ai/>**

What is new (Edge AI Watch, Atom feed): **<https://shahvatsalofficial.github.io/edgesutra-ai/whats-new/>** · [feed.xml](https://shahvatsalofficial.github.io/edgesutra-ai/feed.xml)

## Trust, proof and legal

- **Recorded test run, TAP log and environment:** [`docs/proof/`](docs/proof/README.md); a sample audit is committed at [`examples/reports/audit/`](examples/reports/audit/audit-report.md).
- **Zero runtime dependencies**, no telemetry, no network calls, no credentials read. Reports contain a hashed host id, not your hostname.
- **License:** Apache-2.0 (code, skills, docs). Test fixtures are synthetic and carry no third-party model weights. See [Legal & trust](docs/LEGAL_AND_TRUST.md), [NOTICE](NOTICE), [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md).
- **No endorsement or affiliation** with Microsoft/ONNX, Google/LiteRT, Meta/ExecuTorch, ggml/llama.cpp, Apple, Arm, Qualcomm or any IDE vendor; those names are trademarks of their owners and appear only to describe compatibility targets.
- **Security:** [SECURITY.md](SECURITY.md) · [threat model](docs/THREAT_MODEL.md) · private reporting via GitHub Security Advisories.

## Portable agent skills

20 role skills (Prime, Device Atlas, Silicon Scout, Runtime Bridge, Model Cartographer, Operator Sentinel, Graph Surgeon, Quantization Alchemist, Calibration Steward, Quality Witness, Latency Lab, Memory Guardian, Energy Boundary, Thermal Observer, Offline Guardian, Artifact Provenance, Deployment Gate, IDE Bridge, Security Sentinel, Release Auditor) live in [`skills/`](skills). Install into a project:

```bash
npx edgesutra-ai install --ide claude --project /path/to/project
npx edgesutra-ai install --ide claude --project /path/to/project --dry-run
npx edgesutra-ai install --ide claude --project /path/to/project --update
npx edgesutra-ai uninstall --ide claude --project /path/to/project
```

`--update` refuses to overwrite a file you edited, unless you also pass `--force`. The install record is `.edgesutra-install.json`. Cursor also gets `.cursor/rules/edgesutra.mdc`. Copilot gets `.github/copilot-instructions.md` only when that file does not already exist. Skill checks: `npm run lint:skills` and `npm run eval:skills` (offline text match, no model call).

Targets: `claude` `.claude/skills` · `cursor` `.cursor/skills` · `codex` `.agents/skills` · `gemini` `.gemini/skills` · `copilot` `.github/skills` · `opencode` `.opencode/skills` · `antigravity` `.agent/skills`. Skills are instructions for a host agent; they are not autonomous services.

## Architecture

`packages/core` pure engine · `packages/cli` commands · `packages/reporting` MD/HTML renderers · `packages/server` localhost read-only view · `skills/` canonical roles · `rules/ policies/ workflows/ schemas/` governance contracts · `docs/` architecture, evidence, security. Deep dive: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Roadmap

P1 real ONNX Runtime CPU smoke inference → P2 isolated quantization with quality deltas → P3 one read-only Android/Linux device connector → P4 LiteRT/ExecuTorch/llama.cpp adapters → P5 signed evidence and dashboard. See [ROADMAP.md](ROADMAP.md).

## Develop

```bash
git clone https://github.com/shahvatsalofficial/edgesutra-ai && cd edgesutra-ai
npm test && npm run demo && npm run audit
```

## Brand

Logos, colours and usage rules: [brand page](https://shahvatsalofficial.github.io/edgesutra-ai/brand/) · source files in [`assets/brand/`](https://github.com/shahvatsalofficial/edgesutra-ai/tree/main/assets/brand).

## Citation

See [CITATION.cff](CITATION.cff). Creator: Vatsal Shah. Package and repository names are `edgesutra-ai`; trademark clearance for "EdgeSutra" has not been performed.

**Keywords:** edge AI, on-device AI, ONNX, quantization, INT8, TinyML, model compatibility, benchmark audit, Claude Code skills, Cursor, Codex, Copilot, Gemini CLI, Agent Skills, SKILL.md, MCP.
