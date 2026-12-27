# User guide

## 1. Requirements
Windows: download `edgesutra-win-x64.exe` and verify it with `Get-FileHash`. Linux: `edgesutra-linux-x64`. The executable embeds Node.js. The npm CLI still needs Node.js 22 or newer. Nothing else: no API key, no network, no GPU.

## 2. Start in 2 minutes
Scaffold declared files for your model, then audit them:

```bash
npx edgesutra-ai init --yes --model path/to/model.onnx --dir .
npx edgesutra-ai audit --out ./edge-audit --model model.json --device device.json --runtime runtime.json
```

`init` asks six questions on a terminal (model path, device class, runtime, precision goal, memory budget, CI yes/no). Each question says why it matters. For CI, pass `--yes --model ...`. Existing files are left alone unless you pass `--force`. `--dry-run` lists every file and writes nothing.

Demo without your own model:

```bash
npx edgesutra-ai audit --out ./edge-audit
```
Recorded runtime releases and the Atom feed: [What is new](https://shahvatsalofficial.github.io/edgesutra-ai/whats-new/).
Open `edge-audit/audit-report.html`. The sample inputs are bundled synthetic fixtures; the report says so (`ES-SYNTHETIC-INPUT`).

## 2a. Tab completion
```powershell
edgesutra completion powershell | Out-String | Invoke-Expression
```
On bash or zsh, `source` the matching `edgesutra completion bash` or `zsh` script. Completions are generated from the command registry.

To call the same checks from Node.js, `import {audit, check} from "edgesutra-ai"`. The supported functions are listed in [Library API](16-api-reference.html).

## 3. Audit your own model
Create three small JSON manifests (see [Technical reference](04-technical-reference.html)), then:
```bash
npx edgesutra-ai audit --out ./edge-audit --model model.json --device device.json --runtime runtime.json
```
Or inspect a real ONNX file and audit its operators:
```bash
npx edgesutra-ai audit --out ./edge-audit --onnx ./model.onnx
```

## 4. Read the report

@@diagram:pipeline@@

| Section | How to use it |
|---|---|
| Verdict | `BLOCKED` = stop; `REVIEW_REQUIRED` = continue, but a human must collect on-device evidence |
| Findings | Fix `blocker`s first; each `review` item is a missing piece of evidence |
| Evidence tiers | Tells you which artifact is static, host-only or planned |
| Not tested | Your to-do list before release |
| Artifact hashes | Compare with `SHA256SUMS.txt` to prove the files were not altered |

## 5. Use in CI

@@diagram:ci@@

```yaml
- run: npx edgesutra-ai audit --out audit --model m.json --device d.json --runtime r.json
- uses: actions/upload-artifact@v4
  with: {name: audit, path: audit}
```
Exit code 1 fails the job when a static check fails.

## 6. Verify a report you received
```bash
npx edgesutra-ai verify --input audit-report.json     # exit 2 if altered
```

## 7. Install the agent skills
```bash
npx edgesutra-ai install --ide claude --project .
```
`--dry-run` shows the plan and writes nothing. `--update` upgrades files this tool installed and refuses a local edit unless `--force` is set. `uninstall` removes only those tracked files. Then ask your agent: "use EdgeSutra Prime to review this model's edge readiness". Skill discovery depends on your IDE; a file copy does not prove the IDE loaded the skill (NOT_TESTED).

## 8. See it on real situations

Seven worked examples with real output are in [Real-world scenarios](14-real-world-scenarios.html).

## Device gallery

`npx edgesutra-ai devices` lists five example targets. Memory figures are **as declared by vendor**. Device execution is `NOT_RUN`. See the [gallery](gallery/index.html).

## 9. Common questions
- *Why REVIEW_REQUIRED and never "OK"?* Nothing here executes on your device.
- *Can I trust the benchmark numbers?* They are real timings of a toy model on this host, useful for instrumentation, not for device decisions.
- *Does it upload anything?* No.
