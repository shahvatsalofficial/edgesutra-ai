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
