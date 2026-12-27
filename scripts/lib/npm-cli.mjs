// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Run npm through node + npm-cli.js so Windows does not need a shell.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

export function npmCliPath(){
 const candidates=[
  process.env.npm_execpath,
  path.join(path.dirname(process.execPath),'node_modules','npm','bin','npm-cli.js'),
  path.join(path.dirname(process.execPath),'..','lib','node_modules','npm','bin','npm-cli.js'),
 ].filter(Boolean);
 for(const candidate of candidates){
  try{if(fs.statSync(candidate).isFile())return candidate;}catch{/* try next */}
 }
 throw new Error('npm-cli.js not found next to this Node binary');
}

export function runNpm(args,opts={}){
 if(!Array.isArray(args)||args.some(a=>typeof a!=='string'))throw new Error('npm args must be strings');
 return execFileSync(process.execPath,[npmCliPath(),...args],{encoding:'utf8',...opts});
}
