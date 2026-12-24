#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Claim linter for launch drafts. Every number must be a recorded fact, every draft must say what is
// not measured, and nothing is ever posted. Exit 1 on any problem.
// Usage: node scripts/check-launch.mjs [repo-root]
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const ROOT=path.resolve(import.meta.dirname,'..');
export const DRAFTS=['show-hn.md','reddit-ml.md','reddit-localllama.md','reddit-embedded.md','devto-article.md','linkedin.md','x.md','screencast-60s.md','slides-5.md','comparison.md'];
const BANNED=[[/\bfastest\b/i,'fastest'],[/\d\s?x\s+(faster|speed)/i,'speed multiplier'],[/\bMIT\b/,'MIT licence text'],[/\bguarantee[sd]?\b/i,'guarantee'],[/\b100%\s+(accurate|correct|safe)\b/i,'absolute accuracy claim'],[/\bcertified\b/i,'certified'],[/\bproduction[- ]ready\b/i,'production-ready']];

const at=(obj,pointer)=>pointer.split('/').filter(Boolean).reduce((v,k)=>v?.[k==='length'?'length':k],obj);

/** Facts whose recorded value still matches its source file, plus the list of allowed numbers. */
export function loadFacts(root){
 const problems=[],facts=JSON.parse(fs.readFileSync(path.join(root,'docs/launch/facts.json'),'utf8'));
 const allowed=new Set();
 for(const f of facts.facts){
  let value;
  try{
   const raw=at(JSON.parse(fs.readFileSync(path.join(root,f.source),'utf8')),f.pointer);
   value=f.count?(Array.isArray(raw)?String(raw.length):undefined):f.extract?String(raw).match(new RegExp(f.extract))?.[0]:String(raw);
  }catch{value=undefined;}
  if(value!==f.value)problems.push(`fact ${f.id}: recorded ${f.value}, source says ${value}`);
  for(const n of String(f.value).match(/\d+(?:\.\d+)?/g)??[])allowed.add(n);
 }
 // Structural numbers: limits, card size and small counts that drafts use as labels, not measurements.
 for(const n of ['0','1','2','3','4','5','10','60','80','280','3000','1200','630'])allowed.add(n);
 return {facts,allowed,problems};
}

function checkDraft(name,text,facts,allowed){
 const problems=[],repo=facts.repo;
 if(!text.includes(repo))problems.push(`${name}: missing the repository URL`);
 if(!/Not measured/i.test(text))problems.push(`${name}: needs a "Not measured" section`);
 if(!/Measured/i.test(text.replace(/Not measured/ig,'')))problems.push(`${name}: needs a "Measured" section`);
 for(const [re,why] of BANNED)if(re.test(text))problems.push(`${name}: banned claim (${why})`);
 // URLs, version strings and dates are checked elsewhere; remaining numbers must be recorded facts.
 const body=text.replaceAll(repo,'').replace(/https?:\/\/\S+/g,'').replace(/Apache-2\.0/g,'').replace(/SHA-?256/g,'').replace(/\bv?\d+\.\d+\.\d+\b/g,'').replace(/\b20\d\d-\d\d-\d\d\b/g,'');
 for(const n of body.match(/\d+(?:\.\d+)?/g)??[])if(!allowed.has(n))problems.push(`${name}: unsupported number ${n}`);
 if(name==='show-hn.md'){
  const title=text.match(/^Title: (.*)$/m)?.[1];
  if(!title)problems.push(`${name}: needs a Title: line`);
  else if(title.length>80)problems.push(`${name}: title is ${title.length} characters, limit 80`);
 }
 if(name==='x.md'){
  const posts=text.split(/^--- post ---$/m).slice(1).map(p=>p.trim()).filter(Boolean);
  if(!posts.length)problems.push(`${name}: needs at least one --- post --- section`);
  posts.forEach((p,i)=>{if(p.length>280)problems.push(`${name}: post ${i+1} is ${p.length} characters, limit 280`);});
 }
 if(name==='linkedin.md'&&text.length>3000)problems.push(`${name}: LinkedIn post is ${text.length} characters, limit 3000`);
 return problems;
}

export function checkLaunch(root){
 const {facts,allowed,problems}=loadFacts(root),dir=path.join(root,'docs/launch');
 for(const name of DRAFTS){
  const file=path.join(dir,name);
  if(!fs.existsSync(file)){problems.push(`docs/launch/${name}: missing`);continue;}
  problems.push(...checkDraft(name,fs.readFileSync(file,'utf8'),facts,allowed));
 }
 return problems;
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const problems=checkLaunch(path.resolve(process.argv[2]??ROOT));
 if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
 else console.log(`launch check passed: ${DRAFTS.length} drafts`);
}
