// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Project-scoped skill installer: install, list, update and uninstall.
// Rules: never overwrite a file this tool did not install, never follow a link, only touch paths recorded in the
// install record, and treat that record as untrusted input.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {assert,readJson,readRegular,sha256} from './util.mjs';
import {VERSION} from './version.mjs';
import {bundledBytes,bundledJson,isSea} from './bundled.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url));
export const SKILLS=path.resolve(HERE,'../../skills');
export const TARGETS=Object.freeze({claude:'.claude/skills',cursor:'.cursor/skills',codex:'.agents/skills',gemini:'.gemini/skills',copilot:'.github/skills',opencode:'.opencode/skills',antigravity:'.agent/skills'});
export const VARIANTS=Object.freeze({cursor:'.cursor/rules/edgesutra.mdc',copilot:'.github/copilot-instructions.md'});
export const MANIFEST='.edgesutra-install.json';
export const SHARED='edgesutra-shared';
const LEGACY=path.join(HERE,'legacy-skills.json');
const MAX_FILE=1_000_000,MAX_MANIFEST=500_000,MAX_PATH=4096;
const SEGMENT=/^[A-Za-z0-9._-]*[A-Za-z0-9_-]$/;

// Line endings are normalised so a git CRLF checkout does not look like a user edit.
export const hashText=data=>sha256(Buffer.from(String(data).replace(/\r\n/g,'\n'),'utf8'));
const join=(root,rel)=>path.join(root,...rel.split('/'));
const lstat=file=>{try{return fs.lstatSync(file);}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e;}};

// ---------- source ----------
function seaAssetKeys(){
 const sea=createRequire(import.meta.url)('node:sea');
 if(typeof sea.getAssetKeys==='function')return sea.getAssetKeys();
 const list=JSON.parse(sea.getAsset('sea-index.json','utf8'));
 assert(Array.isArray(list)&&list.every(k=>typeof k==='string'),'SEA asset index is invalid','ES-E9999');
 return list;
}
function sourceFilesFromSea(){
 const skills=[],files=new Map(),dirs=new Set();
 for(const key of seaAssetKeys().filter(k=>k.startsWith('skills/')).sort()){
  const rel=key.slice('skills/'.length);
  const parts=rel.split('/');
  const top=parts[0];
  if(!top.startsWith('edgesutra-')||!SEGMENT.test(top))continue;
  assert(parts.every(p=>SEGMENT.test(p)),`Unsafe source entry: ${rel}`,'ES-E9999');
  dirs.add(top);
  if(parts.at(-1)==='evals.json')continue;
  const data=bundledBytes(key);
  assert(data.length<=MAX_FILE,`Unsafe source file: ${rel}`,'ES-E9999');
  files.set(rel,data);
 }
 for(const name of [...dirs].sort()){
  if(name!==SHARED&&files.has(`${name}/SKILL.md`))skills.push(name);
 }
 assert(skills.length>0,'Source skills missing','ES-E9999');
 return {skills,files};
}
function sourceFiles(source){
 if(source===SKILLS&&isSea())return sourceFilesFromSea();
 const skills=[],files=new Map();
 const walk=rel=>{
  for(const d of fs.readdirSync(join(source,rel),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
   const child=`${rel}/${d.name}`;
   assert(SEGMENT.test(d.name)&&(d.isFile()||d.isDirectory()),`Unsafe source entry: ${child}`,'ES-E9999');
   if(d.isDirectory())walk(child);
   else if(d.name!=='evals.json')files.set(child,readRegular(join(source,child),MAX_FILE,`Unsafe source file: ${child}`));
  }
 };
 for(const d of fs.readdirSync(source,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
  if(!d.isDirectory()||!d.name.startsWith('edgesutra-')||!SEGMENT.test(d.name))continue;
  if(d.name!==SHARED){
   if(!fs.existsSync(path.join(source,d.name,'SKILL.md')))continue;
   skills.push(d.name);
  }
  walk(d.name);
 }
 assert(skills.length>0,'Source skills missing','ES-E9999');
 return {skills,files};
}

export function description(text){
 const value=/^description:[ \t]*(.*)$/m.exec(String(text))?.[1].trim()??'';
 return value.replace(/^"(.*)"$/,'$1');
}

// Cursor rule and Copilot instructions: a short index that links to the installed skills.
function variantText(ide,skills,files){
 const rel=VARIANTS[ide],base=path.posix.relative(path.posix.dirname(rel),TARGETS[ide]);
 const body=[
  '# EdgeSutra AI',
  '',
  'Evidence-first edge AI review. Measured, declared and unknown stay separate.',
  '',
  '- Never report a static manifest match or a host benchmark as proof that a model runs on a device.',
  '- Ask before downloads, hardware access, installs, network connections or deployment.',
  `- Status words and limits: [evidence statuses](${base}/${SHARED}/references/evidence-statuses.md), [safety boundaries](${base}/${SHARED}/references/safety-boundaries.md).`,
  '',
  'Read the matching skill before answering:',
  '',
  ...skills.map(name=>`- [${name}](${base}/${name}/SKILL.md): ${description(files.get(`${name}/SKILL.md`))}`),
  '',
 ].join('\n');
 const head=ide==='cursor'?'---\ndescription: EdgeSutra AI edge compatibility and evidence review. Use when a task involves running a model on an edge device.\nalwaysApply: false\n---\n':'';
 return Buffer.from(head+body,'utf8');
}

/** Map of project-relative path to content for one IDE. */
export function desiredFiles(ide,source=SKILLS){
 assert(Object.hasOwn(TARGETS,ide),`Unsupported IDE: ${ide}`,'ES-E3003');
 const {skills,files}=sourceFiles(source);
 const out=new Map([...files].map(([rel,data])=>[`${TARGETS[ide]}/${rel}`,data]));
 if(Object.hasOwn(VARIANTS,ide))out.set(VARIANTS[ide],variantText(ide,skills,files));
 return out;
}

// ---------- destination ----------
function projectRoot(project){
 assert(typeof project==='string'&&project.length>0&&project.length<=MAX_PATH&&!project.includes('\0'),'Project must be a non-empty directory path','ES-E3004');
 const root=fs.realpathSync(project);
 assert(fs.statSync(root).isDirectory(),'Project must be an existing directory','ES-E3004');
 return root;
}

// Checks every existing part of root/rel. Returns the lstat of the final path, or null when it does not exist.
function probe(root,rel,kind='file'){
 const parts=rel.split('/');let current=root,st=null;
 for(let i=0;i<parts.length;i++){
  current=path.join(current,parts[i]);st=lstat(current);
  if(!st)return null;
  assert(!st.isSymbolicLink(),`Refuse symlinked destination: ${parts.slice(0,i+1).join('/')}`,'ES-E3004');
  if(i<parts.length-1||kind==='dir')assert(st.isDirectory(),`Destination must be a directory: ${parts.slice(0,i+1).join('/')}`,'ES-E3004');
 }
 if(kind==='file')assert(st.isFile(),`Destination must be a regular file: ${rel}`,'ES-E3004');
 return st;
}
const currentHash=(root,rel)=>probe(root,rel)?hashText(readRegular(join(root,rel),MAX_FILE,`Oversized or unsafe destination file: ${rel}`)):null;

// ---------- install record ----------
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const ancestors=rel=>rel.split('/').slice(0,-1).map((_,i,a)=>a.slice(0,i+1).join('/'));
const safeRel=rel=>typeof rel==='string'&&rel.length<=300&&rel.split('/').every(s=>SEGMENT.test(s));
const ownFile=(ide,rel)=>safeRel(rel)&&(rel===VARIANTS[ide]||rel.startsWith(`${TARGETS[ide]}/edgesutra-`));
const ownDir=(ide,rel)=>safeRel(rel)&&(rel.startsWith(`${TARGETS[ide]}/edgesutra-`)||[`${TARGETS[ide]}/x`,VARIANTS[ide]].some(f=>f&&ancestors(f).includes(rel)));

function readRecord(root){
 const empty={schemaVersion:1,tool:'edgesutra-ai',installs:{}};
 if(!probe(root,MANIFEST))return empty;
 const record=readJson(join(root,MANIFEST),MAX_MANIFEST);
 const valid=isObject(record)&&record.schemaVersion===1&&record.tool==='edgesutra-ai'&&isObject(record.installs)
  &&Object.entries(record.installs).every(([ide,e])=>Object.hasOwn(TARGETS,ide)&&isObject(e)&&typeof e.version==='string'
   &&isObject(e.files)&&Object.entries(e.files).every(([rel,hash])=>ownFile(ide,rel)&&/^[0-9a-f]{64}$/.test(hash))
   &&Array.isArray(e.dirs)&&e.dirs.every(d=>ownDir(ide,d)));
 assert(valid,`Invalid install record: ${MANIFEST}`,'ES-E3009');
 return record;
}

function writeRecord(root,record){
 const file=join(root,MANIFEST);
 if(!Object.keys(record.installs).length){fs.rmSync(file,{force:true});return;}
 const tmp=`${file}.${process.pid}.tmp`;
 fs.writeFileSync(tmp,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
 fs.renameSync(tmp,file);
}

// ---------- apply ----------
// plan: {write:[[rel,data,exists]], remove:[rel], files:{rel:hash} to record, dirs:[rel]}.
function apply(root,ide,record,plan,dryRun){
 if(dryRun)return;
 const entry=record.installs[ide]??{version:VERSION,files:{},dirs:[]};
 record.installs[ide]=entry;
 const made=new Set(entry.dirs);
 try{
  for(const [rel,data,exists] of plan.write){
   for(const dir of ancestors(rel))if(!probe(root,dir,'dir')){fs.mkdirSync(join(root,dir));made.add(dir);}
   probe(root,rel);
   // Replace by removing first: writing in place would also change any hard-linked copy.
   if(exists)fs.rmSync(join(root,rel));
   fs.writeFileSync(join(root,rel),data,{flag:'wx'});
   entry.files[rel]=hashText(data);
  }
  for(const rel of plan.remove){probe(root,rel);fs.rmSync(join(root,rel),{force:true});}
  for(const dir of [...made].sort((a,b)=>b.length-a.length)){
   if(!probe(root,dir,'dir')){made.delete(dir);continue;}
   if(!fs.readdirSync(join(root,dir)).length){fs.rmdirSync(join(root,dir));made.delete(dir);}
  }
  entry.files=plan.files;entry.version=plan.version??VERSION;
  if(!Object.keys(entry.files).length)delete record.installs[ide];
 }finally{
  // After a failure the record still lists what was written, so it can be updated or removed.
  entry.dirs=[...made].sort();
  writeRecord(root,record);
 }
}

const result=(ide,root,dryRun,extra)=>({ide,path:path.join(root,...TARGETS[ide].split('/')),projectScoped:true,dryRun,written:[],updated:[],removed:[],kept:[],skipped:[],...extra,nativeActivation:'NOT_TESTED'});
const countSkills=files=>[...files.keys()].filter(f=>/\/edgesutra-[^/]+\/SKILL\.md$/.test(f)).length;

export function installSkills(ide,project,{dryRun=false,source=SKILLS}={}){
 const desired=desiredFiles(ide,source),root=projectRoot(project),record=readRecord(root);
 const plan={write:[],remove:[],files:{...record.installs[ide]?.files}},skipped=[];
 probe(root,TARGETS[ide],'dir');
 for(const [rel,data] of desired){
  if(rel===VARIANTS[ide]){
   // Users often keep their own instructions file; leave it alone.
   if(probe(root,rel)){skipped.push(rel);continue;}
  }else{
   const skill=rel.slice(TARGETS[ide].length+1).split('/')[0];
   assert(!probe(root,`${TARGETS[ide]}/${skill}`,'dir'),`Existing skill would be overwritten: ${skill} (use --update to upgrade)`,'ES-E3004');
  }
  plan.write.push([rel,data,false]);plan.files[rel]=hashText(data);
 }
 apply(root,ide,record,plan,dryRun);
 return result(ide,root,dryRun,{count:countSkills(desired),written:plan.write.map(w=>w[0]),skipped});
}

export function updateSkills(ide,project,{dryRun=false,force=false,source=SKILLS,legacy}={}){
 const desired=desiredFiles(ide,source),root=projectRoot(project),record=readRecord(root);
 const tracked={...record.installs[ide]?.files};
 const plan={write:[],remove:[],files:{}},written=[],updated=[],removed=[],kept=[],skipped=[],edited=[];
 // Releases up to 0.2.2 kept no record. Adopt their files only when the content is exactly what was shipped.
 const known=legacy??(isSea()?bundledJson('packages/core/legacy-skills.json'):readJson(LEGACY));
 if(!record.installs[ide])for(const [name,hash] of Object.entries(known)){
  const rel=`${TARGETS[ide]}/${name}`;
  if(desired.has(rel)&&currentHash(root,rel)===hash)tracked[rel]=hash;
 }
 assert(Object.keys(tracked).length>0,`Nothing to update: no ${ide} install recorded in this project`,'ES-E3008');
 for(const [rel,data] of desired){
  const now=currentHash(root,rel),next=hashText(data),was=tracked[rel];
  if(was===undefined&&now!==null){skipped.push(rel);continue;}
  plan.files[rel]=next;
  if(now===next)continue;
  if(now!==null&&now!==was)edited.push(rel);
  plan.write.push([rel,data,now!==null]);(now===null?written:updated).push(rel);
 }
 for(const [rel,was] of Object.entries(tracked)){
  if(desired.has(rel))continue;
  const now=currentHash(root,rel);
  if(now===null)continue;
  if(now===was){plan.remove.push(rel);removed.push(rel);}else kept.push(rel);
 }
 assert(force||!edited.length,`Locally edited files would be overwritten (${edited.length}): ${edited.join(', ')}`,'ES-E3007');
 apply(root,ide,record,plan,dryRun);
 return result(ide,root,dryRun,{count:countSkills(desired),written,updated,removed,kept,skipped});
}

export function uninstallSkills(ide,project,{dryRun=false,force=false}={}){
 assert(Object.hasOwn(TARGETS,ide),`Unsupported IDE: ${ide}`,'ES-E3003');
 const root=projectRoot(project),record=readRecord(root),entry=record.installs[ide];
 assert(entry,`Nothing to uninstall: no ${ide} install recorded in this project`,'ES-E3008');
 const plan={write:[],remove:[],files:{},version:entry.version},kept=[];
 for(const [rel,was] of Object.entries(entry.files)){
  const now=currentHash(root,rel);
  if(now===null)continue;
  if(force||now===was)plan.remove.push(rel);
  else{kept.push(rel);plan.files[rel]=was;}
 }
 apply(root,ide,record,plan,dryRun);
 return result(ide,root,dryRun,{removed:plan.remove,kept});
}

export function listSkills({project,ide,source=SKILLS}={}){
 if(ide!==undefined)assert(Object.hasOwn(TARGETS,ide),`Unsupported IDE: ${ide}`,'ES-E3003');
 const {skills,files}=sourceFiles(source);
 const out={version:VERSION,skills:skills.map(name=>({name,description:description(files.get(`${name}/SKILL.md`))})),installs:[]};
 if(project===undefined)return out;
 const root=projectRoot(project);
 for(const [name,entry] of Object.entries(readRecord(root).installs)){
  if(ide!==undefined&&name!==ide)continue;
  const state={ide:name,version:entry.version,files:Object.keys(entry.files).length,modified:[],missing:[]};
  for(const [rel,was] of Object.entries(entry.files)){
   const now=currentHash(root,rel);
   if(now===null)state.missing.push(rel);else if(now!==was)state.modified.push(rel);
  }
  out.installs.push(state);
 }
 return out;
}
