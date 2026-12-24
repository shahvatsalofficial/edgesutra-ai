// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Parse a GitHub releases Atom feed. Titles become the one-line summary; release-note HTML is ignored.

import {MAX_FEED_BYTES,MAX_FEED_ENTRIES} from './limits.mjs';
import {parseXml,childNamed,childrenNamed,textOf,XmlError} from './xml.mjs';
import {allowUrl,dateFromAtom,plainTitle,tagFromReleaseUrl,versionFromTag,matchTag} from './sanitize.mjs';

export class FeedError extends Error{constructor(message){super(message);this.name='FeedError';}}

const hrefOf=link=>{
 if(!link)return null;
 if(link.attrs.href)return link.attrs.href;
 return null;
};

function alternateLink(entry){
 const links=childrenNamed(entry,'link');
 const alt=links.find(l=>(l.attrs.rel??'alternate')==='alternate')??links[0];
 return hrefOf(alt);
}

/** Extract raw release records from an Atom document. Does not invent titles or dates. */
export function parseReleaseAtom(xml,{maxBytes=MAX_FEED_BYTES,tagPattern=null,includePrerelease=true}={}){
 let doc;try{doc=parseXml(xml,{maxBytes});}catch(e){throw new FeedError(e instanceof XmlError?e.message:String(e.message||e));}
 const feed=doc.children.find(c=>c.name==='feed'||c.name.endsWith(':feed'));
 if(!feed)throw new FeedError('not an Atom feed');
 const entries=[];
 for(const entry of childrenNamed(feed,'entry')){
  if(entries.length>=MAX_FEED_ENTRIES)break;
  const id=plainTitle(textOf(childNamed(entry,'id')));
  const title=plainTitle(textOf(childNamed(entry,'title')));
  const updated=textOf(childNamed(entry,'updated'))||textOf(childNamed(entry,'published'));
  const date=dateFromAtom(updated);
  const url=allowUrl(alternateLink(entry));
  const tag=url?tagFromReleaseUrl(url):null;
  if(!id||!title||!date||!url||!tag)continue;
  if(!matchTag(tag,tagPattern))continue;
  const version=versionFromTag(tag);
  if(!version)continue;
  if(!includePrerelease&&/\b(alpha|beta|rc|preview|nightly)\b/i.test(title+' '+tag))continue;
  entries.push({id,title,date,url,tag,version,summary:title,prerelease:/\b(alpha|beta|rc|preview)\b/i.test(title+' '+tag)});
 }
 return entries;
}

/** Extract raw release records from a GitHub releases JSON array. */
export function parseReleaseJson(text,{maxBytes=MAX_FEED_BYTES,tagPattern=null,includePrerelease=true}={}){
 if(typeof text!=='string')throw new FeedError('json must be a string');
 if(Buffer.byteLength(text,'utf8')>maxBytes)throw new FeedError('json exceeds size limit');
 let data;try{data=JSON.parse(text);}catch{throw new FeedError('invalid json');}
 if(!Array.isArray(data))throw new FeedError('releases json must be an array');
 const entries=[];
 for(const row of data){
  if(entries.length>=MAX_FEED_ENTRIES)break;
  if(!row||typeof row!=='object')continue;
  if(row.draft===true)continue;
  if(!includePrerelease&&row.prerelease===true)continue;
  const tag=typeof row.tag_name==='string'?row.tag_name.trim():'';
  const title=plainTitle(typeof row.name==='string'&&row.name.trim()?row.name:tag);
  const date=typeof row.published_at==='string'?row.published_at.slice(0,10):null;
  const url=allowUrl(typeof row.html_url==='string'?row.html_url:'');
  if(!tag||!title||!date||!url)continue;
  if(!matchTag(tag,tagPattern))continue;
  const version=versionFromTag(tag);
  if(!version)continue;
  const fromUrl=tagFromReleaseUrl(url);
  if(fromUrl&&fromUrl!==tag)continue;
  entries.push({id:String(row.id??tag),title,date,url,tag,version,summary:title,prerelease:row.prerelease===true});
 }
 return entries;
}
