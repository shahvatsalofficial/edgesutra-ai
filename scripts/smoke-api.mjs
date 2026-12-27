// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Packs the repository, installs that tarball offline, and checks the public ESM exports.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runNpm} from './lib/npm-cli.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'edge-smoke-api-'));
const expected='audit,check,compare,inspect,plan,render,verify';
try{
 runNpm(['pack','--silent','--pack-destination',dir],{cwd:root,stdio:['ignore','pipe','inherit']});
 const tarball=fs.readdirSync(dir).find(f=>f.endsWith('.tgz'));
 if(!tarball||!/^[A-Za-z0-9._-]+\.tgz$/.test(tarball))throw new Error('Packed tarball name is not a plain file');
 fs.writeFileSync(path.join(dir,'package.json'),'{"name":"smoke-api","version":"1.0.0","private":true,"type":"module"}\n');
 runNpm(['install',`./${tarball}`,'--offline','--ignore-scripts','--no-audit','--no-fund'],{cwd:dir,stdio:['ignore','pipe','inherit']});
 const probe=spawnSync(process.execPath,['--input-type=module','-e',`const m=await import('edgesutra-ai'); const k=Object.keys(m).sort().join(','); if(k!=='${expected}') {console.error(k); process.exit(1)}`],{cwd:dir,encoding:'utf8'});
 if(probe.status!==0){console.error(probe.stderr||probe.stdout);process.exit(probe.status??1);}
 console.log('Packed tarball exports the public API.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
