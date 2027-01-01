// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// HTTPS fetch with host allow-list and byte cap. Used only by the scheduled workflow.

import {FETCH_HOSTS,MAX_FEED_BYTES} from './limits.mjs';
import {allowUrl} from './sanitize.mjs';

export class FetchError extends Error{constructor(message){super(message);this.name='FetchError';}}

export async function fetchCapped(url,{hosts=FETCH_HOSTS,maxBytes=MAX_FEED_BYTES,fetchImpl=fetch,accept='application/atom+xml, application/json',token=process.env.GITHUB_TOKEN}={}){
 const start=allowUrl(url,{hosts});
 if(!start)throw new FetchError('URL is not on the fetch allow-list');
 // Anonymous API calls from shared runners hit the rate limit (HTTP 403). The token goes to the API host only.
 const auth=token&&new URL(start).hostname==='api.github.com'?{authorization:`Bearer ${token}`}:{};
 const res=await fetchImpl(start,{redirect:'follow',headers:{accept,...auth,'user-agent':'edgesutra-ai-watch (https://github.com/shahvatsalofficial/edgesutra-ai)'}});
 const finalUrl=allowUrl(res.url||start,{hosts});
 if(!finalUrl)throw new FetchError('redirect left the allow-list');
 if(!res.ok)throw new FetchError(`HTTP ${res.status}`);
 const buf=Buffer.from(await res.arrayBuffer());
 if(buf.length>maxBytes)throw new FetchError('response exceeds size limit');
 return {url:finalUrl,body:buf.toString('utf8'),bytes:buf.length,type:res.headers.get('content-type')??''};
}

export async function loadSource(source,{fetchImpl=fetch,fixture}={}){
 if(fixture){
  if(fixture[source.id])return fixture[source.id];
  throw new FetchError(`${source.id}: fixture missing`);
 }
 try{
  const atom=await fetchCapped(source.feed,{fetchImpl,hosts:['github.com']});
  return {format:'atom',body:atom.body};
 }catch(e){
  if(!source.releasesApi)throw e;
  const json=await fetchCapped(source.releasesApi,{fetchImpl,hosts:['api.github.com'],accept:'application/vnd.github+json'});
  return {format:'json',body:json.body,fallback:true,atomError:e.message};
 }
}
