// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline structural check of .github/workflows/release.yml. Not a substitute for actionlint/zizmor.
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
const file=path.join(root,'.github/workflows/release.yml');
if(!fs.existsSync(file))die('release.yml missing');
const text=fs.readFileSync(file,'utf8');
const fail=[];
if(!/^name:\s*Release\s*$/m.test(text))fail.push('name must be Release');
if(!/tags:\s*\['v\*\.\*\.\*'\]/.test(text))fail.push('tag trigger missing');
if(!/npm publish/.test(text))fail.push('npm publish missing');
if(!/dist\.integrity \|\| true/.test(text))fail.push('npm view must tolerate a missing version');
if(/published="\$\(npm view "edgesutra-ai@\$\{version\}" dist\.integrity\)"/.test(text))fail.push('unguarded npm view fails the first publish of a new version');
if(!/needs: \[build, binaries\]/.test(text))fail.push('GitHub Release must not wait on npm publish');
if(/needs: \[publish, binaries\]/.test(text))fail.push('GitHub Release still waits on npm publish');
if(fail.length){for(const f of fail)console.error(f);process.exit(1);}
console.log('release.yml structural check ok');
