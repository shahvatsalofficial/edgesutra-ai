#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// File-presence check for IDE skill installs. Native activation is never claimed.
// Exit 0 when documented paths exist after a fixture install; exit 1 otherwise.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {installSkills,desiredFiles,TARGETS,VARIANTS,SKILLS} from '../packages/core/install.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const DOCS=path.resolve(HERE,'..','docs','IDE_COMPATIBILITY.md');

function docProblems(text){
 const problems=[];
 for(const [ide,target] of Object.entries(TARGETS)){
  if(!text.includes(target))problems.push(`docs omit path ${target} for ${ide}`);
  const row=text.split('\n').find(l=>l.startsWith('|')&&l.toLowerCase().includes(ide==='copilot'?'copilot':ide));
  if(!row)problems.push(`docs omit a table row for ${ide}`);
  else if(!row.includes('NOT_TESTED')&&!row.includes('untested'))problems.push(`docs claim activation for ${ide}; expected NOT_TESTED`);
 }
 for(const rel of Object.values(VARIANTS))if(!text.includes(rel))problems.push(`docs omit variant ${rel}`);
 return problems;
}

function presence(project,ide){
 const problems=[];
 for(const rel of desiredFiles(ide,SKILLS).keys()){
  const file=path.join(project,...rel.split('/'));
  if(!fs.existsSync(file)||!fs.statSync(file).isFile())problems.push(`${ide} ${rel}: missing`);
 }
 return problems;
}

export function checkIdeFiles({docs=DOCS,project,ide}={}){
 if(project||ide){
  if(typeof project!=='string'||!project||typeof ide!=='string'||!Object.hasOwn(TARGETS,ide))return ['--project and a known --ide are both required'];
  return presence(path.resolve(project),ide);
 }
 const problems=[];
 try{problems.push(...docProblems(fs.readFileSync(docs,'utf8')));}
 catch(e){return [`cannot read docs: ${e.message}`];}
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'es ide '));
 try{
  for(const name of Object.keys(TARGETS)){
   const dest=path.join(tmp,name);fs.mkdirSync(dest);
   installSkills(name,dest);
   problems.push(...presence(dest,name));
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
 return problems;
}

function args(argv){
 const get=name=>{const i=argv.indexOf(name);return i>=0?argv[i+1]:undefined;};
 const known=new Set(['--docs','--project','--ide']);
 for(let i=0;i<argv.length;i++){
  if(argv[i].startsWith('-')&&!known.has(argv[i]))return {error:`unknown option: ${argv[i]}`};
  if(known.has(argv[i])&&(i===argv.length-1||argv[i+1].startsWith('-')))return {error:`${argv[i]} needs a value`};
 }
 return {docs:get('--docs')?path.resolve(get('--docs')):DOCS,project:get('--project'),ide:get('--ide')};
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const parsed=args(process.argv.slice(2));
 if(parsed.error){console.error(parsed.error);process.exit(1);}
 const problems=checkIdeFiles(parsed);
 if(problems.length){console.error(problems.join('\n'));process.exit(1);}
 console.log('check-ide-files: documented paths present after install; native activation NOT_TESTED');
}
