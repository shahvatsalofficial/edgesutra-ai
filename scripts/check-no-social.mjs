#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// No workflow, script or package may post to a social network or article site. Exit 1 if one tries.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const ROOT=path.resolve(import.meta.dirname,'..');
const DIRS=['.github','scripts','packages','actions','documents/site'];
const PATTERN=/api\.twitter\.com|api\.x\.com|upload\.twitter\.com|send-tweet|tweet-action|api\.linkedin\.com|graph\.facebook\.com|api\.reddit\.com|oauth\.reddit\.com|\bpraw\b|dev\.to\/api|hashnode\.com\/api|api\.bsky\.app|mastodon.*\/api\/v1\/statuses/i;

export function checkNoSocial(root){
 const problems=[];
 for(const dir of DIRS){
  const abs=path.join(root,dir);
  if(!fs.existsSync(abs))continue;
  for(const f of fs.readdirSync(abs,{recursive:true})){
   const rel=path.join(dir,String(f));
   if(!/\.(mjs|js|cjs|py|ps1|sh|cmd|ya?ml|json)$/.test(rel)||!fs.statSync(path.join(root,rel)).isFile())continue;
   if(path.resolve(root,rel)===path.resolve(ROOT,'scripts/check-no-social.mjs'))continue;
   fs.readFileSync(path.join(root,rel),'utf8').split('\n').forEach((line,i)=>{if(PATTERN.test(line))problems.push(`${rel.split(path.sep).join('/')}:${i+1}: looks like a social network post`);});
  }
 }
 return problems;
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const problems=checkNoSocial(path.resolve(process.argv[2]??ROOT));
 if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}else console.log('no-social check passed');
}
