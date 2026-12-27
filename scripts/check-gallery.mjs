#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Gallery gate: schema, share-safe text, evidence tier, and a verdict that matches the tier. Exit 1 on any problem.
// Usage: node scripts/check-gallery.mjs [gallery.json]
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {CLAIM_WORDS,leakFindings} from '../packages/reporting/share.mjs';

const ROOT=path.resolve(import.meta.dirname,'..');
const SCHEMA=JSON.parse(fs.readFileSync(path.join(ROOT,'schemas/gallery.schema.json'),'utf8'));
const VERDICT={STATIC_MATCH:['REVIEW_REQUIRED'],UNKNOWN:['REVIEW_REQUIRED'],BLOCKED:['BLOCKED'],NOT_RUN:['NOT_RUN']};
const typeOk={object:v=>v!==null&&typeof v==='object'&&!Array.isArray(v),array:Array.isArray,string:v=>typeof v==='string',integer:Number.isInteger};

/** Checks the JSON Schema keywords used by schemas/gallery.schema.json. Returns a list of problems. */
export function validate(schema,value,at='$',root=schema){
 if(schema.$ref)return validate(root.$defs[schema.$ref.split('/').pop()],value,at,root);
 const out=[],type=schema.type;
 if(type&&!typeOk[type](value))return [`${at}: must be ${type}`];
 if('const' in schema && value!==schema.const)out.push(`${at}: must be ${JSON.stringify(schema.const)}`);
 if(schema.enum&&!schema.enum.includes(value))out.push(`${at}: must be one of ${schema.enum.join(', ')}`);
 if(type==='string'){
  if(schema.minLength!==undefined&&value.length<schema.minLength)out.push(`${at}: too short`);
  if(schema.maxLength!==undefined&&value.length>schema.maxLength)out.push(`${at}: longer than ${schema.maxLength} characters`);
  if(schema.pattern&&!new RegExp(schema.pattern).test(value))out.push(`${at}: does not match the allowed pattern`);
 }
 if(type==='array'){
  if(schema.maxItems!==undefined&&value.length>schema.maxItems)out.push(`${at}: more than ${schema.maxItems} items`);
  if(schema.items)value.forEach((v,i)=>out.push(...validate(schema.items,v,`${at}[${i}]`,root)));
 }
 if(type==='object'){
  for(const k of schema.required??[])if(!Object.hasOwn(value,k))out.push(`${at}: missing ${k}`);
  for(const [k,v] of Object.entries(value)){
   if(schema.properties&&Object.hasOwn(schema.properties,k))out.push(...validate(schema.properties[k],v,`${at}.${k}`,root));
   else if(schema.additionalProperties===false)out.push(`${at}: field ${k} is not allowed`);
  }
 }
 return out;
}

export function checkGallery(file){
 let doc;
 try{doc=JSON.parse(fs.readFileSync(file,'utf8'));}catch(e){return [`${file}: cannot read JSON (${e.code??e.message})`];}
 const problems=validate(SCHEMA,doc);
 if(problems.length)return problems;
 const ids=new Set();
 for(const e of doc.entries){
  const at=`entry ${e.id}`;
  if(ids.has(e.id))problems.push(`${at}: duplicate id`);
  ids.add(e.id);
  for(const [k,v] of Object.entries(e)){
   if(typeof v!=='string')continue;
   const leaks=leakFindings(k==='link'?v.replace(/^https:\/\//,''):v);
   if(leaks.length)problems.push(`${at}: possible leak in ${k} (${leaks.join(', ')})`);
  }
  for(const k of ['model','device','notes'])if(e[k]&&CLAIM_WORDS.test(e[k]))problems.push(`${at}: claim word in ${k}; the tier speaks for itself`);
  if(!VERDICT[e.tier].includes(e.verdict))problems.push(`${at}: verdict ${e.verdict} does not match tier ${e.tier}`);
 }
 return problems;
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const problems=checkGallery(path.resolve(process.argv[2]??path.join(ROOT,'data/gallery.json')));
 if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}else console.log('gallery check passed');
}
