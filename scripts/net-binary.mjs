// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Run a fixture audit under the test-only network guard and fail on any recorded attempt.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const die=(msg,code=1)=>{console.error(msg);process.exit(code);};
const bin=process.argv[2];
if(typeof bin!=='string'||bin.length<1||!fs.existsSync(path.resolve(bin)))die('Usage: node scripts/net-binary.mjs <binary>');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-net-'));
const log=path.join(dir,'net.log');
fs.writeFileSync(log,'');
const out=path.join(dir,'audit');
const r=spawnSync(path.resolve(bin),['audit','--out',out,'--runs','2','--iterations','2','--inputs','3'],{cwd:ROOT,encoding:'utf8',timeout:120000,env:{...process.env,EDGESUTRA_NET_LOG:log}});
if(r.status!==0)die(`audit failed: ${r.stderr||r.stdout}`);
const chk=spawnSync(process.execPath,[path.join(ROOT,'scripts/check-network.mjs'),log],{encoding:'utf8'});
if(chk.status!==0)die(chk.stderr||chk.stdout||'network check failed');
console.log(chk.stdout.trim());
