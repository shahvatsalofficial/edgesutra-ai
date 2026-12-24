#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Diffs the public API against api/edgesutra.api.json.
// A removed export, a changed signature, a removed type member, a new required
// member, a changed subpath or a removed schema is breaking. Breaking changes
// exit 1 unless CHANGELOG.md has a later major version heading. --update rewrites the report.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseGateArgs} from './lib/args.mjs';

const {root,flags}=parseGateArgs(process.argv.slice(2),['--update']);
const update=flags.has('--update');
const reportPath=path.join(root,'api','edgesutra.api.json');

/** @param {string} rel */
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8').replaceAll('\r\n','\n');

function fail(message,code=2){console.error(message);process.exit(code);}

/** @returns {Promise<Record<string,string>>} */
async function surface(){
 const pkg=JSON.parse(read('package.json'));
 /** @type {Record<string,string>} */
 const out={};
 const exportsMap=pkg.exports&&typeof pkg.exports==='object'?pkg.exports:{};
 for(const [key,value] of Object.entries(exportsMap)){
  const target=typeof value==='string'?value:value?.default??value?.import??JSON.stringify(value);
  out[`subpath:${key}`]=String(target);
 }
 const api=await import(pathToFileURL(path.join(root,'packages','api','index.mjs')).href);
 for(const name of Object.keys(api).sort())out[`runtime:${name}`]=typeof api[name];
 const typesFile=path.join(root,'types','types.d.mts');
 if(!fs.existsSync(typesFile))fail('types/types.d.mts is missing. Run: npm run build:types');
 const types=fs.readFileSync(typesFile,'utf8').replaceAll('\r\n','\n');
 for(const m of types.matchAll(/^export (?:declare )?function (\w+)\((.*)\): ([^;]+);/gm))out[`export:${m[1]}`]=`${m[2]} => ${m[3]}`;
 for(const m of types.matchAll(/^export type (\w+) = \{([\s\S]*?)^\}(?: & [^;]+)?;/gm)){
  for(const line of m[2].split('\n')){
   const member=line.match(/^\s+(?:readonly )?(\w+)(\?)?: (.+);$/);
   if(member)out[`type:${m[1]}.${member[1]}`]=`${member[2]?'optional':'required'} ${member[3]}`;
  }
 }
 for(const m of types.matchAll(/^export type (\w+) = ([^{;\n][^;]*);/gm))out[`type:${m[1]}`]=m[2].trim();
 const schemas=path.join(root,'schemas');
 if(fs.existsSync(schemas))for(const name of fs.readdirSync(schemas).filter(n=>n.endsWith('.json')).sort())out[`schema:${name}`]='present';
 return out;
}

function majorBumpAllowed(previousVersion){
 const changelog=read('CHANGELOG.md');
 const prevMajor=Number(String(previousVersion).split('.')[0]);
 for(const m of changelog.matchAll(/^## (\d+)\.\d+\.\d+/gm))if(Number(m[1])>prevMajor)return true;
 return false;
}

/** @param {Record<string,string>} before @param {Record<string,string>} after */
function diff(before,after){
 const breaking=[],added=[];
 for(const key of Object.keys(before)){
  if(!(key in after))breaking.push(`removed: ${key}`);
  else if(before[key]!==after[key])breaking.push(`changed: ${key}`);
 }
 for(const key of Object.keys(after)){
  if(!(key in before)){
   if(key.startsWith('type:')&&after[key].startsWith('required ')&&key.includes('.'))breaking.push(`added required: ${key}`);
   else added.push(`added: ${key}`);
  }
 }
 return {breaking,added};
}

const current=await surface();
const pkgVersion=JSON.parse(read('package.json')).version;

if(!fs.existsSync(reportPath)){
 if(update){
  fs.mkdirSync(path.dirname(reportPath),{recursive:true});
  fs.writeFileSync(reportPath,JSON.stringify({schemaVersion:1,packageVersion:pkgVersion,surface:current},null,2)+'\n');
  console.log(`Wrote ${reportPath}`);
  process.exit(0);
 }
 fail('api/edgesutra.api.json is missing. Run: node scripts/check-api-report.mjs --update');
}

let report;
try{report=JSON.parse(fs.readFileSync(reportPath,'utf8'));}
catch{fail('api/edgesutra.api.json is not valid JSON');}
if(!report||report.schemaVersion!==1||!report.surface||typeof report.surface!=='object'||Array.isArray(report.surface))fail('api/edgesutra.api.json is not an API report');

const {breaking,added}=diff(report.surface,current);
if(breaking.length){
 const allowed=majorBumpAllowed(report.packageVersion??'0.0.0');
 if(!allowed){
  console.error(`Breaking API changes need a major version entry in CHANGELOG.md:\n${breaking.join('\n')}`);
  process.exit(1);
 }
 console.log(`Breaking API changes allowed by a major CHANGELOG entry:\n${breaking.join('\n')}`);
}
if(added.length&&!update){
 console.error(`API report is stale:\n${added.join('\n')}\nRun: node scripts/check-api-report.mjs --update`);
 process.exit(1);
}
if(update){
 if(breaking.length&&!majorBumpAllowed(report.packageVersion??'0.0.0'))process.exit(1);
 fs.writeFileSync(reportPath,JSON.stringify({schemaVersion:1,packageVersion:pkgVersion,surface:current},null,2)+'\n');
 console.log(`Wrote ${reportPath}`);
 process.exit(0);
}
if(!breaking.length&&!added.length)console.log('API report matches the public surface');
