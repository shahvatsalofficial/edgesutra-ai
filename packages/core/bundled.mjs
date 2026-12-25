// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// @ts-nocheck
// Reads package data from disk in the npm CLI, and from SEA assets in the single-file binary.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {EsError} from './errors.mjs';

// The SEA build defines import.meta.url for the CJS bundle.
const require=createRequire(import.meta.url);
const DISK_ROOT=fileURLToPath(new URL('../../',import.meta.url));
const KEY=/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;

export function assertAssetKey(key){
 if(typeof key!=='string'||key.length<1||key.length>240||!KEY.test(key)||key.split('/').some(p=>p==='.'||p==='..'))
  throw new EsError('ES-E2002',`Invalid bundled asset key: ${key}`);
 return key;
}

function seaApi(override){
 if(override)return override;
 try{return require('node:sea');}catch{return null;}
}

export function isSea(override){
 const sea=seaApi(override);
 try{return Boolean(sea?.isSea?.());}catch{return false;}
}

export function usingSeaAssets(override){return isSea(override);}

function seaKeys(sea){
 if(typeof sea.getAssetKeys==='function')return sea.getAssetKeys();
 const raw=sea.getAsset('sea-index.json','utf8');
 const list=JSON.parse(raw);
 if(!Array.isArray(list)||list.some(k=>typeof k!=='string'))throw new EsError('ES-E9999','SEA asset index is invalid');
 return list;
}

function readSea(sea,key){
 assertAssetKey(key);
 try{
  const data=sea.getAsset(key);
  return Buffer.from(data);
 }catch(err){
  throw new EsError('ES-E2001',`Bundled asset missing: ${key}`);
 }
}

function readDisk(key){
 assertAssetKey(key);
 const file=path.join(DISK_ROOT,...key.split('/'));
 try{return fs.readFileSync(file);}
 catch{throw new EsError('ES-E2001',`Bundled file missing: ${key}`);}
}

export function bundledBytes(key,{sea:override,optional=false}={}){
 const sea=seaApi(override);
 try{
  if(isSea(override))return readSea(sea,key);
  return readDisk(key);
 }catch(err){
  if(optional)return null;
  throw err;
 }
}

export function bundledText(key,opts={}){
 const buf=bundledBytes(key,opts);
 return buf==null?null:buf.toString('utf8');
}

export function bundledJson(key,opts={}){
 const text=bundledText(key,opts);
 if(text==null)return null;
 try{return JSON.parse(text);}
 catch(e){throw new EsError('ES-E2003',`Invalid JSON: ${e.message}`);}
}

export function listBundled(prefix,{sea:override}={}){
 assertAssetKey(prefix);
 const sea=seaApi(override);
 if(isSea(override)){
  const keys=seaKeys(sea).filter(k=>k===prefix||k.startsWith(prefix+'/'));
  const names=new Set();
  for(const k of keys){
   const rest=k.slice(prefix.length).replace(/^\//,'');
   if(!rest)continue;
   names.add(rest.split('/')[0]);
  }
  return [...names].sort();
 }
 const dir=path.join(DISK_ROOT,...prefix.split('/'));
 try{return fs.readdirSync(dir).sort();}
 catch{throw new EsError('ES-E2001',`Bundled directory missing: ${prefix}`);}
}

export function diskRoot(){return DISK_ROOT;}
