// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Exits 1 unless every finding id the code can emit has an explain entry, and every
// error code is unique, catalogued and documented in docs/CLI.md.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const at=process.argv.indexOf('--root');
const root=path.resolve(at>=0&&process.argv[at+1]?process.argv[at+1]:path.join(path.dirname(fileURLToPath(import.meta.url)),'..'));
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const load=rel=>import(pathToFileURL(path.join(root,rel)).href);
const {ERRORS}=await load('packages/core/errors.mjs');
const {RULES}=await load('packages/core/rules.mjs');
const docs=read('docs/CLI.md');
const problems=[];

const sources=fs.readdirSync(path.join(root,'packages'),{recursive:true}).map(f=>path.join('packages',String(f))).filter(f=>f.endsWith('.mjs'));
const checkNames=[...read('packages/core/compat.mjs').matchAll(/\badd\('([a-z-]+)'/g)].map(m=>m[1].toUpperCase());
if(!checkNames.length)problems.push('No compatibility checks found in compat.mjs');

// Finding ids: quoted literals anywhere in the code, and `ES-PREFIX-${check}` templates.
const findings=new Set();
for(const rel of sources){
 const text=read(rel);
 for(const [,id,end] of text.matchAll(/['"`](ES-[A-Z0-9-]+?-?)(\$\{|['"`])/g)){
  if(/^ES-E\d/.test(id))continue;
  if(end==='${')for(const name of checkNames)findings.add(id+name);
  else findings.add(id);
 }
}
// A finding id built any other way cannot be checked, so it is rejected.
for(const [,arg] of read('packages/core/audit.mjs').matchAll(/(?<![\w.])add\(\s*([^,)]+)/g))
 if(!/^['`]ES-/.test(arg))problems.push(`Finding id is not a literal or ES- template: add(${arg}`);

for(const id of findings){
 if(!Object.hasOwn(RULES,id))problems.push(`Finding without explain entry: ${id}`);
}
for(const [id,r] of Object.entries(RULES)){
 for(const key of ['severity','title','means','why','fix','notProven'])if(!r[key])problems.push(`${id} lacks "${key}"`);
 if(!docs.includes(`\`${id}\``))problems.push(`Finding not documented in docs/CLI.md: ${id}`);
}

const seen=new Set();
for(const e of ERRORS){
 if(!/^ES-E\d{4}$/.test(e.code))problems.push(`Bad error code format: ${e.code}`);
 if(seen.has(e.code))problems.push(`Duplicate error code: ${e.code}`);
 seen.add(e.code);
 for(const key of ['title','cause','fix'])if(!e[key])problems.push(`${e.code} lacks "${key}"`);
 if(!docs.includes(`\`${e.code}\``))problems.push(`Error code not documented in docs/CLI.md: ${e.code}`);
}
for(const rel of sources)for(const [code] of read(rel).matchAll(/ES-E\d{4}/g))
 if(!seen.has(code))problems.push(`${rel} uses a code missing from the catalog: ${code}`);

if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
else console.log(`check-explain: ${findings.size} finding ids explained; ${seen.size} error codes unique and documented`);
