#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Validate the Atom feed: well-formed XML, unique stable ids, every watch.json entry present.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {parseXml,childNamed,childrenNamed,textOf} from '../packages/watch/xml.mjs';
import {atomIds} from '../packages/watch/atom-write.mjs';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};

export function checkFeed({feedXml,watch,schema}){
 const problems=[];
 let doc;
 try{doc=parseXml(feedXml,{maxBytes:1_500_000});}
 catch(e){return [`feed.xml: ${e.message}`];}
 const feed=doc.children.find(c=>c.name==='feed');
 if(!feed)return ['feed.xml: missing feed element'];
 for(const req of ['id','title','updated'])if(!textOf(childNamed(feed,req)))problems.push(`feed.xml: missing ${req}`);
 const ids=atomIds(feedXml);
 if(new Set(ids).size!==ids.length)problems.push('feed.xml: duplicate entry id');
 if(!ids.length)problems.push('feed.xml: no entries');
 const entries=childrenNamed(feed,'entry');
 for(const [i,e] of entries.entries()){
  if(!textOf(childNamed(e,'id')))problems.push(`feed.xml entry ${i}: missing id`);
  if(!textOf(childNamed(e,'title')))problems.push(`feed.xml entry ${i}: missing title`);
  if(!textOf(childNamed(e,'updated')))problems.push(`feed.xml entry ${i}: missing updated`);
  const link=childrenNamed(e,'link')[0];
  if(!link?.attrs?.href)problems.push(`feed.xml entry ${i}: missing link`);
 }
 if(watch?.entries){
  for(const e of watch.entries){
   const want=`tag:edgesutra-ai,2026:${e.id}`;
   if(!ids.includes(want))problems.push(`feed.xml: missing watch entry ${e.id}`);
  }
 }
 if(schema&&fs.existsSync(schema)){
  const xml=spawnSync('xmllint',['--noout','--schema',schema,'-'],{input:feedXml,encoding:'utf8'});
  if(xml.error&&xml.error.code==='ENOENT')console.error('SKIPPED xmllint (not installed)');
  else if(xml.status!==0)problems.push(`xmllint: ${(xml.stderr||xml.stdout||'failed').trim()}`);
 }
 return problems;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=path.resolve(arg('--root',path.join(import.meta.dirname,'..')));
 const feedPath=arg('--feed',path.join(root,'documents/html/feed.xml'));
 const watchPath=arg('--watch',path.join(root,'data/watch.json'));
 const schema=arg('--schema',path.join(root,'schemas/atom.xsd'));
 try{
  if(!fs.existsSync(feedPath)){console.error('feed.xml missing; run npm run docs');process.exit(1);}
  const problems=checkFeed({feedXml:fs.readFileSync(feedPath,'utf8'),watch:JSON.parse(fs.readFileSync(watchPath,'utf8')),schema});
  if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
  else console.log('feed check passed');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
