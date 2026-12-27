// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Shared CLI parsing for the API gate scripts. Unknown flags and a missing --root exit 2.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DEFAULT_ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..');

/**
 * @param {string[]} argv
 * @param {string[]} flags Boolean flags this script accepts, for example `--check`.
 * @returns {{root:string,flags:Set<string>}}
 */
export function parseGateArgs(argv,flags){
 const allowed=new Set(['--root',...flags]);
 const seen=new Set();
 let root=DEFAULT_ROOT;
 for(let i=0;i<argv.length;i++){
  const arg=argv[i];
  if(!allowed.has(arg)){console.error(`Unknown argument: ${arg}`);process.exit(2);}
  if(arg==='--root'){
   const value=argv[++i];
   if(!value||value.startsWith('-')){console.error('--root needs a directory');process.exit(2);}
   root=path.resolve(value);
  }else seen.add(arg);
 }
 if(!fs.existsSync(root)||!fs.statSync(root).isDirectory()){console.error(`Root is not a directory: ${root}`);process.exit(2);}
 return {root,flags:seen};
}
