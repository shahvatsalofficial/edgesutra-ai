// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Run the same fixture audit with the npm CLI and the SEA binary, then compare reports.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const die=(msg,code=1)=>{console.error(msg);process.exit(code);};
const bin=process.argv[2];
if(typeof bin!=='string'||bin.length<1||!fs.existsSync(path.resolve(bin)))die('Usage: node scripts/parity-binary.mjs <binary>');
const args=['audit','--out','OUT','--runs','2','--iterations','2','--inputs','3'];
const run=(cmd,argv,out)=>{
 const a=argv.map(x=>x==='OUT'?out:x);
 return spawnSync(cmd,cmd===process.execPath?[path.join(ROOT,'packages/cli/index.mjs'),...a]:a,{cwd:ROOT,encoding:'utf8',timeout:120000});
};
const left=fs.mkdtempSync(path.join(os.tmpdir(),'es-par-cli-'));
const right=fs.mkdtempSync(path.join(os.tmpdir(),'es-par-bin-'));
const cli=run(process.execPath,args,left);
if(cli.status!==0)die(`CLI audit failed: ${cli.stderr||cli.stdout}`);
const sea=run(path.resolve(bin),args,right);
if(sea.status!==0)die(`binary audit failed: ${sea.stderr||sea.stdout}`);
const cmp=spawnSync(process.execPath,[path.join(ROOT,'scripts/compare-audit.mjs'),path.join(left,'audit-report.json'),path.join(right,'audit-report.json')],{encoding:'utf8'});
if(cmp.status!==0)die(cmp.stderr||cmp.stdout||'parity failed');
console.log(cmp.stdout.trim());
