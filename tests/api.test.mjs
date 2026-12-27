// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// The public library API, tested the way a consumer gets it: from "npm pack" output.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execSync,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as api from '../packages/api/index.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const TSC=createRequire(import.meta.url).resolve('typescript/bin/tsc');
const EXPORTS=['audit','check','compare','inspect','plan','render','verify'];
const fx=name=>path.join(ROOT,'fixtures',name);
const json=name=>JSON.parse(fs.readFileSync(fx(name),'utf8'));
const model=json('model-compatible.json'),device=json('device-cpu.json'),runtime=json('runtime-toy.json');
const FAST={runs:2,iterations:1,inputs:2};
const code=expected=>err=>err.name==='EsError'&&err.code===expected;

let work,app;
before(()=>{
 work=fs.mkdtempSync(path.join(os.tmpdir(),'es-api-'));
 app=path.join(work,'app');fs.mkdirSync(app);
 const [{filename}]=JSON.parse(execSync(`npm pack --json --ignore-scripts --pack-destination "${work}"`,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe']}));
 fs.writeFileSync(path.join(app,'package.json'),JSON.stringify({name:'consumer',version:'1.0.0',private:true,type:'module'}));
 execSync(`npm install --offline --ignore-scripts --no-audit --no-fund "${path.join(work,filename)}"`,{cwd:app,stdio:'pipe'});
});
after(()=>fs.rmSync(work,{recursive:true,force:true}));

const inApp=source=>spawnSync(process.execPath,['--input-type=module','-e',source],{cwd:app,encoding:'utf8'});
const documented=()=>[...fs.readFileSync(path.join(ROOT,'docs/API.md'),'utf8').matchAll(/^\| `(\w+)\(/gm)].map(m=>m[1]).sort();

test('the documented export names are the seven supported functions',()=>assert.deepEqual(documented(),EXPORTS));

test('import("edgesutra-ai") from the tarball exposes exactly the documented names',()=>{
 const r=inApp('console.log(JSON.stringify(Object.keys(await import("edgesutra-ai")).sort()))');
 assert.equal(r.status,0,r.stderr);
 assert.deepEqual(JSON.parse(r.stdout),documented());
});

test('the installed package runs a check and ships schemas and package.json subpaths',()=>{
 const r=inApp(`import {createRequire} from 'node:module';
import fs from 'node:fs';
import {check,verify} from 'edgesutra-ai';
const require=createRequire(process.cwd()+'/x.js');
const fx=n=>require(process.cwd()+'/node_modules/edgesutra-ai/fixtures/'+n);
const report=check(fx('model-compatible.json'),fx('device-cpu.json'),fx('runtime-toy.json'));
JSON.parse(fs.readFileSync(require.resolve('edgesutra-ai/schemas/device.schema.json'),'utf8'));
console.log(JSON.stringify([report.status,verify(report).verified,require('edgesutra-ai/package.json').name]));`);
 assert.equal(r.status,0,r.stderr);
 assert.deepEqual(JSON.parse(r.stdout),['STATICALLY_COMPATIBLE',true,'edgesutra-ai']);
});

test('private modules are not importable from the tarball',()=>{
 for(const spec of ['edgesutra-ai/packages/core/util.mjs','edgesutra-ai/packages/api/index.mjs','edgesutra-ai/packages/cli/index.mjs']){
  const r=inApp(`await import(${JSON.stringify(spec)})`);
  assert.equal(r.status,1,spec);assert.match(r.stderr,/ERR_PACKAGE_PATH_NOT_EXPORTED/);
 }
});

test('the bin still runs from the installed tarball',()=>{
 const bin=path.join(app,'node_modules','edgesutra-ai','packages','cli','index.mjs');
 const r=spawnSync(process.execPath,[bin,'version'],{cwd:app,encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
 const shim=execSync('npx --offline --no-install edgesutra version',{cwd:app,encoding:'utf8'});
 assert.equal(shim,r.stdout);
});

// Compiles a TypeScript file inside the installed consumer, with no @types packages available to it.
function compile(source){
 fs.writeFileSync(path.join(app,'index.ts'),source);
 fs.writeFileSync(path.join(app,'tsconfig.json'),JSON.stringify({compilerOptions:{module:'nodenext',target:'es2023',strict:true,noEmit:true,types:[],skipLibCheck:false},files:['index.ts']}));
 return spawnSync(process.execPath,[TSC,'-p','tsconfig.json'],{cwd:app,encoding:'utf8'});
}

test('a TypeScript consumer of the tarball type-checks',()=>{
 const r=compile(fs.readFileSync(path.join(ROOT,'tests/ts-consumer/index.ts'),'utf8'));
 assert.equal(r.status,0,r.stdout);
});

test('planted bad: a wrongly typed consumer of the tarball fails to type-check',()=>{
 const r=compile(`import {check} from 'edgesutra-ai';\nconst s: number = check({schemaVersion:1,id:'a',format:'b',operators:[]},{schemaVersion:1,id:'a',architecture:'x',availableMemoryMB:1},{schemaVersion:1,id:'r',formats:[],operators:[],precisions:[]}).status;\ncheck(1);\n`);
 assert.notEqual(r.status,0);
 assert.match(r.stdout,/TS2322/);assert.match(r.stdout,/TS2554/);
});

test('check, plan, verify and render agree with the CLI engine',()=>{
 const report=api.check(model,device,runtime);
 assert.equal(report.kind,'compatibility-report');
 assert.deepEqual(api.verify(report),{verified:true,kind:'compatibility-report'});
 assert.deepEqual(api.verify({...report,status:'INCOMPATIBLE'}),{verified:false,kind:'compatibility-report'});
 assert.deepEqual(api.verify(null),{verified:false,kind:'unknown'});
 assert.equal(api.plan(model,device,runtime).requestedPrecision,'int8');
 assert.equal(api.plan(model,device,runtime,{precision:'float16'}).requestedPrecision,'float16');
 assert.match(api.render(report),/^# EdgeSutra AI/);
 assert.match(api.render(report,{format:'html'}),/^<!doctype html>/);
});

test('audit, compare and inspect work on real inputs',async()=>{
 const {summary,artifacts}=await api.audit({bench:FAST});
 assert.equal(summary.verdict,'REVIEW_REQUIRED');
 const bench=artifacts['benchmark-results.json'];
 assert.equal(api.compare(bench,bench).status,'COMPARABLE_WITH_CAVEATS');
 const info=await api.inspect(fx('models/tiny.onnx'));
 assert.equal(info.format,'onnx');
 const withModel=await api.audit({onnx:fx('models/tiny.onnx'),device:fx('device-cpu.json'),runtime:fx('runtime-onnx-cpu.json'),bench:FAST});
 assert.equal(withModel.artifacts['model-inspection.json'].sha256,info.sha256);
 const fromFiles=await api.audit({model:fx('model-unsupported.json'),bench:FAST});
 assert.equal(fromFiles.summary.verdict,'BLOCKED');
});

test('invalid input is refused with stable error codes',async()=>{
 assert.throws(()=>api.check(null,device,runtime),code('ES-E2004'));
 assert.throws(()=>api.check(model,null,runtime),code('ES-E2004'));
 assert.throws(()=>api.plan(model,device,runtime,{precision:'int4'}),code('ES-E3002'));
 assert.throws(()=>api.plan(model,device,runtime,{precison:'int8'}),code('ES-E1002'));
 assert.throws(()=>api.plan(model,device,runtime,null),code('ES-E1006'));
 assert.throws(()=>api.compare({},{}),code('ES-E2007'));
 assert.throws(()=>api.render(null),code('ES-E2006'));
 assert.throws(()=>api.render({kind:'audit-report'}),code('ES-E2006'));
 assert.throws(()=>api.render(api.check(model,device,runtime),{format:'pdf'}),code('ES-E1006'));
 const {sealed}=await import('../packages/core/util.mjs');
 assert.throws(()=>api.render(sealed({kind:'audit-report'})),code('ES-E2009'));
 // A number would be read as an open file descriptor, so it must never reach fs.
 await assert.rejects(api.inspect(0),code('ES-E1006'));
 await assert.rejects(api.inspect(''),code('ES-E1006'));
 await assert.rejects(api.inspect('x'.repeat(5000)),code('ES-E1006'));
 await assert.rejects(api.inspect(path.join(ROOT,'no-such.onnx')),code('ES-E2001'));
 await assert.rejects(api.inspect(fx('model-compatible.json')),code('ES-E2005'));
 await assert.rejects(api.audit(null),code('ES-E1006'));
 await assert.rejects(api.audit({models:'x'}),code('ES-E1002'));
 await assert.rejects(api.audit({model:1}),code('ES-E1006'));
 await assert.rejects(api.audit({bench:null}),code('ES-E1006'));
 await assert.rejects(api.audit({bench:{run:2}}),code('ES-E1002'));
 await assert.rejects(api.audit({bench:{runs:1}}),code('ES-E3001'));
 await assert.rejects(api.audit({model:path.join(ROOT,'no-such.json')}),code('ES-E2001'));
});

test('the documented examples are the files that are tested',()=>{
 const doc=fs.readFileSync(path.join(ROOT,'docs/API.md'),'utf8').replaceAll('\r\n','\n');
 const script=fs.readFileSync(path.join(ROOT,'examples/api/check-model.mjs'),'utf8').replaceAll('\r\n','\n');
 const ts=fs.readFileSync(path.join(ROOT,'tests/ts-consumer/index.ts'),'utf8').replaceAll('\r\n','\n');
 assert.ok(doc.includes('```js\n'+script+'```'),'Node example in docs/API.md differs from examples/api/check-model.mjs');
 assert.ok(doc.includes('```ts\n'+ts+'```'),'TypeScript snippet in docs/API.md differs from tests/ts-consumer/index.ts');
});

test('the Node example runs against the installed tarball',()=>{
 const file=path.join(app,'check-model.mjs');
 fs.copyFileSync(path.join(ROOT,'examples/api/check-model.mjs'),file);
 assert.ok(fs.readFileSync(file,'utf8').trimEnd().split('\n').length<=20);
 const r=spawnSync(process.execPath,[file,...['model-compatible.json','device-cpu.json','runtime-toy.json'].map(fx)],{cwd:app,encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/STATICALLY_COMPATIBLE/);
 assert.equal(import.meta.url,pathToFileURL(fileURLToPath(import.meta.url)).href);
});
