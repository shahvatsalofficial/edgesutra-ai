#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// /whats-new/ must list every watch.json entry id.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};

export function checkWhatsNew({html,watch}){
 const problems=[];
 if(!html)return ['whats-new page missing'];
 for(const e of watch.entries??[]){
  if(!html.includes(`data-watch-id="${e.id}"`))problems.push(`whats-new: missing entry ${e.id}`);
  if(!html.includes(e.version))problems.push(`whats-new: missing version ${e.version}`);
 }
 if(!/class="watch-list"/.test(html))problems.push('whats-new: missing phone list');
 if(!/class="tw watch-table"/.test(html))problems.push('whats-new: missing desktop table');
 if(!/watch-chip/.test(html))problems.push('whats-new: missing filter chips');
 return problems;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=path.resolve(arg('--root',path.join(import.meta.dirname,'..')));
 const page=arg('--page',path.join(root,'documents/html/whats-new/index.html'));
 const watchPath=arg('--watch',path.join(root,'data/watch.json'));
 try{
  const html=fs.existsSync(page)?fs.readFileSync(page,'utf8'):'';
  const problems=checkWhatsNew({html,watch:JSON.parse(fs.readFileSync(watchPath,'utf8'))});
  if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
  else console.log('whats-new check passed');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
