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
