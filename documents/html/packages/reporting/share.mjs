// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Share-safe rules, result card and badge. No Node imports: the Try page runs this same file in the browser.
import {EsError} from '../core/errors.mjs';

export const SITE='https://shahvatsalofficial.github.io/edgesutra-ai/';
export const REPO='https://github.com/shahvatsalofficial/edgesutra-ai';
export const TIERS=Object.freeze(['STATIC_MATCH','BLOCKED','UNKNOWN','NOT_RUN']);
const STATUS_TIER={STATICALLY_COMPATIBLE:'STATIC_MATCH',INCOMPATIBLE:'BLOCKED',REQUIRES_VERIFICATION:'UNKNOWN',NOT_RUN:'NOT_RUN'};
const VERDICTS={BLOCKED:['BLOCKED'],STATIC_MATCH:['REVIEW_REQUIRED','BLOCKED'],UNKNOWN:['REVIEW_REQUIRED','BLOCKED'],NOT_RUN:['REVIEW_REQUIRED','NOT_RUN']};
const WORDS={
 STATIC_MATCH:'Static check only: declared files agree. Not run on the device.',
 BLOCKED:'A static check failed. Not run on the device.',
 UNKNOWN:'Some facts are unverified. Not run on the device.',
 NOT_RUN:'Nothing was run or checked on any device.',
};
export const tierWords=tier=>WORDS[tier];

export const CLAIM_WORDS=/(^|[^a-z])(pass(ed|es)?|ready|compatible|certified|verified|approved)([^a-z]|$)/i;
const LEAKS=[
 ['absolute path',/(?:^|[^A-Za-z])[A-Za-z]:[\\/]|(?:^|[\s"'=(])\/(?:home|Users|tmp|var|etc|root|mnt|opt|srv|private)\/|\\\\[\w.-]+\\/],
 ['IP address',/\b(?:\d{1,3}\.){3}\d{1,3}\b/],
 ['email address',/[\w.+-]+@[\w-]+\.[\w.-]+/],
 ['host name',/\b(?:DESKTOP|LAPTOP|WIN)-[A-Z0-9]{5,}\b|\b[a-z0-9-]+\.(?:local|lan|internal|corp|intranet|localdomain)\b/i],
 ['secret',/\b(?:gh[pousr]_|github_pat_|npm_|sk-|xox[abp]-|AKIA|eyJ)[A-Za-z0-9_-]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY|\b[0-9a-fA-F]{32,}\b/],
];

/** Names of leak kinds found in text. deny holds this machine's host and user names; terms under 3 characters are ignored. */
export function leakFindings(text,deny=[]){
 const found=LEAKS.filter(([,re])=>re.test(text)).map(([name])=>name);
 const low=String(text).toLowerCase();
 if(deny.some(t=>t&&t.length>=3&&low.includes(t.toLowerCase())))found.push('this machine\'s host or user name');
 return found;
}

/** A model or device name that is safe to publish, or the fallback. Nothing is partly redacted. */
export function safeLabel(raw,{fallback,deny=[]}){
 if(typeof raw!=='string'||raw.length>200)return fallback;
 const name=raw.replace(/\.(onnx|json|gguf|tflite|pte)$/i,'').trim();
 const ok=/^[A-Za-z0-9][A-Za-z0-9 ._+()-]*$/.test(name)&&!name.includes('..')&&!/^[A-Za-z0-9]{48,}$/.test(name)
  &&!/\.(com|net|org|io|dev|home|test)\b/i.test(name)&&!CLAIM_WORDS.test(name)&&!leakFindings(name,deny).length;
 return ok?name.slice(0,48):fallback;
}

/** Reduces a report to the few fields a card may show. The caller checks integrity first. */
export function summarize(r,{model,device,version,deny=[]}={}){
 const kind=r?.kind;
 if(!['audit-report','compatibility-report','conversion-plan'].includes(kind))throw new EsError('ES-E2009','Only an audit, compatibility or conversion-plan report can be shared');
 const audit=kind==='audit-report',status=audit?r.compatibilityStatus:kind==='conversion-plan'?'NOT_RUN':r.status;
 if(!Object.hasOwn(STATUS_TIER,status))throw new EsError('ES-E2009','Unknown compatibility status in report');
 const tier=STATUS_TIER[status];
 // The share verdict never uses the status text, which contains claim words.
 let verdict=tier==='NOT_RUN'?'NOT_RUN':tier==='BLOCKED'?'BLOCKED':'REVIEW_REQUIRED';
 if(audit&&tier!=='NOT_RUN'){
  if(!VERDICTS[tier].includes(r.verdict))throw new EsError('ES-E2009','Unexpected verdict in report');
  verdict=r.verdict;
 }
 const redacted=[];
 const label=(override,raw,what)=>{
  if(override!==undefined){
   const s=safeLabel(override,{fallback:null,deny});
   if(s===null)throw new EsError('ES-E1006',`The ${what} name is not safe to share. Use letters, digits, spaces and . _ + ( ) - only, without paths, hosts or claim words.`);
   return s;
  }
  const s=safeLabel(raw,{fallback:null,deny});
  if(s!==null)return s;
  redacted.push(what);return `unnamed ${what}`;
 };
 const v=version??r.toolVersion;
 return {
  model:label(model,audit?r.subject?.modelId:r.modelId,'model'),
  device:label(device,audit?r.subject?.deviceId:r.deviceId,'device'),
  tier,verdict,version:/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(v)?v:'unknown',
  synthetic:r.subject?.inputs==='bundled-synthetic-fixtures',redacted,
 };
}

export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

export const THEMES=Object.freeze({
 light:Object.freeze({bg:'#FFF9F7',card:'#FFFFFF',ink:'#1F0F0C',mute:'#6B4A43',brand:'#A8281C',line:'#F0D9D2'}),
 dark:Object.freeze({bg:'#170B09',card:'#241310',ink:'#FBEDE9',mute:'#C9A9A1',brand:'#FF8A70',line:'#3B2420'}),
});

/** Text lines shared by the SVG and PNG card, so both always say the same thing. */
export function cardLines(d){
 const fit=(text,max)=>Math.min(max,Math.floor(1060/(Math.max(1,text.length)*0.6)));
 const line=(text,y,max,color,bold=false,x=70)=>({text,x,y,size:fit(text,max),color,bold});
 return [
  line('Edge AI check result',190,28,'mute'),
  line(d.model,260,60,'ink',true),
  line(`Target device: ${d.device}`,320,36,'mute'),
  line(d.tier,406,50,'brand',true),
  line(tierWords(d.tier),452,30,'ink'),
  line(`Verdict: ${d.verdict}`,500,30,'ink',true),
  line(`EdgeSutra AI v${d.version} | ${d.tier==='NOT_RUN'?'prepared':'checked'} offline | Apache-2.0${d.synthetic?' | synthetic sample':''}`,578,24,'mute'),
 ];
}

export const cardTitle=d=>`EdgeSutra AI: ${d.model} on ${d.device}: ${d.tier}`;
const palette=theme=>{
 if(!Object.hasOwn(THEMES,theme))throw new EsError('ES-E1006','theme must be light or dark');
 return THEMES[theme];
};

/** 1200x630 SVG. logo is the trusted brand-kit lockup SVG text, or ''. */
export function cardSvg(d,{theme='light',logo=''}={}){
 const c=palette(theme);
 const mark=logo.trim().replace(/<title>[^<]*<\/title>/,'').replace(/^<svg ([^>]*?)width="\d+" height="\d+" /,'<svg $1x="70" y="50" width="332" height="80" ');
 const text=cardLines(d).map(l=>`<text x="${l.x}" y="${l.y}" font-size="${l.size}" fill="${c[l.color]}"${l.bold?' font-weight="700"':''}>${esc(l.text)}</text>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img"><title>${esc(cardTitle(d))}</title><desc>${esc(tierWords(d.tier))}</desc>`
  +`<rect width="1200" height="630" fill="${c.bg}"/><rect x="24" y="24" width="1152" height="582" rx="24" fill="${c.card}" stroke="${c.line}" stroke-width="3"/>`
  +`<rect x="70" y="534" width="1060" height="3" fill="${c.line}"/>${mark}<g font-family="ui-monospace,Consolas,monospace">${text}</g></svg>\n`;
}

export const badgeMessage=d=>`${d.tier}${d.tier==='STATIC_MATCH'||d.tier==='UNKNOWN'?' (static only)':d.tier==='BLOCKED'?' by static check':''}, ${d.device}`;

export function badgeSvg(d){
 const label='edge check',msg=badgeMessage(d),lw=label.length*7+14,mw=msg.length*7+14,w=lw+mw;
 const fill={STATIC_MATCH:'#8a5a00',UNKNOWN:'#8a5a00',BLOCKED:'#b3261e',NOT_RUN:'#5f5f5f'}[d.tier];
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(`${label}: ${msg}`)}"><title>${esc(`${label}: ${msg}`)}</title>`
  +`<rect width="${lw}" height="20" fill="#1F0F0C"/><rect x="${lw}" width="${mw}" height="20" fill="${fill}"/>`
  +`<g fill="#FFFFFF" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11"><text x="7" y="14" textLength="${lw-14}" lengthAdjust="spacingAndGlyphs">${label}</text><text x="${lw+7}" y="14" textLength="${mw-14}" lengthAdjust="spacingAndGlyphs">${esc(msg)}</text></g></svg>\n`;
}

export const badgeMarkdown=(d,file)=>`[![edge check: ${badgeMessage(d)}](${file})](${SITE}16-share-results.html#badge)`;

export const shareText=d=>`${d.model} on ${d.device}: ${d.tier}. ${tierWords(d.tier)} ${d.tier==='NOT_RUN'?'Prepared':'Checked'} offline with EdgeSutra AI${d.version==='unknown'?'':` v${d.version}`}.${d.synthetic?' Synthetic sample input.':''} ${REPO}`;
