# CLI

Run from the project root. No API key. No network.

```bash
npx edgesutra-ai help
npx edgesutra-ai doctor
npx edgesutra-ai profile
npx edgesutra-ai inspect --input fixtures/models/tiny.onnx
npx edgesutra-ai check --model fixtures/model-compatible.json --device fixtures/device-cpu.json --runtime fixtures/runtime-toy.json
npx edgesutra-ai plan --model fixtures/model-compatible.json --device fixtures/device-cpu.json --runtime fixtures/runtime-toy.json
npx edgesutra-ai benchmark --runs 3 --iterations 10
npx edgesutra-ai compare --baseline bench.json --candidate bench.json
npx edgesutra-ai audit --out ./edge-audit
npx edgesutra-ai verify --input audit-report.json
npx edgesutra-ai render --input audit-report.json --format html --out audit-report.html
npx edgesutra-ai explain ES-NOT-RUN-DEVICE
```

Exit codes: `0` ok, `1` blocked or incompatible, `2` invalid input or tool error.

Commands this CLI does not have, and skills must not invent: deploy, flash, convert, quantize.

Install, update and remove skills:

```bash
npx edgesutra-ai install --ide claude --project .
npx edgesutra-ai install --ide claude --project . --update --dry-run
npx edgesutra-ai uninstall --ide claude --project .
```

A `STATICALLY_COMPATIBLE` result still has `deviceExecution` `NOT_RUN`.
