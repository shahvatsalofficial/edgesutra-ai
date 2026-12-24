// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Each API gate gets a clean run (exit 0) and planted defects (exit 1) on a copy of the repository.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const TSC=createRequire(import.meta.url).resolve('typescript/bin/tsc');
const PARTS=['package.json','package-lock.json','tsconfig.json','tsconfig.types.json','CHANGELOG.md','packages','types','api','schemas','scripts','assets/brand/svg','tests/ts-consumer'];
const temps=[];
after(()=>{for(const d of temps)fs.rmSync(d,{recursive:true,force:true});});

function copy(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-gate-'));temps.push(dir);
 for(const p of PARTS)fs.cpSync(path.join(ROOT,p),path.join(dir,p),{recursive:true});
 // A junction needs no administrator rights on Windows.
 fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(dir,'node_modules'),'junction');
 return dir;
}
function edit(dir,file,from,to){
 const f=path.join(dir,file),before=fs.readFileSync(f,'utf8').replaceAll('\r\n','\n');
 assert.ok(before.includes(from),`planted defect did not apply to ${file}: ${from}`);
 fs.writeFileSync(f,before.replace(from,()=>to));
}
const script=(name,...args)=>spawnSync(process.execPath,[path.join(ROOT,'scripts',name),...args],{cwd:ROOT,encoding:'utf8'});
const gate=(name,dir,...args)=>script(name,'--root',dir,...args);
const tsc=(dir,project)=>spawnSync(process.execPath,[TSC,'-p',project],{cwd:dir,encoding:'utf8'});
const exits=(r,status,pattern)=>{assert.equal(r.status,status,r.stdout+r.stderr);if(pattern)assert.match(r.stdout+r.stderr,pattern);};

test('the repository passes the type, API report and dependency gates',()=>{
 exits(script('build-types.mjs','--check'),0);
 exits(script('check-api-report.mjs'),0);
 exits(script('check-dependencies.mjs'),0);
});

test('typecheck passes on a clean copy and fails on a planted type error',()=>{
 const dir=copy();
 exits(tsc(dir,'tsconfig.json'),0);
 edit(dir,'packages/api/index.mjs','export function verify(report){','export function verify(report){\n /** @type {number} */ const planted = "text";');
 exits(tsc(dir,'tsconfig.json'),2,/TS2322/);
});

test('ts-consumer fixture compiles against the generated types and fails on a wrong type',()=>{
 const dir=copy();
 exits(tsc(dir,'tests/ts-consumer'),0);
 edit(dir,'types/types.d.mts','verified: boolean;','verified: string;');
 exits(tsc(dir,'tests/ts-consumer'),2,/TS2322/);
});

test('stale types: a changed signature, a missing file and an extra file fail; rebuilding fixes them',()=>{
 const dir=copy();
 exits(gate('build-types.mjs',dir,'--check'),0);
 edit(dir,'packages/api/index.mjs','export function verify(report){','export function verify(report, strict = false) {');
 exits(gate('build-types.mjs',dir,'--check'),1,/stale/i);
 exits(gate('build-types.mjs',dir),0);
 exits(gate('build-types.mjs',dir,'--check'),0);
 const typed=path.join(dir,'types','types.d.mts');
 fs.writeFileSync(typed,fs.readFileSync(typed,'utf8').replaceAll('\n','\r\n'));
 exits(gate('build-types.mjs',dir,'--check'),0);
 fs.mkdirSync(path.join(dir,'types','nested'));
 fs.writeFileSync(path.join(dir,'types','nested','more.d.mts'),'export {};\n');
 exits(gate('build-types.mjs',dir,'--check'),1,/nested\/more\.d\.mts/);
 exits(gate('build-types.mjs',dir),0);
 fs.writeFileSync(path.join(dir,'types','extra.d.mts'),'export {};\n');
 exits(gate('build-types.mjs',dir,'--check'),1,/extra\.d\.mts/);
 exits(gate('build-types.mjs',dir),0);
 fs.rmSync(path.join(dir,'types','types.d.mts'));
 exits(gate('build-types.mjs',dir,'--check'),1,/types\.d\.mts/);
});

test('type generation fails when tsc fails or emits no API declaration',()=>{
 const broken=copy();
 edit(broken,'packages/api/index.mjs','export function check(model,device,runtime){','export function check(model,device,runtime){ const n: number = 1;');
 exits(gate('build-types.mjs',broken,'--check'),2);
 const silent=copy();
 edit(silent,'tsconfig.types.json','"emitDeclarationOnly": true','"emitDeclarationOnly": false, "noEmit": true');
 exits(gate('build-types.mjs',silent),2,/did not emit/);
 const fresh=copy();
 fs.rmSync(path.join(fresh,'types'),{recursive:true,force:true});
 exits(gate('build-types.mjs',fresh,'--check'),1,/missing types\.d\.mts/);
 exits(gate('build-types.mjs',fresh),0);
 exits(gate('build-types.mjs',fresh,'--check'),0);
});

test('types that would expose a private module are refused',()=>{
 const dir=copy();
 edit(dir,'packages/api/index.mjs','export function verify(report){',"/** @returns {typeof import('../core/util.mjs')} */\nexport function leak(){return /** @type {any} */ (undefined);}\n\n/**\n * Recomputes the SHA-256 integrity field of a report. Integrity detects edits; it is not a signature.\n * @param {unknown} report Any report object written by EdgeSutra.\n * @returns {VerifyResult} `kind` is `unknown` when the value has no string `kind`.\n */\nexport function verify(report){");
 exits(gate('build-types.mjs',dir,'--check'),2,/private module/);
});

const removeVerify=dir=>{edit(dir,'packages/api/index.mjs','export function verify(report){','function verify(report) {');exits(gate('build-types.mjs',dir),0);};
const majorEntry=dir=>edit(dir,'CHANGELOG.md','## Unreleased','## Unreleased\n\n## 1.0.0\n\n### API\n- Breaking change.');

test('api report: a clean copy passes',()=>exits(gate('check-api-report.mjs',copy()),0,/matches/));

test('api report: a removed export fails without a major entry, passes with one, and cannot be recorded without it',()=>{
 const dir=copy();removeVerify(dir);
 exits(gate('check-api-report.mjs',dir),1,/removed: export:verify/);
 exits(gate('check-api-report.mjs',dir,'--update'),1,/major/);
 edit(dir,'CHANGELOG.md','## Unreleased','## Unreleased\n\n## 0.3.0');
 exits(gate('check-api-report.mjs',dir),1,/removed: export:verify/);
 majorEntry(dir);
 exits(gate('check-api-report.mjs',dir),0,/allowed/);
 exits(gate('check-api-report.mjs',dir,'--update'),0);
 exits(gate('check-api-report.mjs',dir),0,/matches/);
});

test('api report: a removed export fails even when the types were not rebuilt',()=>{
 const dir=copy();
 edit(dir,'packages/api/index.mjs','export function verify(report){','function verify(report) {');
 exits(gate('check-api-report.mjs',dir),1,/removed: runtime:verify/);
});

test('api report: a changed signature fails without a major entry and passes with one',()=>{
 const dir=copy();
 edit(dir,'packages/api/index.mjs','export function verify(report){','export function verify(report, strict = false) {');
 exits(gate('build-types.mjs',dir),0);
 exits(gate('check-api-report.mjs',dir),1,/changed: export:verify/);
 majorEntry(dir);
 exits(gate('check-api-report.mjs',dir),0,/allowed/);
});

test('api report: removed type members, new required members, subpaths and schemas are breaking',()=>{
 const cases={
  'removed: type:VerifyResult.kind':d=>edit(d,'types/types.d.mts','    kind: string;\n};','};'),
  'added required: type:VerifyResult.extra':d=>edit(d,'types/types.d.mts','    verified: boolean;','    verified: boolean;\n    extra: string;'),
  'removed: subpath:./schemas/\\*':d=>edit(d,'package.json','"./schemas/*": "./schemas/*",',''),
  'changed: subpath:\\.':d=>edit(d,'package.json','"default": "./packages/api/index.mjs"','"default": "./packages/cli/run.mjs"'),
  'removed: schema:device\\.schema\\.json':d=>fs.rmSync(path.join(d,'schemas','device.schema.json')),
 };
 for(const [message,plant] of Object.entries(cases)){
  const dir=copy();plant(dir);
  exits(gate('check-api-report.mjs',dir),1,new RegExp(message));
 }
});

test('api report: an addition leaves the report stale until it is updated',()=>{
 const dir=copy();
 edit(dir,'types/types.d.mts','    verified: boolean;','    verified: boolean;\n    note?: string;');
 exits(gate('check-api-report.mjs',dir),1,/added: type:VerifyResult\.note/);
 exits(gate('check-api-report.mjs',dir,'--update'),0);
 exits(gate('check-api-report.mjs',dir),0,/matches/);
});

test('api report: missing or damaged report is an error, and --update creates a missing one',()=>{
 const dir=copy(),file=path.join(dir,'api','edgesutra.api.json');
 fs.writeFileSync(file,'{');
 exits(gate('check-api-report.mjs',dir),2);
 fs.writeFileSync(file,'{"surface":null}');
 exits(gate('check-api-report.mjs',dir),2,/not an API report/);
 fs.rmSync(file);
 exits(gate('check-api-report.mjs',dir),2,/--update/);
 exits(gate('check-api-report.mjs',dir,'--update'),0);
});

test('dependency gate: runtime, unlisted, ranged and unlocked dependencies fail',()=>{
 const plant=(change,pattern)=>{
  const dir=copy(),f=path.join(dir,'package.json'),pkg=JSON.parse(fs.readFileSync(f,'utf8'));
  change(pkg,dir);fs.writeFileSync(f,JSON.stringify(pkg));
  exits(gate('check-dependencies.mjs',dir),1,pattern);
 };
 exits(gate('check-dependencies.mjs',copy()),0);
 plant(p=>{p.dependencies={leftpad:'1.0.0'};},/leftpad/);
 plant(p=>{p.peerDependencies={leftpad:'1.0.0'};},/leftpad/);
 plant(p=>{p.devDependencies.eslint='9.0.0';},/eslint/);
 plant(p=>{p.devDependencies.typescript='^5.9.3';},/exact/);
 plant(p=>{p.devDependencies.typescript='5.9.2';},/lock/);
 plant((p,dir)=>fs.rmSync(path.join(dir,'package-lock.json')),/lock/);
});

test('gates refuse unknown arguments and a missing root',()=>{
 for(const name of ['build-types.mjs','check-api-report.mjs','check-dependencies.mjs']){
  exits(script(name,'--nope'),2,/Unknown/);
  exits(script(name,'--root'),2);
  exits(script(name,'--root',path.join(ROOT,'no-such-dir')),2);
 }
});
