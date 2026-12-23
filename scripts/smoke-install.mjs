// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Packs the repository, installs that tarball into an empty project and runs the installed CLI.
// --offline and --ignore-scripts: nothing is fetched from a registry and no install hook runs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'edge-smoke-'));
const run=(command,cwd=dir)=>execSync(command,{cwd,encoding:'utf8',stdio:['ignore','pipe','inherit']});
try{
 run(`npm pack --silent --pack-destination "${dir}"`,root);
 const tarball=fs.readdirSync(dir).find(f=>f.endsWith('.tgz'));
 fs.writeFileSync(path.join(dir,'package.json'),'{"name":"smoke","version":"1.0.0","private":true}\n');
 run(`npm install "./${tarball}" --offline --ignore-scripts --no-audit --no-fund`);
 console.log(run('npm exec --offline -- edgesutra --version').trim());
 run('npm exec --offline -- edgesutra doctor');
 run('npm exec --offline -- edgesutra audit --out out --runs 2 --iterations 2 --inputs 3');
 for(const f of ['audit-report.html','audit-report.md','audit-report.json'])if(!fs.existsSync(path.join(dir,'out',f)))throw new Error(`Missing ${f}`);
 console.log('Clean install of the packed tarball works.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
