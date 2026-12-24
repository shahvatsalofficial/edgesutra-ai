// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Validate data/watch.json and data/watch-sources.json. Dates are compared to an injected "now".

import {ALLOW_HOSTS,KINDS,MAX_TEXT,MAX_VERSION,MAX_WATCH_ENTRIES,MAX_ENTRIES_PER_SOURCE,ID_RE,SOURCE_ID_RE,VERSION_RE,DATE_RE,REPO_RE} from './limits.mjs';
import {allowUrl,isIsoDate,isFutureDate,plainTitle} from './sanitize.mjs';

const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const textOk=(s,n=MAX_TEXT)=>typeof s==='string'&&s.length>0&&s.length<=n&&s===plainTitle(s);

export function validateSources(doc){
 const problems=[];
 if(!isObj(doc)||doc.schemaVersion!==1)return ['watch-sources.json: schemaVersion must be 1'];
 if(!Array.isArray(doc.allowHosts)||doc.allowHosts.some(h=>typeof h!=='string')||!ALLOW_HOSTS.every(h=>doc.allowHosts.includes(h)))problems.push('watch-sources.json: allowHosts must include github.com');
 if(!Array.isArray(doc.sources)||doc.sources.length===0||doc.sources.length>12)problems.push('watch-sources.json: sources must be a list of 1..12');
 const ids=new Set();
 for(const [i,s] of (doc.sources??[]).entries()){
  const at=`sources[${i}]`;
  if(!isObj(s)){problems.push(`${at}: not an object`);continue;}
  if(!SOURCE_ID_RE.test(s.id??''))problems.push(`${at}: bad id`);
  else if(ids.has(s.id))problems.push(`${at}: duplicate id ${s.id}`);
  else ids.add(s.id);
  if(!KINDS.includes(s.kind))problems.push(`${at}: bad kind`);
  if(!textOk(s.name,80))problems.push(`${at}: bad name`);
  if(!REPO_RE.test(s.repo??''))problems.push(`${at}: bad repo`);
  const feed=allowUrl(s.feed??'');
  if(!feed||!feed.startsWith('https://github.com/')||!feed.endsWith('/releases.atom'))problems.push(`${at}: feed must be an https GitHub releases.atom URL`);
  if(s.releasesApi){
   const api=allowUrl(s.releasesApi,{hosts:['api.github.com']});
   if(!api||!api.startsWith('https://api.github.com/repos/'))problems.push(`${at}: releasesApi must be an api.github.com URL`);
  }
  if(s.tagPattern!=null&&(typeof s.tagPattern!=='string'||s.tagPattern.length>80))problems.push(`${at}: bad tagPattern`);
  if(s.includePrerelease!=null&&typeof s.includePrerelease!=='boolean')problems.push(`${at}: includePrerelease must be boolean`);
  if(s.pack!=null&&typeof s.pack!=='boolean')problems.push(`${at}: pack must be boolean`);
  if(s.packTagPattern!=null&&(typeof s.packTagPattern!=='string'||s.packTagPattern.length>80))problems.push(`${at}: bad packTagPattern`);
 }
 return problems;
}

export function validateWatch(doc,{now,sources}={}){
 const problems=[];
 if(!isObj(doc)||doc.schemaVersion!==1)return ['watch.json: schemaVersion must be 1'];
 if(!isIsoDate(doc.generatedAt??''))problems.push('watch.json: generatedAt must be YYYY-MM-DD');
 else if(now&&isFutureDate(doc.generatedAt,now))problems.push('watch.json: generatedAt is in the future');
 if(!Array.isArray(doc.entries))return [...problems,'watch.json: entries must be an array'];
 if(doc.entries.length>MAX_WATCH_ENTRIES)problems.push(`watch.json: more than ${MAX_WATCH_ENTRIES} entries`);
 const ids=new Set(),urls=new Set();
 const sourceIds=new Set((sources?.sources??[]).map(s=>s.id));
 const per=new Map();
 for(const [i,e] of doc.entries.entries()){
  const at=`entries[${i}]`;
  if(!isObj(e)){problems.push(`${at}: not an object`);continue;}
  if(!ID_RE.test(e.id??''))problems.push(`${at}: bad id`);
  else if(ids.has(e.id))problems.push(`${at}: duplicate id`);
  else ids.add(e.id);
  if(sourceIds.size&&!sourceIds.has(e.source))problems.push(`${at}: unknown source`);
  if(!KINDS.includes(e.kind))problems.push(`${at}: bad kind`);
  if(!textOk(e.name,80))problems.push(`${at}: bad name`);
  if(typeof e.version!=='string'||!VERSION_RE.test(e.version)||e.version.length>MAX_VERSION)problems.push(`${at}: bad version`);
  if(!isIsoDate(e.date??''))problems.push(`${at}: bad date`);
  else if(now&&isFutureDate(e.date,now))problems.push(`${at}: date is in the future`);
  const url=allowUrl(e.url??'');
  if(!url)problems.push(`${at}: URL is not on an allow-listed https host`);
  else if(urls.has(url))problems.push(`${at}: duplicate URL`);
  else urls.add(url);
  if(!textOk(e.summary))problems.push(`${at}: summary missing, unsanitised or longer than ${MAX_TEXT} chars`);
  if(typeof e.title==='string'&&e.title.length>MAX_TEXT)problems.push(`${at}: title longer than ${MAX_TEXT} chars`);
  for(const [k,v] of Object.entries(e)){
   if(typeof v==='string'&&v.length>MAX_TEXT&&k!=='url'&&k!=='id'&&k!=='summary'&&k!=='title')problems.push(`${at}: ${k} longer than ${MAX_TEXT} chars`);
  }
  if(e.source){per.set(e.source,(per.get(e.source)??0)+1);}
 }
 for(const [id,n] of per)if(n>MAX_ENTRIES_PER_SOURCE)problems.push(`watch.json: source ${id} has more than ${MAX_ENTRIES_PER_SOURCE} entries`);
 return problems;
}

export function validatePacks(doc,{watch}={}){
 const problems=[];
 if(!isObj(doc)||doc.schemaVersion!==1)return ['capability-packs.json: schemaVersion must be 1'];
 if(!Array.isArray(doc.packs))return ['capability-packs.json: packs must be an array'];
 const ids=new Set();
 const versions=new Map((watch?.entries??[]).map(e=>[e.source,e.version]));
 for(const [i,p] of doc.packs.entries()){
  const at=`packs[${i}]`;
  if(!isObj(p)){problems.push(`${at}: not an object`);continue;}
  if(!SOURCE_ID_RE.test(p.id??''))problems.push(`${at}: bad id`);
  else if(ids.has(p.id))problems.push(`${at}: duplicate id`);
  else ids.add(p.id);
  if(typeof p.recordedVersion!=='string'||!VERSION_RE.test(p.recordedVersion))problems.push(`${at}: bad recordedVersion`);
  if(!isIsoDate(p.recordedAt??''))problems.push(`${at}: bad recordedAt`);
  if(!['draft','draft-update-pending'].includes(p.status))problems.push(`${at}: bad status`);
  if(p.operators!==null)problems.push(`${at}: operators must be null until a real capability audit exists`);
  if(!textOk(p.note,200))problems.push(`${at}: bad note`);
  if(versions.has(p.id)&&p.status==='draft'&&p.recordedVersion!==versions.get(p.id)&&watch){
   // draft may lag until the weekly job runs; not a validation failure
  }
 }
 return problems;
}
