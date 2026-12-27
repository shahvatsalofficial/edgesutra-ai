// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Smoke a built SEA binary: --version, fixture audit, verify. Exit 0 only when every step succeeds.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const die=(msg,code=1)=>{console.error(msg);process.exit(code);};
const bin=process.argv[2];
if(typeof bin!=='string'||bin.length<1||bin.length>4096)die('Usage: node scripts/smoke-binary.mjs <binary>');
const resolved=path.resolve(bin);
if(!fs.existsSync(resolved)||!fs.statSync(resolved).isFile())die(`Binary not found: ${resolved}`);

const pathWithoutNode=()=>{
 const key=process.platform==='win32'?'Path':'PATH';
 const raw=process.env[key]||process.env.PATH||'';
 return raw.split(path.delimiter).filter(dir=>{
  if(!dir)return false;
  const nodeName=process.platform==='win32'?'node.exe':'node';
  try{return !fs.existsSync(path.join(dir,nodeName));}catch{return true;}
 }).join(path.delimiter);
};

const env={...process.env,PATH:pathWithoutNode(),Path:pathWithoutNode()};
delete env.NODE_OPTIONS;
const run=args=>spawnSync(resolved,args,{cwd:ROOT,encoding:'utf8',timeout:120000,env});

const ver=run(['--version']);
if(ver.status!==0)die(`--version failed: ${ver.stderr||ver.stdout}`);
const version=ver.stdout.trim();
if(!/^\d+\.\d+\.\d+$/.test(version))die(`Unexpected version output: ${JSON.stringify(ver.stdout)}`);
const pkg=JSON.parse(fs.readFileSync(path.join(ROOT,'package.json'),'utf8'));
if(version!==pkg.version)die(`Version ${version} does not match package.json ${pkg.version}`);

const out=fs.mkdtempSync(path.join(os.tmpdir(),'es-smoke-'));
const audit=run(['audit','--out',out,'--runs','2','--iterations','2','--inputs','3']);
if(audit.status!==0)die(`audit failed: ${audit.stderr||audit.stdout}`);
const report=path.join(out,'audit-report.json');
if(!fs.existsSync(report))die('audit-report.json missing');
const verify=run(['verify','--input',report]);
if(verify.status!==0)die(`verify failed: ${verify.stderr||verify.stdout}`);
console.log(`smoke ok ${path.basename(resolved)} ${version}`);
