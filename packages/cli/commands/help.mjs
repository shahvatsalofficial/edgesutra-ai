// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {GLOBAL_OPTIONS} from '../args.mjs';
import {EXIT_OK,unknownCommand} from '../shared.mjs';

const rows=(list,p)=>list.map(([k,v])=>`  ${p('cyan',k.padEnd(28))} ${v}`);
const flag=o=>o.type==='boolean'?`--${o.name}`:`--${o.name} <${o.value}>`;
const globals=p=>[p('bold','Global options:'),...rows(GLOBAL_OPTIONS.map(o=>[`--${o.name}`,o.description]),p)];

function overview(registry){
 return {
  data:{tool:'EdgeSutra AI',commands:registry.commands.map(c=>({name:c.name,summary:c.summary})),exitCodes:{0:'ok',1:'blocked or incompatible',2:'invalid input or tool error'}},
  text:p=>[p('bold','EdgeSutra AI — created by Vatsal Shah'),'','Usage: edgesutra <command> [options]','',p('bold','Commands:'),
   ...rows(registry.commands.map(c=>[c.name,c.summary]),p),'',...globals(p),'',
   'Run "edgesutra help <command>" for options and examples.',
   'Exit codes: 0 ok · 1 blocked/incompatible · 2 invalid input or tool error.',
   'All model compatibility checks use declared manifests. The toy benchmark runs on THIS host CPU only.'].join('\n'),
 };
}

function detail(c){
 const positionals=c.positionals??[];
 return {
  data:{command:c.name,summary:c.summary,usage:`edgesutra ${c.name} ${c.usage??''}`.trim(),options:c.options.map(({name,type,value,required=false,description})=>({name,type,value,required,description})),arguments:positionals,examples:c.examples,exitCodes:c.exitCodes},
  text:p=>[`${p('bold',`edgesutra ${c.name}`)} - ${c.summary}`,'',`${p('bold','Usage:')} edgesutra ${c.name} ${c.usage??''}`.trimEnd(),
   ...(positionals.length?['',p('bold','Arguments:'),...rows(positionals.map(a=>[`<${a.name}>`,a.description]),p)]:[]),
   ...(c.options.length?['',p('bold','Options:'),...rows(c.options.map(o=>[flag(o),o.description+(o.required?' (required)':'')]),p)]:[]),
   '',...globals(p),'',p('bold','Examples:'),...c.examples.map(e=>`  ${e}`),'',p('bold','Exit codes:'),
   ...Object.entries(c.exitCodes).map(([k,v])=>`  ${k}  ${v}`)].join('\n'),
 };
}

export default {
 name:'help',
 summary:'Show all commands, or one command with examples',
 usage:'[command]',
 options:[],
 positionals:[{name:'command',required:false,description:'Command to describe'}],
 examples:['edgesutra help audit'],
 exitCodes:EXIT_OK,
 run({args:[name],registry}){
  if(name===undefined)return overview(registry);
  const command=registry.find(name);
  if(!command)throw unknownCommand(registry,name);
  return detail(command);
 },
};
