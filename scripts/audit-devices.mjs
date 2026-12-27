#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Audits each gallery device against the reference model and compares the live verdict with the committed snapshot.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditDevices} from '../packages/core/devices.mjs';

const args=process.argv.slice(2);
const known=new Set(['--devices']);
for(let i=0;i<args.length;i++){
 if(!known.has(args[i])){console.error(`Unknown flag: ${args[i]}`);process.exit(2);}
 if(args[i+1]===undefined||args[i+1].startsWith('--')){console.error(`Missing value for ${args[i]}`);process.exit(2);}
 i++;
}
const at=args.indexOf('--devices');
const root=path.resolve(at>=0?args[at+1]:path.join(path.dirname(fileURLToPath(import.meta.url)),'..','devices'));
const result=await auditDevices({root});
if(!result.ok){
 console.error('device audit failed');
 for(const p of result.problems)console.error(`- ${p}`);
 process.exit(1);
}
console.log(`${result.results.length} of ${result.results.length} device verdict snapshots match`);
for(const r of result.results)console.log(`- ${r.name}: ${r.verdict} / ${r.compatibilityStatus}`);
