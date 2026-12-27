#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Exit 0 when data/watch.json and data/watch-sources.json pass the Edge AI Watch rules.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateWatch,validateSources,validatePacks} from '../packages/watch/validate.mjs';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};

export function checkWatch(root,{now,watchFile,sourcesFile,packsFile}={}){
 const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
 const sources=read(sourcesFile??path.join(root,'data/watch-sources.json'));
 const watch=read(watchFile??path.join(root,'data/watch.json'));
 const problems=[...validateSources(sources),...validateWatch(watch,{now,sources})];
 const packsPath=packsFile??path.join(root,'data/capability-packs.json');
 if(fs.existsSync(packsPath))problems.push(...validatePacks(read(packsPath),{watch}));
 return problems;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=path.resolve(arg('--root',path.join(import.meta.dirname,'..')));
 const now=arg('--now',process.env.EDGE_WATCH_NOW??new Date().toISOString().slice(0,10));
 // generatedAt is a UTC calendar date; a local evening ahead of UTC is still "today" for this check.
 const local=new Date();const localDay=`${local.getFullYear()}-${String(local.getMonth()+1).padStart(2,'0')}-${String(local.getDate()).padStart(2,'0')}`;
 const horizon=now<localDay?localDay:now;
 try{
  const problems=checkWatch(root,{now:horizon,watchFile:arg('--watch'),sourcesFile:arg('--sources'),packsFile:arg('--packs')});
  if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
  else console.log('watch check passed');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
