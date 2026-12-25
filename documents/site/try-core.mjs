// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Browser-side report reading for the Try page: size limit, JSON parse, SHA-256 seal check, share summary.
import {summarize} from '../../packages/reporting/share.mjs';

export const MAX_BYTES=2_000_000;
const normalize=v=>Array.isArray(v)?v.map(normalize):v!==null&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])])):v;

/** Reads a report the same way the CLI shares it. Throws an Error with a plain message on any problem. */
export async function readReport(text,cryptoImpl=globalThis.crypto){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_BYTES)throw new Error('The file is larger than 2 MB.');
 let report;try{report=JSON.parse(text);}catch{throw new Error('The file is not valid JSON.');}
 if(!report||typeof report!=='object'||Array.isArray(report))throw new Error('The file is not an EdgeSutra report.');
 const {integrity,...body}=report;
 if(!/^[0-9a-f]{64}$/.test(integrity??''))throw new Error('The report has no SHA-256 seal.');
 const digest=await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(normalize(body))));
 const hex=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(hex!==integrity)throw new Error('The SHA-256 seal does not match. The report was changed after it was written.');
 try{return summarize(report);}
 catch(e){throw new Error(e.code==='ES-E2009'?`${e.message} This report cannot be shared.`:'The report cannot be shared.');}
}
