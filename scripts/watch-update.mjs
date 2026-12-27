#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Update data/watch.json from recorded fixtures or, with --live, from GitHub. --live is for the scheduled workflow only.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {mergeWatch} from '../packages/watch/update.mjs';
import {loadSource} from '../packages/watch/fetch.mjs';
import {validateWatch,validateSources} from '../packages/watch/validate.mjs';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};
const has=name=>process.argv.includes(name);

export async function runUpdate({root,now,fixtureDir,live=false,fetchImpl=fetch}){
 const sources=JSON.parse(fs.readFileSync(path.join(root,'data/watch-sources.json'),'utf8'));
 const srcProblems=validateSources(sources);
 if(srcProblems.length)throw new Error(srcProblems.join('; '));
 const previous={
  watch:fs.existsSync(path.join(root,'data/watch.json'))?JSON.parse(fs.readFileSync(path.join(root,'data/watch.json'),'utf8')):null,
  packs:fs.existsSync(path.join(root,'data/capability-packs.json'))?JSON.parse(fs.readFileSync(path.join(root,'data/capability-packs.json'),'utf8')):null
 };
 const payloads={};
 for(const source of sources.sources){
  if(fixtureDir){
   const atom=path.join(fixtureDir,'feeds',`${source.id}.atom`);
   const json=path.join(fixtureDir,'feeds',`${source.id}.releases.json`);
   if(source.id==='executorch'&&fs.existsSync(path.join(fixtureDir,'feeds/executorch.atom'))&&fs.existsSync(json)){
    const atomBody=fs.readFileSync(path.join(fixtureDir,'feeds/executorch.atom'),'utf8');
    const {recordsFromSource}=await import('../packages/watch/update.mjs');
    const curated=recordsFromSource(source,atomBody,{format:'atom'});
    payloads[source.id]=curated.length?{format:'atom',body:atomBody}:{format:'json',body:fs.readFileSync(json,'utf8')};
   }else if(fs.existsSync(atom))payloads[source.id]={format:'atom',body:fs.readFileSync(atom,'utf8')};
   else throw new Error(`fixture missing for ${source.id}`);
  }else if(live){
   const loaded=await loadSource(source,{fetchImpl});
   if(loaded.format==='atom'){
    const {recordsFromSource}=await import('../packages/watch/update.mjs');
    const curated=recordsFromSource(source,loaded.body,{format:'atom'});
    if(!curated.length&&source.releasesApi){
     const {fetchCapped}=await import('../packages/watch/fetch.mjs');
     const json=await fetchCapped(source.releasesApi,{fetchImpl,hosts:['api.github.com'],accept:'application/vnd.github+json'});
     payloads[source.id]={format:'json',body:json.body};
    }else payloads[source.id]=loaded;
   }else payloads[source.id]=loaded;
  }else throw new Error('pass --fixture DIR or --live');
 }
 const result=mergeWatch({sources,payloads,now,previous});
 if(result.errors.length)throw new Error(result.errors.join('; '));
 const problems=validateWatch(result.watch,{now,sources});
 if(problems.length)throw new Error(problems.join('; '));
 return result;
}

export function writeUpdate(root,result){
 fs.mkdirSync(path.join(root,'data'),{recursive:true});
 fs.writeFileSync(path.join(root,'data/watch.json'),JSON.stringify(result.watch,null,2)+'\n');
 fs.writeFileSync(path.join(root,'data/capability-packs.json'),JSON.stringify(result.packs,null,2)+'\n');
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=path.resolve(arg('--root',path.join(import.meta.dirname,'..')));
 const now=arg('--now',process.env.EDGE_WATCH_NOW??new Date().toISOString().slice(0,10));
 try{
  const result=await runUpdate({root,now,fixtureDir:arg('--fixture'),live:has('--live')});
  if(!has('--dry-run'))writeUpdate(root,result);
  console.log(JSON.stringify({changed:result.changed,entries:result.watch.entries.length,errors:result.errors}));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
