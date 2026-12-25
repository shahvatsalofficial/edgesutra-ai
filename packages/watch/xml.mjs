// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Strict, bounded XML reader for hostile Atom feeds. No DTD, no custom entities, no processing of markup inside text.

const PREDEF={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
const NAME=/^[A-Za-z_][\w:.-]*/;

export class XmlError extends Error{constructor(message){super(message);this.name='XmlError';}}

const fail=m=>{throw new XmlError(m);};

export function decodeEntities(s){
 if(typeof s!=='string')fail('entity input');
 if(/&(?!(#x[0-9A-Fa-f]{1,6}|#\d{1,7}|[A-Za-z][A-Za-z0-9]{1,31});)/.test(s))fail('bare ampersand');
 return s.replace(/&(#x[0-9A-Fa-f]{1,6}|#\d{1,7}|[A-Za-z][A-Za-z0-9]{1,31});/g,(m,body)=>{
  if(body[0]==='#'){
   const n=body[1]==='x'||body[1]==='X'?parseInt(body.slice(2),16):parseInt(body.slice(1),10);
   if(!Number.isFinite(n)||n<1||n>0x10FFFF||(n>=0xD800&&n<=0xDFFF))fail('invalid character reference');
   return String.fromCodePoint(n);
  }
  if(!(body in PREDEF))fail('unknown entity');
  return PREDEF[body];
 });
}


function parseAttrs(raw){
 const attrs={};let i=0;const s=raw.trim();
 while(i<s.length){
  while(i<s.length&&/\s/.test(s[i]))i++;
  if(i>=s.length)break;
  const nm=s.slice(i).match(NAME);if(!nm)fail('bad attribute name');
  const name=nm[0];i+=name.length;
  while(i<s.length&&/\s/.test(s[i]))i++;
  if(s[i]!=='=')fail('attribute missing value');
  i++;while(i<s.length&&/\s/.test(s[i]))i++;
  const q=s[i];if(q!=='"'&&q!=="'")fail('unquoted attribute');
  i++;const end=s.indexOf(q,i);if(end<0)fail('unterminated attribute');
  attrs[name]=decodeEntities(s.slice(i,end));i=end+1;
 }
 return attrs;
}

/** Parse a document into a tree of {name,attrs,children,text}. Rejects DTD, oversized input and deep trees. */
export function parseXml(input,{maxBytes=1_500_000,maxDepth=32,maxNodes=20_000}={}){
 if(typeof input!=='string')fail('xml must be a string');
 if(Buffer.byteLength(input,'utf8')>maxBytes)fail('xml exceeds size limit');
 if(/<!DOCTYPE/i.test(input)||/<!ENTITY/i.test(input)||/<!\[CDATA\[/.test(input))fail('DTD, entities and CDATA are refused');
 const root={name:'#document',attrs:{},children:[],text:''};
 const stack=[root];let i=0,nodes=0;
 const peek=()=>stack[stack.length-1];
 while(i<input.length){
  if(input[i]!=='<'){
   const n=input.indexOf('<',i);const chunk=input.slice(i,n<0?input.length:n);
   peek().text+=decodeEntities(chunk);i=n<0?input.length:n;continue;
  }
  if(input.startsWith('<!--',i)){const end=input.indexOf('-->',i+4);if(end<0)fail('unterminated comment');i=end+3;continue;}
  if(input.startsWith('<?',i)){const end=input.indexOf('?>',i+2);if(end<0)fail('unterminated processing instruction');i=end+2;continue;}
  if(input.startsWith('</',i)){
   const end=input.indexOf('>',i+2);if(end<0)fail('unterminated close tag');
   const name=input.slice(i+2,end).trim();
   if(stack.length<2||peek().name!==name)fail('mismatched close tag');
   stack.pop();i=end+1;continue;
  }
  const end=findTagEnd(input,i+1);if(end<0)fail('unterminated open tag');
  let raw=input.slice(i+1,end);const self=raw.endsWith('/');if(self)raw=raw.slice(0,-1);
  const nm=raw.match(NAME);if(!nm)fail('bad tag name');
  const name=nm[0];
  if(++nodes>maxNodes)fail('too many xml nodes');
  const node={name,attrs:parseAttrs(raw.slice(name.length)),children:[],text:''};
  peek().children.push(node);
  if(!self){if(stack.length>=maxDepth)fail('xml too deep');stack.push(node);}
  i=end+1;
 }
 if(stack.length!==1)fail('unclosed tag');
 return root;
}

function findTagEnd(s,start){
 let q=null;
 for(let i=start;i<s.length;i++){
  const c=s[i];
  if(q){if(c===q)q=null;continue;}
  if(c==='"'||c==="'"){q=c;continue;}
  if(c==='>')return i;
 }
 return -1;
}

export const localName=n=>n.includes(':')?n.slice(n.indexOf(':')+1):n;
export const childrenNamed=(node,name)=>node.children.filter(c=>localName(c.name)===name);
export const childNamed=(node,name)=>childrenNamed(node,name)[0]??null;
export const textOf=node=>(node?.text??'').replace(/\s+/g,' ').trim();

export function escapeXml(s){
 return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
}
