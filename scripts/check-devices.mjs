#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Validates every devices/<name> folder. Exit 0 when clean, 1 on any failure, 2 on bad flags.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkDevices,isDate,TODAY,writeSnapshots} from '../packages/core/devices.mjs';

const args=process.argv.slice(2);
const flag=name=>{const i=args.indexOf(name);return i>=0?args[i+1]:undefined;};
const known=new Set(['--devices','--today','--write-snapshots']);
for(let i=0;i<args.length;i++){
 if(!known.has(args[i])){console.error(`Unknown flag: ${args[i]}`);process.exit(2);}
 if(args[i]!=='--write-snapshots'){if(args[i+1]===undefined||args[i+1].startsWith('--')){console.error(`Missing value for ${args[i]}`);process.exit(2);}i++;}
}
const today=flag('--today')??TODAY;
if(!isDate(today)){console.error('today must be YYYY-MM-DD');process.exit(2);}
const root=path.resolve(flag('--devices')??path.join(path.dirname(fileURLToPath(import.meta.url)),'..','devices'));

try{
 const result=args.includes('--write-snapshots')?await writeSnapshots({root,today}):checkDevices({root,today});
 if(!result.ok){
  console.error('device check failed');
  for(const p of result.problems)console.error(`- ${p}`);
  process.exit(1);
 }
 const stale=result.stale.length?`; stale: ${result.stale.join(', ')}`:'';
 console.log(`${result.names.length} device folders valid (today ${today}${stale})`);
}catch(err){
 console.error('device check failed');
 for(const p of err.problems??[err.message])console.error(`- ${p}`);
 process.exit(1);
}
