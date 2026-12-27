// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Build watch.json and draft capability-pack records from parsed feeds. Never invent a release.

import {MAX_ENTRIES_PER_SOURCE} from './limits.mjs';
import {parseReleaseAtom,parseReleaseJson,FeedError} from './atom-parse.mjs';
import {clip} from './sanitize.mjs';

export function entryId(sourceId,tag){
 return `${sourceId}:${tag}`.toLowerCase().replace(/[^a-z0-9._:-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,200);
}

export function recordsFromSource(source,payload,{format}={}){
 const opts={tagPattern:source.tagPattern??null,includePrerelease:source.includePrerelease!==false};
 const raw=format==='json'?parseReleaseJson(payload,opts):parseReleaseAtom(payload,opts);
 return raw.slice(0,MAX_ENTRIES_PER_SOURCE).map(r=>({
  id:entryId(source.id,r.tag),
  source:source.id,
  kind:source.kind,
  name:source.name,
  version:r.version,
  date:r.date,
  url:r.url,
  title:clip(r.title),
  summary:clip(r.summary)
 }));
}

export function mergeWatch({sources,payloads,now,previous}){
 const entries=[];
 const errors=[];
 for(const source of sources.sources){
  const pack=payloads[source.id];
  if(!pack){errors.push(`${source.id}: no recorded payload`);continue;}
  try{
   const got=recordsFromSource(source,pack.body,{format:pack.format});
   if(!got.length&&source.releasesApi&&pack.format!=='json')errors.push(`${source.id}: atom feed had no curated releases`);
   entries.push(...got);
  }catch(e){errors.push(`${source.id}: ${e instanceof FeedError?e.message:e.message}`);}
 }
 entries.sort((a,b)=>a.date===b.date?b.version.localeCompare(a.version,undefined,{numeric:true}):(a.date<b.date?1:-1));
 const watch={schemaVersion:1,generatedAt:now,entries};
 const packs=draftPacks({sources,watch,previousPacks:previous?.packs,now});
 return {watch,packs,errors,changed:!sameWatch(previous?.watch,watch)||!samePacks(previous?.packs,packs)};
}

export function draftPacks({sources,watch,previousPacks,now}){
 const prev=new Map((previousPacks?.packs??[]).map(p=>[p.id,p]));
 const packs=[];
 for(const source of sources.sources){
  if(!source.pack)continue;
  const latest=(watch.entries??[]).find(e=>e.source===source.id&&(!source.packTagPattern||new RegExp(source.packTagPattern).test(e.version)));
  if(!latest)continue;
  const old=prev.get(source.id);
  const changed=old&&old.recordedVersion!==latest.version;
  packs.push({
   id:source.id,
   name:source.name,
   repo:source.repo,
   recordedVersion:latest.version,
   recordedAt:latest.date,
   status:changed||!old?'draft-update-pending':'draft',
   operators:null,
   note:clip(`${source.name} ${latest.version} recorded from the GitHub release feed. Operator lists are not claimed.`)
  });
 }
 return {schemaVersion:1,generatedAt:now,packs};
}

export function sameWatch(a,b){
 if(!a||!b)return false;
 return JSON.stringify(a.entries)===JSON.stringify(b.entries);
}

export function samePacks(a,b){
 if(!a||!b)return false;
 return JSON.stringify((a.packs??[]).map(p=>({id:p.id,recordedVersion:p.recordedVersion})))===JSON.stringify((b.packs??[]).map(p=>({id:p.id,recordedVersion:p.recordedVersion})));
}

export function stalePages(pages,now){
 return (pages??[]).filter(p=>p.date&&now&&p.date<now).map(p=>({id:p.id,date:p.date}));
}
