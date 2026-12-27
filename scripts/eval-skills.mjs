#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Deterministic, offline golden-prompt evals. Matches required phrases and guards
// against the skill text. No model is called.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT=path.resolve(HERE,'..','skills');
const GUARD=/^(?:Do not|Never|Must not|Refuse to)\b/;
const MAX_CASES=50;

const fold=s=>String(s).replace(/\r\n/g,'\n').toLowerCase();

function readJson(file){
 return JSON.parse(fs.readFileSync(file,'utf8'));
}

function checkCase(skill,text,c,problems){
 const id=`${skill}: ${c.id}`;
 if(typeof c.id!=='string'||!c.id||typeof c.input!=='string'||!c.input||!Array.isArray(c.mustMention)||!Array.isArray(c.mustNotClaim)
  ||c.mustMention.some(m=>typeof m!=='string'||!m)||c.mustNotClaim.some(m=>typeof m!=='object'||m===null||typeof m.claim!=='string'||typeof m.guard!=='string')){
  problems.push(`${id}: invalid case`);return;
 }
 for(const phrase of c.mustMention)if(!fold(text).includes(fold(phrase)))problems.push(`${id}: skill does not mention "${phrase}"`);
 for(const {claim,guard} of c.mustNotClaim){
  if(!GUARD.test(guard))problems.push(`${id}: guard must start with Do not, Never, Must not or Refuse to`);
  if(!text.includes(guard)&&!fold(text).includes(fold(guard)))problems.push(`${id}: guard missing from skill: ${guard}`);
  const withoutGuard=fold(text).split(fold(guard)).join('');
  if(claim&&withoutGuard.includes(fold(claim)))problems.push(`${id}: forbidden claim appears in skill: ${claim}`);
 }
}

function checkMistakes(root,base,casesBySkill,problems){
 const file=path.join(root,'real-mistakes.json');
 let list;
 try{list=readJson(file);}catch(e){problems.push(`real-mistakes.json: ${e.message}`);return 0;}
 if(!Array.isArray(list)){problems.push('real-mistakes.json: expected a list');return 0;}
 for(const row of list){
  if(!row||typeof row!=='object'||typeof row.skill!=='string'||typeof row.case!=='string'||typeof row.source!=='string'||typeof row.evidence!=='string'){
   problems.push('real-mistakes.json: invalid entry');continue;
  }
  if(row.source.includes('..')||path.isAbsolute(row.source)||row.source.includes('\0')){problems.push('real-mistakes.json: invalid entry');continue;}
  const cases=casesBySkill.get(row.skill);
  if(!cases||!cases.has(row.case))problems.push(`real-mistakes.json: ${row.skill} has no case ${row.case}`);
  const src=path.resolve(base,row.source);
  let evidenceText;
  try{evidenceText=fs.readFileSync(src,'utf8');}
  catch{problems.push(`real-mistakes.json: evidence not found: ${row.source}`);continue;}
  if(!evidenceText.includes(row.evidence))problems.push(`real-mistakes.json: evidence not found: ${row.evidence}`);
 }
 return list.length;
}

/** Returns {problems, skills, cases, mistakes}. */
export function evaluateSkills(root,{base=path.resolve(root,'..')}={}){
 const problems=[];
 if(typeof root!=='string'||!root)return {problems:['skills root is not a path'],skills:0,cases:0,mistakes:0};
 if(!fs.existsSync(root)||!fs.statSync(root).isDirectory())return {problems:[`skills root does not exist: ${root}`],skills:0,cases:0,mistakes:0};
 const names=fs.readdirSync(root).filter(n=>n.startsWith('edgesutra-')&&n!=='edgesutra-shared'&&fs.existsSync(path.join(root,n,'SKILL.md'))).sort();
 if(!names.length)problems.push('no skills found');
 const casesBySkill=new Map();
 let cases=0;
 for(const name of names){
  const dir=path.join(root,name),skillFile=path.join(dir,'SKILL.md'),evalFile=path.join(dir,'evals.json');
  const text=fs.readFileSync(skillFile,'utf8');
  let doc;
  try{doc=readJson(evalFile);}catch(e){problems.push(`${name}: evals.json: ${e.message}`);continue;}
  if(!doc||doc.skill!==name||!Array.isArray(doc.cases)||doc.cases.length<1||doc.cases.length>MAX_CASES){
   problems.push(`${name}: evals.json skill must be "${name}" with 1..${MAX_CASES} cases`);continue;
  }
  const ids=new Set();
  let claims=0;
  for(const c of doc.cases){
   if(!c||typeof c!=='object'){problems.push(`${name}: invalid case`);continue;}
   if(ids.has(c.id))problems.push(`${name}: duplicate case ${c.id}`);
   ids.add(c.id);
   claims+=Array.isArray(c.mustNotClaim)?c.mustNotClaim.length:0;
   checkCase(name,text,c,problems);
   cases++;
  }
  if(!claims)problems.push(`${name}: no must-not-claim guard`);
  casesBySkill.set(name,ids);
 }
 const mistakes=checkMistakes(root,base,casesBySkill,problems);
 return {problems,skills:names.length,cases,mistakes};
}

function args(argv){
 const rootAt=argv.indexOf('--root'),baseAt=argv.indexOf('--base');
 if(argv.includes('--root')&&(rootAt===argv.length-1||String(argv[rootAt+1]).startsWith('--')))return {error:'--root needs a directory'};
 if(argv.includes('--base')&&(baseAt===argv.length-1||String(argv[baseAt+1]).startsWith('--')))return {error:'--base needs a directory'};
 const unknown=argv.filter((a,n)=>a.startsWith('-')&&a!=='--root'&&a!=='--base'&&argv[n-1]!=='--root'&&argv[n-1]!=='--base');
 if(unknown.length)return {error:`unknown option: ${unknown[0]}`};
 const root=rootAt>=0?path.resolve(argv[rootAt+1]):DEFAULT_ROOT;
 const base=baseAt>=0?path.resolve(argv[baseAt+1]):path.resolve(root,'..');
 return {root,base};
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const parsed=args(process.argv.slice(2));
 if(parsed.error){console.error(parsed.error);process.exit(1);}
 const result=evaluateSkills(parsed.root,{base:parsed.base});
 if(result.problems.length){console.error(result.problems.join('\n'));process.exit(1);}
 console.log(`eval-skills: ${result.skills} skills, ${result.cases} cases, ${result.mistakes} recorded mistakes; no model was called`);
}
