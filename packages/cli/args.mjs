// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Small zero-dependency argument parser driven by each command's metadata.
import {EsError} from '../core/errors.mjs';
import {suggest} from './suggest.mjs';

export const GLOBAL_OPTIONS=Object.freeze([
 {name:'json',description:'Print exactly one JSON object, errors included'},
 {name:'quiet',description:'Print nothing on success; the exit code is the result (--json still prints)'},
 {name:'verbose',description:'Add diagnostics on stderr, including error stack traces'},
 {name:'help',description:'Show help for the command (also -h)'},
]);

export function splitGlobals(argv){
 const flags={json:false,quiet:false,verbose:false,help:false},rest=[];
 for(const token of argv){
  const name=token==='-h'?'help':token.startsWith('--')?token.slice(2):'';
  if(Object.hasOwn(flags,name))flags[name]=true;else rest.push(token);
 }
 return {flags,rest};
}

export function parseArgs(command,tokens){
 const specs=command.options,positionals=command.positionals??[],options={},args=[];
 for(let i=0;i<tokens.length;i++){
  const token=tokens[i];
  if(token.startsWith('-')&&token.length>1){
   const spec=specs.find(o=>`--${o.name}`===token);
   if(!spec){
    const near=suggest(token,specs.map(o=>`--${o.name}`));
    throw new EsError('ES-E1002',`Unknown option for ${command.name}: ${token}`,{suggestion:near});
   }
   if(spec.type==='boolean'){options[spec.name]=true;continue;}
   const value=tokens[i+1];
   if(value===undefined||value===''||value.startsWith('--'))throw new EsError('ES-E1004',`Missing value for ${token}`);
   options[spec.name]=value;i++;
  }else{
   if(args.length>=positionals.length)throw new EsError('ES-E1003',`Unexpected argument: ${token}`);
   args.push(token);
  }
 }
 for(const o of specs)if(o.required&&options[o.name]===undefined)throw new EsError('ES-E1005',`Missing --${o.name}`);
 positionals.forEach((p,i)=>{if(p.required&&args[i]===undefined)throw new EsError('ES-E1005',`Missing <${p.name}>`);});
 return {options,args};
}
