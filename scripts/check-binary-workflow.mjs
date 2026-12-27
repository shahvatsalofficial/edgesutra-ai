// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline structural check of .github/workflows/binaries.yml. Not a substitute for actionlint/zizmor.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const die=(msg,code=1)=>{console.error(msg);process.exit(code);};
const args=process.argv.slice(2);
let root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const at=args.indexOf('--root');
if(at>=0){
 const v=args[at+1];
 if(typeof v!=='string'||v.length<1||v.length>4096)die('Invalid --root');
 root=path.resolve(v);
}
const file=path.join(root,'.github/workflows/binaries.yml');
if(!fs.existsSync(file))die('binaries.yml missing');
const text=fs.readFileSync(file,'utf8');
const fail=[];
if(!/^name:\s*Binaries\s*$/m.test(text))fail.push('name must be Binaries');
if(!/workflow_call:/.test(text))fail.push('workflow_call missing');
if(!/windows-latest/.test(text))fail.push('windows-latest missing');
if(!/ubuntu-latest/.test(text))fail.push('ubuntu-latest missing');
if(/macos-latest/.test(text))fail.push('macos-latest is not allowed');
if(!/scripts\/smoke-binary\.mjs/.test(text))fail.push('smoke-binary.mjs missing');
if(!/permissions:/.test(text))fail.push('permissions missing');
if(/permissions:\s*write-all/.test(text))fail.push('write-all is not allowed');
const uses=[...text.matchAll(/uses:\s*([^\s#]+)/g)].map(m=>m[1]);
if(!uses.length)fail.push('no actions used');
for(const u of uses){
 if(u.startsWith('./'))continue;
 if(!/@[0-9a-f]{40}$/.test(u))fail.push(`action not pinned by commit SHA: ${u}`);
}
if(!/attest-build-provenance@[0-9a-f]{40}/.test(text))fail.push('attest-build-provenance pin missing');
if(!/if:\s*\$\{\{\s*inputs\.attest\s*\}\}/.test(text))fail.push('attest job must run when inputs.attest is true');
if(/github\.event_name == 'workflow_call'/.test(text))fail.push('attest job must not key off workflow_call; called workflows keep the caller event name');
if(!/SHA256SUMS/.test(text))fail.push('SHA256SUMS step missing');
if(fail.length){for(const f of fail)console.error(f);process.exit(1);}
console.log('binaries.yml structural check ok');
