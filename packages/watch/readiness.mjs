// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Readiness pages are built only from real audit bundles whose model hashes are pinned.

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {MAX_READINESS_PAGES,THIN_WORDS} from './limits.mjs';

export const sha256=buf=>createHash('sha256').update(buf).digest('hex');

export function hashFile(file){
 return sha256(fs.readFileSync(file));
}

export function bundleHash(dir){
 const sums=path.join(dir,'SHA256SUMS.txt');
 if(!fs.existsSync(sums))throw new Error('SHA256SUMS.txt missing');
 return hashFile(sums);
}

export function verifyBundle(dir){
 const sums=fs.readFileSync(path.join(dir,'SHA256SUMS.txt'),'utf8').trim().split('\n');
 const problems=[];
 for(const line of sums){
  const m=line.match(/^([0-9a-f]{64})  (.+)$/);
  if(!m){problems.push(`bad checksum line: ${line}`);continue;}
  const file=path.join(dir,m[2]);
  if(!fs.existsSync(file)){problems.push(`missing ${m[2]}`);continue;}
  if(hashFile(file)!==m[1])problems.push(`hash mismatch ${m[2]}`);
 }
 return problems;
}

export function uniqueWords(html){
 const text=String(html??'').replace(/<script[\s\S]*?<\/script[^>]*>/gi,' ').replace(/<style[\s\S]*?<\/style[^>]*>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&[a-z]+;/g,' ').toLowerCase();
 return new Set(text.split(/[^a-z0-9]+/).filter(w=>w.length>1)).size;
}

export function isThin(html,min=THIN_WORDS){
 return uniqueWords(html)<min;
}

export function loadIndex(root){
 const file=path.join(root,'data/readiness/index.json');
 if(!fs.existsSync(file))return {schemaVersion:1,pages:[]};
 return JSON.parse(fs.readFileSync(file,'utf8'));
}

export function checkReadiness(root,{pagesDir}={}){
 const problems=[];
 const index=loadIndex(root);
 if(index.schemaVersion!==1||!Array.isArray(index.pages))return ['readiness index is invalid'];
 if(index.pages.length>MAX_READINESS_PAGES)problems.push(`more than ${MAX_READINESS_PAGES} readiness pages`);
 const ids=new Set();
 for(const page of index.pages){
  if(!page?.id||ids.has(page.id))problems.push(`bad or duplicate page id ${page?.id}`);
  else ids.add(page.id);
  const model=path.join(root,page.modelFile??'');
  if(!page.modelSha256||!/^[0-9a-f]{64}$/.test(page.modelSha256))problems.push(`${page.id}: missing pinned model hash`);
  else if(!fs.existsSync(model))problems.push(`${page.id}: model file missing`);
  else if(hashFile(model)!==page.modelSha256)problems.push(`${page.id}: model hash mismatch`);
  const bundle=path.join(root,page.bundleDir??'');
  if(!fs.existsSync(bundle)){problems.push(`${page.id}: audit bundle missing`);continue;}
  let bad=[];try{bad=verifyBundle(bundle);}catch(e){problems.push(`${page.id}: ${e.message}`);}
  for(const b of bad)problems.push(`${page.id}: ${b}`);
  let got;try{got=bundleHash(bundle);}catch(e){problems.push(`${page.id}: ${e.message}`);continue;}
  if(page.bundleSha256!==got)problems.push(`${page.id}: bundle hash mismatch`);
  const report=path.join(bundle,'audit-report.json');
  if(!fs.existsSync(report))problems.push(`${page.id}: audit-report.json missing`);
  else{
   const audit=JSON.parse(fs.readFileSync(report,'utf8'));
   if(audit.kind!=='audit-report')problems.push(`${page.id}: not an audit report`);
   if(page.verdict&&page.verdict!==audit.verdict)problems.push(`${page.id}: verdict does not match the audit`);
   if(page.toolVersion&&page.toolVersion!==audit.toolVersion)problems.push(`${page.id}: tool version does not match the audit`);
  }
  if(pagesDir){
   const htmlFile=path.join(pagesDir,page.id+'.html');
   if(!fs.existsSync(htmlFile))problems.push(`${page.id}: html page missing`);
   else{
    const html=fs.readFileSync(htmlFile,'utf8');
    if(!html.includes(page.bundleSha256))problems.push(`${page.id}: page does not show the bundle hash`);
    if(!html.includes(page.bundleDir.replaceAll('\\','/')))problems.push(`${page.id}: page does not link the audit bundle`);
    const thin=isThin(html);
    const noindex=/<meta name="robots" content="noindex/.test(html);
    if(thin&&!noindex)problems.push(`${page.id}: thin page is missing noindex`);
    if(!thin&&noindex&&page.forceIndex)problems.push(`${page.id}: long page was marked noindex`);
   }
  }
 }
 return problems;
}
