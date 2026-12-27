// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Single-executable support: bundled data reads, asset path checks, smoke/parity/network scripts.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {assertAssetKey,bundledJson,bundledText,isSea,listBundled,usingSeaAssets} from '../packages/core/bundled.mjs';
import {installNetGuard,maybeInstallNetGuard} from '../packages/core/netguard.mjs';
import {readBundledFixture} from '../packages/core/audit.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'es-sea-'));
const run=(script,args=[],env={})=>spawnSync(process.execPath,[path.join(ROOT,script),...args],{cwd:ROOT,encoding:'utf8',timeout:120000,env:{...process.env,...env}});

test('not running as SEA under the normal Node CLI',()=>{
 assert.equal(isSea(),false);
 assert.equal(usingSeaAssets(),false);
});

test('bundled fixture JSON matches the on-disk fixture',()=>{
 const disk=JSON.parse(fs.readFileSync(path.join(ROOT,'fixtures/device-cpu.json'),'utf8'));
 assert.deepEqual(bundledJson('fixtures/device-cpu.json'),disk);
 assert.deepEqual(readBundledFixture('device-cpu.json'),disk);
});

test('bundled brand SVG matches disk',()=>{
 const disk=fs.readFileSync(path.join(ROOT,'assets/brand/svg/favicon.svg'),'utf8').trim();
 assert.equal(bundledText('assets/brand/svg/favicon.svg').trim(),disk);
});

test('listBundled finds every skill directory that has SKILL.md',()=>{
 const names=listBundled('skills').filter(n=>bundledText(`skills/${n}/SKILL.md`,{optional:true}));
 assert.ok(names.length>=20);
 assert.ok(names.includes('edgesutra-prime'));
});

test('asset keys reject traversal, absolute paths and empty names',()=>{
 for(const bad of ['','../package.json','fixtures/../../etc/passwd','/etc/passwd','C:/Windows','fixtures\\device-cpu.json','fixtures//x'])
  assert.throws(()=>assertAssetKey(bad),/asset/i,bad);
 assert.equal(assertAssetKey('fixtures/device-cpu.json'),'fixtures/device-cpu.json');
});

test('missing bundled file throws',()=>{
 assert.throws(()=>bundledText('fixtures/does-not-exist.json'),/missing|not found|ENOENT/i);
});

test('SEA asset reader uses injected getAsset and never the filesystem',()=>{
 const store=new Map([['package.json',Buffer.from('{"version":"9.9.9"}')],['fixtures/a.json',Buffer.from('{"ok":true}')],['sea-index.json',Buffer.from('["package.json","fixtures/a.json","sea-index.json"]')]]);
 const sea={
  isSea:()=>true,
  getAssetKeys:()=>[...store.keys()],
  getAsset:(k,enc)=>{if(!store.has(k))throw new Error('No asset');const b=store.get(k);return enc?b.toString(enc):b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);},
 };
 assert.equal(bundledText('package.json',{sea}).includes('9.9.9'),true);
 assert.deepEqual(bundledJson('fixtures/a.json',{sea}),{ok:true});
 assert.throws(()=>bundledText('package.json.bak',{sea}),/missing|not found|No asset/i);
 assert.deepEqual(listBundled('fixtures',{sea}),['a.json']);
 assert.equal(bundledText('fixtures/missing.json',{sea,optional:true}),null);
});

test('SEA index fallback, invalid index, isSea throw, and bad JSON are rejected',()=>{
 const store=new Map([['sea-index.json',Buffer.from('["skills/a/SKILL.md","skills"]')],['skills/a/SKILL.md',Buffer.from('# a')],['bad.json',Buffer.from('{')]]);
 const sea={
  isSea:()=>true,
  getAsset:(k,enc)=>{if(!store.has(k))throw new Error('No asset');const b=store.get(k);return enc?b.toString(enc):b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);},
 };
 assert.deepEqual(listBundled('skills',{sea}),['a']);
 store.set('sea-index.json',Buffer.from('{"no":true}'));
 assert.throws(()=>listBundled('skills',{sea}),/index is invalid/);
 assert.equal(isSea({isSea:()=>{throw new Error('boom');}}),false);
 assert.throws(()=>bundledJson('bad.json',{sea}),/Invalid JSON/);
 assert.throws(()=>listBundled('no-such-dir'),/missing|ENOENT/i);
 assert.equal(bundledText('fixtures/nope.json',{optional:true}),null);
});

test('net guard records outbound attempts and can be uninstalled',async()=>{
 const log=path.join(tmp(),'net.log');
 const stop=installNetGuard(log);
 try{
  const net=await import('node:net');
  const dns=await import('node:dns');
  const http=await import('node:http');
  const https=await import('node:https');
  const tls=await import('node:tls');
  const dgram=await import('node:dgram');
  await new Promise(resolve=>{const s=net.connect({host:'127.0.0.1',port:1});s.on('error',resolve);s.on('connect',()=>{s.destroy();resolve();});});
  await new Promise(resolve=>{const s=net.createConnection({host:'127.0.0.1',port:1});s.on('error',resolve);});
  dns.lookup('localhost',()=>{});
  dns.resolve('localhost',()=>{});
  http.request('http://127.0.0.1:1').on('error',()=>{}).end();
  https.request('https://127.0.0.1:1').on('error',()=>{}).end();
  tls.connect({host:'127.0.0.1',port:1}).on('error',()=>{});
  const sock=dgram.createSocket('udp4');sock.close();
  fetch('http://127.0.0.1:1').catch(()=>{});
  http.request({hostname:'127.0.0.1',port:1}).on('error',()=>{}).end();
  http.request(1).on('error',()=>{}).end();
 }finally{stop();}
 const lines=fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean);
 assert.ok(lines.length>=1);
 assert.match(lines.join('\n'),/connect|127\.0\.0\.1/);
});

test('net guard rejects a bad log path and maybeInstall is a no-op without env',()=>{
 assert.throws(()=>installNetGuard(''),/EDGESUTRA_NET_LOG/);
 maybeInstallNetGuard({});
 const log=path.join(tmp(),'maybe.log');
 maybeInstallNetGuard({EDGESUTRA_NET_LOG:log});
});

test('sea-entry runs --version without top-level await',()=>{
 const r=spawnSync(process.execPath,[path.join(ROOT,'packages/cli/sea-entry.mjs'),'--version'],{encoding:'utf8',timeout:30000});
 assert.equal(r.status,0,r.stderr);
 assert.match(r.stdout.trim(),/^\d+\.\d+\.\d+$/);
 const bad=spawnSync(process.execPath,[path.join(ROOT,'packages/cli/sea-entry.mjs'),'not-a-command'],{encoding:'utf8',timeout:30000});
 assert.equal(bad.status,2);
});

test('smoke-binary: missing path is planted-bad (exit 1)',()=>{
 const r=run('scripts/smoke-binary.mjs',[]);
 assert.equal(r.status,1,r.stderr+r.stdout);
 const r2=run('scripts/smoke-binary.mjs',[path.join(tmp(),'no-such-binary')]);
 assert.equal(r2.status,1,r2.stderr+r2.stdout);
});

test('compare-audit: planted mismatch exits 1; identical files exit 0',()=>{
 const d=tmp();
 const a=path.join(d,'a.json'),b=path.join(d,'b.json');
 const body={kind:'audit-report',recordedAt:'2026-01-01T00:00:00.000Z',integrity:'a'.repeat(64),verdict:'REVIEW_REQUIRED',artifacts:{'benchmark-results.json':{sha256:'b'.repeat(64)}}};
 fs.writeFileSync(a,JSON.stringify(body));
 fs.writeFileSync(b,JSON.stringify({...body,recordedAt:'2026-01-02T00:00:00.000Z',integrity:'c'.repeat(64)}));
 assert.equal(run('scripts/compare-audit.mjs',[a,b]).status,0);
 fs.writeFileSync(b,JSON.stringify({...body,verdict:'BLOCKED'}));
 assert.equal(run('scripts/compare-audit.mjs',[a,b]).status,1);
 assert.equal(run('scripts/compare-audit.mjs',[a]).status,1);
});

test('check-network: planted outbound attempt exits 1; empty log exits 0',()=>{
 const d=tmp(),clean=path.join(d,'clean.log'),bad=path.join(d,'bad.log');
 fs.writeFileSync(clean,'');
 fs.writeFileSync(bad,'connect 127.0.0.1:9\n');
 assert.equal(run('scripts/check-network.mjs',[clean]).status,0);
 assert.equal(run('scripts/check-network.mjs',[bad]).status,1);
 assert.equal(run('scripts/check-network.mjs',[]).status,1);
});

test('write-sha256sums: planted missing file exits 1; directory of files exits 0',()=>{
 const d=tmp();
 assert.equal(run('scripts/write-sha256sums.mjs',[d]).status,1);
 fs.writeFileSync(path.join(d,'edgesutra-win-x64.exe'),'abc');
 const r=run('scripts/write-sha256sums.mjs',[d]);
 assert.equal(r.status,0,r.stderr);
 const sums=fs.readFileSync(path.join(d,'SHA256SUMS'),'utf8');
 assert.match(sums,/^[0-9a-f]{64}  edgesutra-win-x64\.exe\n$/);
});

test('check-binary-workflow: clean workflow exits 0; planted unpinned action exits 1',()=>{
 assert.equal(run('scripts/check-binary-workflow.mjs').status,0);
 const d=tmp();
 fs.mkdirSync(path.join(d,'.github/workflows'),{recursive:true});
 fs.writeFileSync(path.join(d,'.github/workflows/binaries.yml'),'name: Binaries\non: push\njobs:\n  x:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n');
 assert.equal(run('scripts/check-binary-workflow.mjs',['--root',d]).status,1);
 assert.equal(run('scripts/check-release-workflow.mjs').status,0);
 fs.writeFileSync(path.join(d,'.github/workflows/release.yml'),'name: Release\non:\n  push:\n    tags: [\'v*.*.*\']\njobs:\n  publish:\n    steps:\n      - run: |\n          published="$(npm view "edgesutra-ai@${version}" dist.integrity)"\n          npm publish "$tarball"\n');
 assert.equal(run('scripts/check-release-workflow.mjs',['--root',d]).status,1);
});

test('zero runtime dependencies remain; build-only tools are pinned exactly',()=>{
 const pkg=JSON.parse(fs.readFileSync(path.join(ROOT,'package.json'),'utf8'));
 assert.equal(pkg.dependencies,undefined);
 assert.deepEqual(Object.keys(pkg.devDependencies||{}).sort(),['@types/node','esbuild','postject','typescript']);
 for(const v of Object.values(pkg.devDependencies))assert.match(v,/^\d+\.\d+\.\d+/);
 assert.ok(fs.existsSync(path.join(ROOT,'package-lock.json')));
});
