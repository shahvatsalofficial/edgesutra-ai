// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails when a workflow or local action references an action by anything but a full commit SHA.
import fs from 'node:fs';
import path from 'node:path';

const USES=/(?:^\s*(?:-\s+)?|[{,]\s*)["']?uses["']?\s*:\s*["']?([^\s"',}#]+)/g;
const pinned=ref=>ref.startsWith('./')||(ref.startsWith('docker://')?/@sha256:[0-9a-f]{64}$/.test(ref):/@[0-9a-f]{40}$/.test(ref));

const root=path.resolve(process.argv[2]??'.','.github');
const files=fs.readdirSync(root,{recursive:true}).map(String).filter(f=>/^(workflows|actions)[\\/].*\.ya?ml$/.test(f)).sort();
const bad=[];let total=0;
for(const file of files){
 fs.readFileSync(path.join(root,file),'utf8').split('\n').forEach((line,i)=>{
  if(line.trimStart().startsWith('#'))return;
  for(const [,ref] of line.matchAll(USES)){total++;if(!pinned(ref))bad.push(`.github/${file.replaceAll('\\','/')}:${i+1}: ${ref}`);}
 });
}
if(!total){console.error('No action references found; check the path.');process.exit(1);}
if(bad.length){console.error(`Actions not pinned to a commit SHA:\n${bad.join('\n')}`);process.exit(1);}
console.log(`${total} action references in ${files.length} files are pinned to a commit SHA.`);
