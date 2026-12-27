// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {ERRORS,EsError,errorInfo} from '../../core/errors.mjs';
import {RULES} from '../../core/rules.mjs';
import {EXIT_OK} from '../shared.mjs';
import {suggest} from '../suggest.mjs';

const ids=()=>[...Object.keys(RULES),...ERRORS.map(e=>e.code)];

function lookup(id){
 if(Object.hasOwn(RULES,id)){const {severity,title,means,why,fix,notProven}=RULES[id];return {id,type:'finding',severity,title,means,why,fix,notProven};}
 const e=errorInfo(id);
 if(e)return {id,type:'error',title:e.title,means:e.cause,why:'The command stopped with exit code 2 instead of producing a result.',fix:e.fix,
  notProven:'An error says nothing about whether your model works on your device.'};
}

export default {
 name:'explain',
 summary:'Explain a finding id (ES-COMPAT-OPERATORS) or an error code (ES-E1001)',
 usage:'[id]',
 options:[],
 positionals:[{name:'id',required:false,description:'Finding id or error code; omit to list all'}],
 examples:['edgesutra explain ES-COMPAT-OPERATORS','edgesutra explain ES-E2004'],
 exitCodes:EXIT_OK,
 run({args:[raw]}){
  if(raw===undefined){
   const topics=ids().map(id=>({id,title:lookup(id).title}));
   return {data:{topics},text:p=>topics.map(t=>`${p('cyan',t.id.padEnd(34))} ${t.title}`).join('\n')};
  }
  const id=raw.toUpperCase(),found=lookup(id);
  if(!found)throw new EsError('ES-E1008',`No explanation for: ${raw}`,{suggestion:suggest(id,ids())});
  const sections=[['What it means',found.means],['Why it matters',found.why],['How to fix it',found.fix],['What is NOT proven',found.notProven]];
  return {data:found,text:p=>[`${p('bold',id)} (${found.severity??'error'}) ${found.title}`,...sections.map(([h,t])=>`\n${p('bold',h)}\n  ${t}`)].join('\n')};
 },
};
