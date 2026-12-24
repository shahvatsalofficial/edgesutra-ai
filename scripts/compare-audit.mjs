// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Byte-compare two audit-report.json files after removing timestamps and fields that hash timings.
import fs from 'node:fs';
import path from 'node:path';

const die=(msg,code=1)=>{console.error(msg);process.exit(code);};
const [a,b]=process.argv.slice(2);
if(!a||!b)die('Usage: node scripts/compare-audit.mjs <left.json> <right.json>');
for(const f of [a,b]){
 if(typeof f!=='string'||f.length>4096||!fs.existsSync(f)||!fs.statSync(f).isFile())die(`Missing report: ${f}`);
}

const VOLATILE=new Set(['recordedAt','integrity']);
const ARTIFACT_VOLATILE=new Set(['benchmark-results.json','host-profile.json']);

function canon(file){
 let obj;
 try{obj=JSON.parse(fs.readFileSync(file,'utf8'));}
 catch(e){die(`Invalid JSON: ${file}: ${e.message}`);}
 if(!obj||typeof obj!=='object'||Array.isArray(obj))die(`Not an object: ${file}`);
 for(const k of VOLATILE)delete obj[k];
 if(obj.artifacts&&typeof obj.artifacts==='object'){
  for(const name of ARTIFACT_VOLATILE){
   if(obj.artifacts[name]&&typeof obj.artifacts[name]==='object'){
    delete obj.artifacts[name].sha256;
    delete obj.artifacts[name].integrity;
   }
  }
 }
 return JSON.stringify(obj);
}

const left=canon(path.resolve(a)),right=canon(path.resolve(b));
if(left!==right){
 console.error('audit-report.json differs after stripping timestamps and timing hashes');
 process.exit(1);
}
console.log('audit reports match');
