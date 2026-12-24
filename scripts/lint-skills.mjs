#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Skill linter. Exit 0 when every skill is well formed; exit 1 on any problem.
// Checks: frontmatter, name matches folder, description length and trigger, placeholders,
// CLI commands and options that do not exist, and file references that do not resolve.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {commands} from '../packages/cli/registry.mjs';
import {GLOBAL_OPTIONS} from '../packages/cli/args.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT=path.resolve(HERE,'..','skills');
const MAX=64_000;
const NAME=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FIELDS=new Set(['name','description']);
const PLACEHOLDER=/\bTODO\b|\bFIXME\b|\bTBD\b|\blorem ipsum\b|\bXXX\b|\{\{[^}]+\}\}|<your [^>]+>/i;
const TRIGGER=/\b(?:Use when|Use this|Triggers?:)\b/i;
const FILE_REF=/(?:^|[\s`(])((?:\.\/|\.\.\/|[A-Za-z0-9._-]+\/)[A-Za-z0-9._\/-]+\.(?:md|json|mjs|html|txt|yml|yaml|onnx))/g;
const LINK=/\[([^\]]*)\]\(([^)]+)\)/g;
const CALL=/(?:^|[^\w.-])(?:npx\s+edgesutra-ai|edgesutra-ai|edgesutra|node\s+packages\/cli\/index\.mjs)\s+([a-z][a-z0-9-]*)/g;
const GLOBAL=new Set(GLOBAL_OPTIONS.map(o=>o.name).concat(['version']));

export function frontmatter(text){
 const src=String(text).replace(/^\uFEFF/,'');
 if(!src.startsWith('---\n')&&!src.startsWith('---\r\n'))return {error:'missing opening ---'};
 const end=src.search(/\r?\n---\r?\n/);
 if(end<0)return {error:'missing closing ---'};
 const block=src.slice(src.indexOf('\n')+1,end).replace(/\r/g,'');
 const body=src.slice(end).replace(/^\r?\n---\r?\n/,'');
 const fields={};
 for(const line of block.split('\n')){
  if(!line.trim())continue;
  const m=/^([a-z][a-z0-9-]*):[ \t]*(.*)$/.exec(line);
  if(!m)return {error:`unsupported frontmatter line: ${line}`};
  if(!FIELDS.has(m[1]))return {error:null,unknown:m[1],fields,body};
  let value=m[2].trim();
  if(value.startsWith('"')&&value.endsWith('"')&&value.length>=2)value=value.slice(1,-1);
  fields[m[1]]=value;
 }
 return {fields,body};
}

const byName=new Map(commands.map(c=>[c.name,c]));

function inside(base,target){
 const rel=path.relative(base,target);
 return rel===''||(!rel.startsWith('..')&&!path.isAbsolute(rel));
}
function resolveRef(root,fromFile,ref,{markdown=false}={}){
 if(/^[a-z]+:/i.test(ref)||ref.startsWith('#'))return true;
 const clean=ref.split('#')[0].split('?')[0];
 if(!clean)return true;
 const skills=path.resolve(root),repo=path.resolve(HERE,'..');
 const local=path.resolve(path.dirname(fromFile),clean);
 if(markdown||clean.startsWith('.')||clean.startsWith('references/')){
  if(!inside(skills,local))return 'leaves the skills folder';
  return fs.existsSync(local)?true:'unresolved reference';
 }
 if(fs.existsSync(local)&&inside(skills,local))return true;
 const fromRepo=path.resolve(repo,clean);
 if(inside(repo,fromRepo)&&fs.existsSync(fromRepo))return true;
 return 'unresolved reference';
}

function scanFile(root,file,rel,problems){
 let text;
 try{text=fs.readFileSync(file,'utf8');}
 catch(e){problems.push(`${rel}: cannot read (${e.message})`);return;}
 if(Buffer.byteLength(text)>MAX)problems.push(`${rel}: larger than ${MAX} bytes`);
 if(PLACEHOLDER.test(text))problems.push(`${rel}: placeholder`);
  for(const match of text.matchAll(CALL)){
  const cmd=match[1],command=byName.get(cmd);
  if(!command){problems.push(`${rel}: unknown command "${cmd}"`);continue;}
  const start=match.index+match[0].length;
  const nl=text.indexOf('\n',start);
  const window=text.slice(start,nl<0?text.length:nl);
  for(const opt of window.matchAll(/--([a-z][a-z0-9-]*)/g)){
   if(GLOBAL.has(opt[1]))continue;
   if(!command.options.some(o=>o.name===opt[1]))problems.push(`${rel}: unknown option "--${opt[1]}" for "${cmd}"`);
  }
 }
 for(const [, , href] of text.matchAll(LINK)){
  const why=resolveRef(root,file,href.trim(),{markdown:true});
  if(why!==true)problems.push(`${rel}: ${why==='leaves the skills folder'?'leaves the skills folder':'unresolved reference'} (${href})`);
 }
 for(const [,ref] of text.matchAll(FILE_REF)){
  if(ref.startsWith('http'))continue;
  const why=resolveRef(root,file,ref);
  if(why!==true)problems.push(`${rel}: ${why==='leaves the skills folder'?'leaves the skills folder':'unresolved reference'} (${ref})`);
 }
}

function lintSkill(root,name,problems){
 const dir=path.join(root,name);
 const skill=path.join(dir,'SKILL.md');
 if(!fs.existsSync(skill)){problems.push(`${name}: missing SKILL.md`);return;}
 const text=fs.readFileSync(skill,'utf8');
 if(Buffer.byteLength(text)>MAX)problems.push(`${name}/SKILL.md: larger than ${MAX} bytes`);
 const fm=frontmatter(text);
 if(fm.error){problems.push(`${name}: frontmatter ${fm.error}`);return;}
 if(fm.unknown)problems.push(`${name}: unknown frontmatter field "${fm.unknown}"`);
 const {name:n,description:d}=fm.fields??{};
 if(!n)problems.push(`${name}: missing "name"`);
 else if(!NAME.test(n)||n!==name)problems.push(`${name}: name "${n}" does not match folder`);
 if(!d)problems.push(`${name}: missing "description"`);
 else{
  if(d.length>500)problems.push(`${name}: description longer than 500 characters`);
  if(!TRIGGER.test(d))problems.push(`${name}: description lacks a trigger phrase (Use when, Use this, or Triggers)`);
 }
 scanFile(root,skill,`${name}/SKILL.md`,problems);
 for(const extra of fs.readdirSync(dir)){
  if(extra==='SKILL.md'||extra==='evals.json')continue;
  const p=path.join(dir,extra);
  if(fs.statSync(p).isDirectory()){
   for(const f of fs.readdirSync(p,{recursive:true})){
    const rel=`${name}/${extra}/${String(f).replaceAll('\\','/')}`;
    const full=path.join(p,String(f));
    if(fs.statSync(full).isFile())scanFile(root,full,rel,problems);
   }
  }else scanFile(root,p,`${name}/${extra}`,problems);
 }
}

/** Returns a list of problems. Empty means the tree is clean. */
export function lintSkills(root){
 const problems=[];
 if(typeof root!=='string'||!root||root.includes('\0'))return ['skills root is not a path'];
 let st;
 try{st=fs.statSync(root);}catch{return [`skills root does not exist: ${root}`];}
 if(!st.isDirectory())return [`skills root is not a directory: ${root}`];
 const entries=fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name.startsWith('edgesutra-'));
 const skills=entries.filter(d=>d.name!=='edgesutra-shared');
 if(!skills.length)problems.push('no skills found');
 for(const d of skills)lintSkill(root,d.name,problems);
 const shared=path.join(root,'edgesutra-shared');
 if(fs.existsSync(shared)&&fs.statSync(shared).isDirectory()){
  for(const f of fs.readdirSync(shared,{recursive:true})){
   const full=path.join(shared,String(f));
   if(fs.statSync(full).isFile()&&/\.(md|json)$/.test(String(f)))scanFile(root,full,`edgesutra-shared/${String(f).replaceAll('\\','/')}`,problems);
  }
 }
 return [...new Set(problems)];
}

function args(argv){
 const i=argv.indexOf('--root');
 if(argv.includes('--root')&&(i===argv.length-1||argv[i+1].startsWith('--')))return {error:'--root needs a directory'};
 const unknown=argv.filter((a,n)=>a.startsWith('-')&&a!=='--root'&&argv[n-1]!=='--root');
 if(unknown.length)return {error:`unknown option: ${unknown[0]}`};
 return {root:i>=0?path.resolve(argv[i+1]):DEFAULT_ROOT};
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const parsed=args(process.argv.slice(2));
 if(parsed.error){console.error(parsed.error);process.exit(1);}
 const problems=lintSkills(parsed.root);
 if(problems.length){console.error(problems.join('\n'));process.exit(1);}
 const n=fs.readdirSync(parsed.root).filter(name=>name.startsWith('edgesutra-')&&name!=='edgesutra-shared'&&fs.existsSync(path.join(parsed.root,name,'SKILL.md'))).length;
 console.log(`lint-skills: ${n} skills clean`);
}
