// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Device gallery: load, validate, snapshot and fleet-matrix. No network, no clock unless the caller omits today.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {EsError} from './errors.mjs';
import {readJson,writeJson,isNonEmpty,isNonNeg,assert} from './util.mjs';
import {validateManifest,checkCompatibility} from './compat.mjs';
import {runAudit} from './audit.mjs';

export const ROOT=fileURLToPath(new URL('../../devices',import.meta.url));
export const MINUS='\u2014';
export const REQUIRED=['esp32-s3-tinyml','jetson-orin-nano','pixel-android','raspberry-pi-5','windows-copilot-plus-npu'];
const MAX_JSON=64_000,MAX_README=32_000;
const FILES=new Set(['device.json','README.md','verdict-snapshot.json']);
const REF_FILES=new Set(['model.json','runtime.json','README.md']);
const TOP=new Set(['schemaVersion','id','os','architecture','availableMemoryMB','installedRuntimes','capabilitySource','gallery']);
const NAME=/^[a-z][a-z0-9-]{0,62}$/;
const HTTPS=/^https:\/\/[A-Za-z0-9][A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*$/;

export function isDate(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const t=Date.parse(`${v}T00:00:00Z`);
 return Number.isFinite(t)&&new Date(t).toISOString().startsWith(v);
}
const pad=n=>String(n).padStart(2,'0');
const leap=y=>y%4===0&&(y%100!==0||y%400===0);
const dim=(y,m)=>[31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
const now=new Date();
export const TODAY=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;

export function monthsBefore(iso,months){
 assert(isDate(iso),'today must be YYYY-MM-DD','ES-E2010');
 assert(Number.isInteger(months)&&months>=0,'months must be a non-negative integer','ES-E2010');
 let y=Number(iso.slice(0,4)),m=Number(iso.slice(5,7)),d=Number(iso.slice(8,10));
 m-=months;while(m<=0){m+=12;y-=1;}
 return `${y}-${pad(m)}-${pad(Math.min(d,dim(y,m)))}`;
}

const join=(root,...p)=>path.join(root,...p);
const exists=f=>{try{return fs.lstatSync(f);}catch{return null;}};

export function deviceFolders(root=ROOT){
 const st=exists(root);if(!st||!st.isDirectory())return [];
 return fs.readdirSync(root).filter(n=>{
  if(n==='reference'||n.startsWith('.'))return false;
  const s=fs.lstatSync(join(root,n));
  return s.isDirectory()||s.isSymbolicLink();
 }).sort();
}

export function readDevice(name,root=ROOT){
 assert(NAME.test(name),`Invalid device folder name: ${name}`,'ES-E2010');
 const file=join(root,name,'device.json');
 let body;
 try{body=readJson(file,MAX_JSON);}
 catch(err){throw err instanceof EsError?err:new EsError('ES-E2001',`Cannot read ${name}/device.json`);}
 assert(body&&typeof body==='object'&&!Array.isArray(body),`${name}/device.json must be a JSON object`,'ES-E2010');
 return body;
}

function readmeText(name,root){
 const file=join(root,name,'README.md'),st=exists(file);
 if(!st)return null;
 if(st.isSymbolicLink()||!st.isFile()||st.size>MAX_README)return '';
 return fs.readFileSync(file,'utf8');
}

function loadRef(root){
 const model=readJson(join(root,'reference','model.json'),MAX_JSON);
 const runtime=readJson(join(root,'reference','runtime.json'),MAX_JSON);
 return {model,runtime};
}

function checkRef(root,problems){
 const dir=join(root,'reference'),st=exists(dir);
 if(!st||st.isSymbolicLink()||!st.isDirectory()){problems.push('devices/reference must be a real directory');return null;}
 for(const f of fs.readdirSync(dir))if(!REF_FILES.has(f))problems.push(`devices/reference has unexpected file ${f}`);
 try{
  const {model,runtime}=loadRef(root);
  validateManifest(model,{schemaVersion:1,id:'gallery-ref',architecture:'arm64',availableMemoryMB:1},runtime);
  if(!readmeText('reference',root))problems.push('devices/reference/README.md is missing or empty');
  return {model,runtime};
 }catch(err){problems.push(`devices/reference: ${err.message}`);return null;}
}

function extras(dir,allowed,problems,label){
 for(const f of fs.readdirSync(dir))if(!allowed.has(f))problems.push(`${label} has unexpected file ${f}`);
}

function httpsUrl(url){return typeof url==='string'&&url.length<=500&&HTTPS.test(url);}

function galleryProblems(name,body,today,problems){
 const g=body.gallery;
 if(!g||typeof g!=='object'||Array.isArray(g)){problems.push(`${name}: gallery object is required`);return;}
 if(!isNonEmpty(g.title)||g.title.length>80)problems.push(`${name}: gallery.title is required`);
 if(!isNonEmpty(g.summary)||g.summary.length>280)problems.push(`${name}: gallery.summary is required`);
 if(!['declared','probed'].includes(g.sourceTag))problems.push(`${name}: gallery.sourceTag must be declared or probed`);
 if(g.sourceTag==='probed')problems.push(`${name}: sourceTag probed is not accepted in this gallery; no device was probed`);
 const spec=g.specSheet;
 if(!spec||typeof spec!=='object'){problems.push(`${name}: gallery.specSheet is required`);return;}
 if(!httpsUrl(spec.url))problems.push(`${name}: gallery.specSheet.url must be an https URL`);
 if(!isNonEmpty(spec.publisher))problems.push(`${name}: gallery.specSheet.publisher is required`);
 if(!isDate(spec.recordedOn))problems.push(`${name}: gallery.specSheet.recordedOn must be YYYY-MM-DD`);
 else{
  if(spec.recordedOn>today)problems.push(`${name}: recordedOn ${spec.recordedOn} is in the future relative to ${today}`);
  const stale=spec.stale===true,limit=monthsBefore(today,18),old=spec.recordedOn<limit;
  if(old&&!stale)problems.push(`${name}: recordedOn ${spec.recordedOn} is older than 18 months (${limit}) and is not marked stale`);
  if(!old&&stale)problems.push(`${name}: stale is set but recordedOn ${spec.recordedOn} is still within 18 months`);
  if(spec.stale!==undefined&&typeof spec.stale!=='boolean')problems.push(`${name}: gallery.specSheet.stale must be a boolean`);
 }
 if(g.energyWh!==undefined||g.latencyMs!==undefined||g.peakMemoryBytes!==undefined)
  problems.push(`${name}: gallery must not carry energy, latency or peak-memory figures; those are NOT_MEASURED`);
 const nums=g.numbers;
 if(!nums||typeof nums!=='object'||Array.isArray(nums)){problems.push(`${name}: gallery.numbers is required`);return;}
 if(!Object.hasOwn(nums,'availableMemoryMB'))problems.push(`${name}: gallery.numbers.availableMemoryMB is required`);
 for(const [key,n] of Object.entries(nums)){
  if(!n||typeof n!=='object'||Array.isArray(n)){problems.push(`${name}: gallery.numbers.${key} must be an object`);continue;}
  if(typeof n.value!=='number'||!Number.isFinite(n.value))problems.push(`${name}: gallery.numbers.${key}.value must be a finite number`);
  if(!httpsUrl(n.source))problems.push(`${name}: gallery.numbers.${key} has an invented number and no cited source URL`);
  else if(spec.url&&n.source!==spec.url)problems.push(`${name}: gallery.numbers.${key}.source must equal the cited spec sheet URL`);
  if(g.sourceTag==='declared'&&n.label!=='as declared by vendor')
   problems.push(`${name}: gallery.numbers.${key}.label must be "as declared by vendor" unless the device was probed`);
  if(!isNonEmpty(n.unit)||n.unit.length>24)problems.push(`${name}: gallery.numbers.${key}.unit is required`);
 }
 const mem=nums.availableMemoryMB;
 if(mem&&mem.value!==body.availableMemoryMB)problems.push(`${name}: availableMemoryMB must equal gallery.numbers.availableMemoryMB.value`);
}

function snapshotProblems(name,root,body,problems){
 const file=join(root,name,'verdict-snapshot.json');
 let snap;
 try{snap=readJson(file,MAX_JSON);}
 catch{problems.push(`${name}: verdict-snapshot.json is missing or unreadable`);return;}
 if(!snap||typeof snap!=='object'||Array.isArray(snap)){problems.push(`${name}: verdict-snapshot.json must be an object`);return;}
 if(snap.kind!=='device-verdict-snapshot'||snap.schemaVersion!==1)problems.push(`${name}: verdict-snapshot.json kind/schemaVersion is wrong`);
 if(snap.deviceId!==body.id)problems.push(`${name}: verdict-snapshot.json deviceId does not match the manifest`);
 if(!['BLOCKED','REVIEW_REQUIRED'].includes(snap.verdict))problems.push(`${name}: snapshot verdict must be BLOCKED or REVIEW_REQUIRED`);
 if(snap.verdict==='GO_CANDIDATE')problems.push(`${name}: snapshot must not claim GO_CANDIDATE`);
 if(snap.deviceExecution!=='NOT_RUN')problems.push(`${name}: snapshot deviceExecution must be NOT_RUN`);
 if(snap.memoryLabel!=='as declared by vendor'&&body.gallery?.sourceTag==='declared')
  problems.push(`${name}: snapshot memoryLabel must be "as declared by vendor"`);
 if(!Array.isArray(snap.checks)||!snap.checks.length)problems.push(`${name}: snapshot checks are required`);
}

export function snapshotAudit(summary,compat,meta={}){
 return {
  schemaVersion:1,kind:'device-verdict-snapshot',
  deviceId:summary.subject.deviceId,modelId:summary.subject.modelId,runtimeId:summary.subject.runtimeId,
  verdict:summary.verdict,compatibilityStatus:summary.compatibilityStatus,deviceExecution:'NOT_RUN',
  memoryLabel:meta.memoryLabel??'as declared by vendor',sourceTag:meta.sourceTag??'declared',
  checks:compat.checks.map(c=>({name:c.name,result:c.result})),
  findingIds:summary.findings.map(f=>f.id),
 };
}

export async function liveSnapshot(name,root=ROOT){
 const {model,runtime}=loadRef(root);
 const body=readDevice(name,root);
 const {summary,artifacts}=await runAudit({model:join(root,'reference','model.json'),device:join(root,name,'device.json'),runtime:join(root,'reference','runtime.json'),bench:{runs:2,iterations:2,inputs:3}});
 return snapshotAudit(summary,artifacts['compatibility.json'],{memoryLabel:body.gallery?.numbers?.availableMemoryMB?.label,sourceTag:body.gallery?.sourceTag});
}

function readmeProblems(name,body,text,problems){
 if(text===null){problems.push(`${name}: README.md is missing`);return;}
 if(!text.trim()){problems.push(`${name}: README.md is empty, oversized or not a regular file`);return;}
 const url=body.gallery?.specSheet?.url;
 if(url&&!text.includes(url))problems.push(`${name}: README.md must cite the spec sheet URL`);
 if(!/as declared by vendor/i.test(text))problems.push(`${name}: README.md must say numbers are as declared by vendor`);
 if(!/NOT_RUN/.test(text)||!/NOT_MEASURED/.test(text))problems.push(`${name}: README.md must state NOT_RUN and NOT_MEASURED`);
 if(/source tag:\s*probed/i.test(text)&&body.gallery?.sourceTag!=='probed')problems.push(`${name}: README.md claims probed but the manifest is not probed`);
 if(body.gallery?.specSheet?.stale===true&&!/\bstale\b/i.test(text))problems.push(`${name}: README.md must say the record is stale`);
}

export function checkDevices({root=ROOT,today=TODAY}={}){
 const problems=[];
 if(!isDate(today))return {ok:false,problems:['today must be YYYY-MM-DD'],stale:[]};
 const st=exists(root);
 if(!st||st.isSymbolicLink()||!st.isDirectory())return {ok:false,problems:['devices root is missing or not a real directory'],stale:[]};
 checkRef(root,problems);
 const names=deviceFolders(root);
 for(const req of REQUIRED)if(!names.includes(req))problems.push(`required device folder missing: ${req}`);
 const stale=[];
 for(const name of names){
  if(!NAME.test(name)){problems.push(`invalid device folder name: ${name}`);continue;}
  const dir=join(root,name),dst=fs.lstatSync(dir);
  if(dst.isSymbolicLink()||!dst.isDirectory()){problems.push(`${name}: device folder must be a real directory, not a symbolic link`);continue;}
  extras(dir,FILES,problems,name);
  let body;
  try{body=readDevice(name,root);}
  catch(err){problems.push(`${name}: ${err.message}`);continue;}
  if(body.schemaVersion!==1)problems.push(`${name}: schemaVersion must be 1`);
  if(body.id!==name)problems.push(`${name}: id must equal the folder name`);
  for(const k of Object.keys(body))if(!TOP.has(k))problems.push(`${name}: unknown field ${k}`);
  if(!isNonEmpty(body.os))problems.push(`${name}: os is required`);
  if(!isNonEmpty(body.architecture))problems.push(`${name}: architecture is required`);
  if(!isNonNeg(body.availableMemoryMB))problems.push(`${name}: availableMemoryMB must be a non-negative number`);
  if(body.installedRuntimes!==undefined&&!(Array.isArray(body.installedRuntimes)&&body.installedRuntimes.every(isNonEmpty)))
   problems.push(`${name}: installedRuntimes must be an array of names`);
  if(!isNonEmpty(body.capabilitySource)||!/declared/i.test(body.capabilitySource)||!/not probed/i.test(body.capabilitySource))
   problems.push(`${name}: capabilitySource must say the values are declared and not probed`);
  galleryProblems(name,body,today,problems);
  readmeProblems(name,body,readmeText(name,root),problems);
  snapshotProblems(name,root,body,problems);
  if(body.gallery?.specSheet?.stale===true)stale.push(name);
  try{
   const {model,runtime}=loadRef(root);
   validateManifest(model,body,runtime);
  }catch(err){problems.push(`${name}: ${err.message}`);}
 }
 return {ok:problems.length===0,problems,stale,names};
}

export async function writeSnapshots({root=ROOT,today=TODAY}={}){
 const checked=checkDevices({root,today});
 // Snapshots can be rewritten even when a snapshot is the only failure; other problems still block.
 const blocking=checked.problems.filter(p=>!/verdict-snapshot/.test(p));
 if(blocking.length){const err=new EsError('ES-E2010','Cannot write snapshots: gallery is not valid');err.problems=blocking;throw err;}
 for(const name of deviceFolders(root))writeJson(join(root,name,'verdict-snapshot.json'),await liveSnapshot(name,root));
 return checkDevices({root,today});
}

export async function auditDevices({root=ROOT}={}){
 const names=deviceFolders(root);
 if(!names.length)return {ok:false,results:[],problems:['no device folders']};
 const results=[],problems=[];
 let model,runtime;
 try{({model,runtime}=loadRef(root));}
 catch(err){return {ok:false,results:[],problems:[`reference bundle: ${err.message}`]};}
 for(const name of names){
  try{
   const live=await liveSnapshot(name,root);
   const file=join(root,name,'verdict-snapshot.json');
   let snap;
   try{snap=readJson(file,MAX_JSON);}
   catch{problems.push(`${name}: verdict-snapshot.json is missing`);results.push({name,match:false});continue;}
   const match=['verdict','compatibilityStatus','deviceId','modelId','runtimeId','deviceExecution'].every(k=>snap[k]===live[k])
    &&JSON.stringify(snap.checks)===JSON.stringify(live.checks);
   if(!match)problems.push(`${name}: live audit does not match verdict-snapshot.json`);
   results.push({name,match,verdict:live.verdict,compatibilityStatus:live.compatibilityStatus,modelId:model.id,runtimeId:runtime.id});
  }catch(err){problems.push(`${name}: ${err.message}`);results.push({name,match:false});}
 }
 return {ok:problems.length===0&&results.every(r=>r.match)&&results.length===names.length,results,problems};
}

function rowOf(name,root,today){
 const body=readDevice(name,root);
 const {model,runtime}=loadRef(root);
 const compat=checkCompatibility(model,body,runtime);
 const snap=readJson(join(root,name,'verdict-snapshot.json'),MAX_JSON);
 const spec=body.gallery.specSheet;
 return {
  name,title:body.gallery.title,sourceTag:body.gallery.sourceTag,
  specSheet:spec.url,recordedOn:spec.recordedOn,stale:spec.stale===true||spec.recordedOn<monthsBefore(today,18),
  architecture:body.architecture,os:body.os,
  availableMemoryMB:body.availableMemoryMB,memoryLabel:body.gallery.numbers.availableMemoryMB.label,
  compatibilityStatus:compat.status,verdict:snap.verdict,deviceExecution:'NOT_RUN',
  targetLatency:MINUS,energyWh:MINUS,peakMemoryBytes:MINUS,
 };
}

export function listGallery({root=ROOT,today=TODAY}={}){
 assertGallery({root,today});
 return deviceFolders(root).map(name=>{
  const body=readDevice(name,root),row=rowOf(name,root,today);
  return {...row,summary:body.gallery.summary,specSheet:body.gallery.specSheet,numbers:body.gallery.numbers,capabilitySource:body.capabilitySource};
 });
}

export function fleetMatrix({root=ROOT,today=TODAY}={}){
 const devices=listGallery({root,today});
 const {model,runtime}=loadRef(root);
 return {
  schemaVersion:1,kind:'fleet-matrix',demo:true,generatedFor:today,
  reference:{modelId:model.id,runtimeId:runtime.id,note:'Synthetic reference model and runtime. Not a production network.'},
  note:'Dash mean the value was not measured. Device execution is NOT_RUN. Memory is as declared by the vendor, not probed.',
  rows:devices.map(d=>({name:d.name,title:d.title,sourceTag:d.sourceTag,architecture:d.architecture,os:d.os,
   availableMemoryMB:d.availableMemoryMB,memoryLabel:d.memoryLabel,compatibilityStatus:d.compatibilityStatus,
   verdict:d.verdict,deviceExecution:'NOT_RUN',targetLatency:MINUS,energyWh:MINUS,peakMemoryBytes:MINUS,stale:d.stale})),
 };
}

export function writeFleet(file,{root=ROOT,today=TODAY}={}){
 const matrix=fleetMatrix({root,today});
 writeJson(file,matrix);
 return matrix;
}

export function assertGallery(opts){
 const checked=checkDevices(opts);
 if(!checked.ok){const err=new EsError('ES-E2010','Device gallery is not valid');err.problems=checked.problems;throw err;}
 return checked;
}
