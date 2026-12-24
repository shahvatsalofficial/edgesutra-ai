// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Turn hostile feed strings into bounded plain text. Never interpret markup or URLs as code.

import {ALLOW_HOSTS,MAX_TEXT,MAX_URL,MAX_VERSION,VERSION_RE} from './limits.mjs';

const CTRL=/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u2028\u2029]/g;

export function clip(s,n=MAX_TEXT){
 const t=String(s??'').replace(CTRL,'').replace(/\s+/g,' ').trim();
 return t.length<=n?t:t.slice(0,n);
}

export function plainTitle(s){
 return clip(String(s??'').replace(/<[^>]*>/g,' '));
}

export function isIsoDate(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const [y,m,d]=s.split('-').map(Number);
 const dt=new Date(Date.UTC(y,m-1,d));
 return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d;
}

export function dateFromAtom(updated){
 const s=String(updated??'').trim();
 const m=s.match(/^(\d{4}-\d{2}-\d{2})(?:[T ][\d:.+-Z]+)?$/);
 return m&&isIsoDate(m[1])?m[1]:null;
}

export function dateFromPublished(published){
 const s=String(published??'').trim();
 const m=s.match(/^(\d{4}-\d{2}-\d{2})T/);
 return m&&isIsoDate(m[1])?m[1]:(isIsoDate(s)?s:null);
}

export function isFutureDate(date,now){
 return isIsoDate(date)&&isIsoDate(now)&&date>now;
}

export function ageDays(date,now){
 if(!isIsoDate(date)||!isIsoDate(now))return null;
 return Math.round((Date.parse(now+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000);
}

export function isStale(date,now,days=60){
 const n=ageDays(date,now);
 return n!==null&&n>days;
}

export function allowUrl(url,{hosts=ALLOW_HOSTS,max=MAX_URL}={}){
 if(typeof url!=='string'||url.length===0||url.length>max)return null;
 let u;try{u=new URL(url);}catch{return null;}
 if(u.protocol!=='https:')return null;
 if(u.username||u.password)return null;
 if(!hosts.includes(u.hostname))return null;
 if(u.port&&u.port!=='443')return null;
 return u.href;
}

export function tagFromReleaseUrl(url){
 const ok=allowUrl(url);if(!ok)return null;
 const u=new URL(ok);
 const m=u.pathname.match(/^\/[^/]+\/[^/]+\/releases\/tag\/(.+)$/);
 if(!m)return null;
 let tag;try{tag=decodeURIComponent(m[1]);}catch{return null;}
 if(!tag||tag.length>120||/[\s<>]/.test(tag))return null;
 return tag;
}

export function versionFromTag(tag){
 const t=String(tag??'').trim();
 if(!t||t.length>MAX_VERSION||!VERSION_RE.test(t))return null;
 return t;
}

export function matchTag(tag,pattern){
 if(!pattern)return true;
 let re;try{re=new RegExp(pattern);}catch{return false;}
 return re.test(tag);
}

export function compilePattern(pattern){
 if(typeof pattern!=='string'||pattern.length===0||pattern.length>80)return null;
 try{return new RegExp(pattern);}catch{return null;}
}
