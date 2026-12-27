# Library API

EdgeSutra AI can be imported as a library. The CLI stays the supported command-line interface; the library is the same engine, for CI tools and other programs that should not shell out.

```bash
npm install edgesutra-ai
```

```js
import {check} from 'edgesutra-ai';
```

Requires Node.js 22 or later. ESM only. Zero runtime dependencies. TypeScript types ship in the package.

## Supported exports

`import "edgesutra-ai"` exposes exactly these names. Everything else in the package is private, including `packages/core/*.mjs`, `packages/cli/*`, `packages/reporting/*` and `packages/server/*`. Those paths are not part of the contract and the `exports` map refuses them.

| Function | What it does |
|---|---|
| `audit(options?)` | Host profile, static check, conversion plan and host-only toy benchmark. Returns `{summary, artifacts}`. |
| `inspect(file)` | Reads ONNX operators, opsets and SHA-256. Does not execute the model. |
| `check(model, device, runtime)` | Static contract check. `model` may be a manifest or the result of `inspect`. |
| `plan(model, device, runtime, options?)` | Non-executing conversion plan. `options.precision` is `int8` (default) or `float16`. |
| `compare(baseline, candidate)` | Compares two toy benchmark reports. |
| `verify(report)` | Recomputes the SHA-256 integrity field. Returns `{verified, kind}`. |
| `render(report, options?)` | Markdown (`md`, default) or HTML for a report whose integrity checks out. |

Also published, and stable:

| Subpath | What it is |
|---|---|
| `edgesutra-ai/schemas/device.schema.json` | JSON Schema files under `schemas/` |
| `edgesutra-ai/schemas/compatibility.schema.json` | JSON Schema files under `schemas/` |
| `edgesutra-ai/package.json` | Package metadata |

Invalid input throws an error with `name === "EsError"` and a stable `code` such as `ES-E2004`. The codes are the same ones `edgesutra explain` documents.

The functions do not write files and do not use the network. `audit` and `inspect` read the paths you pass. A static result is not evidence that a model ran on a device.

## Semver

The names and signatures above, the published subpaths and the JSON Schema file names follow semver:

- Removing an export, changing a signature, removing a type field, adding a required type field, or removing a schema or subpath is a breaking change. It needs a major version and an `### API` note in [CHANGELOG.md](../CHANGELOG.md).
- A deprecation stays for at least one minor release, is named in the changelog, and is removed only in a major release.
- `api/edgesutra.api.json` is the recorded surface. `npm run check:api` fails when the surface drifts from that file. A breaking drift also needs a later major version heading in the changelog.

While the package version is `0.x`, a breaking change is still recorded the same way: the changelog must contain a major version heading later than the version stored in the API report before `check:api` will accept it. The first stable release will be `1.0.0`.

## TypeScript

Types are generated from the JSDoc in `packages/api/index.mjs` by `npm run build:types` and checked by `npm run check:types` and `npm run typecheck`. Consumers do not install TypeScript to use the library; the `.d.mts` file is in the package.

## Examples

Node.js, from [`examples/api/check-model.mjs`](../examples/api/check-model.mjs):

```js
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Usage: node check-model.mjs <model.json> <device.json> <runtime.json>
import fs from 'node:fs';
import {check, render} from 'edgesutra-ai';

try {
  const [model, device, runtime] = process.argv.slice(2, 5).map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
  const report = check(model, device, runtime);
  console.log(render(report));
  process.exitCode = report.status === 'INCOMPATIBLE' ? 1 : 0;
} catch (error) {
  console.error(`${error.code ?? 'ERROR'}: ${error.message}`);
  process.exitCode = 2;
}
```

TypeScript, from [`tests/ts-consumer/index.ts`](../tests/ts-consumer/index.ts). `npm run test:ts-consumer` compiles it:

```ts
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {audit, check, compare, inspect, plan, render, verify} from 'edgesutra-ai';
import type {DeviceManifest, EdgeSutraError, ModelManifest, RuntimeManifest} from 'edgesutra-ai';

const model: ModelManifest = {schemaVersion: 1, id: 'detector', format: 'onnx', operators: ['Conv', 'Relu']};
const device: DeviceManifest = {schemaVersion: 1, id: 'board', architecture: 'arm64', availableMemoryMB: 512};
const runtime: RuntimeManifest = {schemaVersion: 1, id: 'ort', formats: ['onnx'], operators: ['Conv', 'Relu'], precisions: ['float32']};

export async function gate(onnxFile: string): Promise<string> {
  const report = check(model, device, runtime);
  const status: 'INCOMPATIBLE' | 'REQUIRES_VERIFICATION' | 'STATICALLY_COMPATIBLE' = report.status;
  const ok: boolean = verify(report).verified;
  const steps: string[] = plan(model, device, runtime, {precision: 'float16'}).stages.map((s) => s.action);
  const inspection = await inspect(onnxFile);
  const fromOnnx = check(inspection, device, runtime);
  const {summary, artifacts} = await audit({onnx: onnxFile, bench: {runs: 3}});
  const bench = artifacts['benchmark-results.json'];
  const change: number | null = compare(bench, bench).performanceChangePercent;
  const html: string = render(summary, {format: 'html'});
  return [status, ok, steps.length, fromOnnx.status, change, html.length].join(' ');
}

export function errorCode(error: unknown): string {
  return (error as EdgeSutraError).code;
}
```
