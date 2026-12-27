// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Packs the repository, installs that tarball into an empty project and runs the installed CLI.
// --offline and --ignore-scripts: nothing is fetched from a registry and no install hook runs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runNpm} from './lib/npm-cli.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'edge-smoke-'));
const run=(args,cwd=dir)=>runNpm(args,{cwd,stdio:['ignore','pipe','inherit']});
try{
 run(['pack','--silent','--pack-destination',dir],root);
 const tarball=fs.readdirSync(dir).find(f=>f.endsWith('.tgz'));
 if(!tarball||!/^[A-Za-z0-9._-]+\.tgz$/.test(tarball))throw new Error('Packed tarball name is not a plain file');
 fs.writeFileSync(path.join(dir,'package.json'),'{"name":"smoke","version":"1.0.0","private":true}\n');
 run(['install',`./${tarball}`,'--offline','--ignore-scripts','--no-audit','--no-fund']);
 console.log(run(['exec','--offline','--','edgesutra','--version']).trim());
 run(['exec','--offline','--','edgesutra','doctor']);
 run(['exec','--offline','--','edgesutra','audit','--out','out','--runs','2','--iterations','2','--inputs','3']);
 for(const f of ['audit-report.html','audit-report.md','audit-report.json'])if(!fs.existsSync(path.join(dir,'out',f)))throw new Error(`Missing ${f}`);
 console.log('Clean install of the packed tarball works.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
