// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Metadata and helpers shared by command modules.
import {EsError} from '../core/errors.mjs';
import {writeJson} from '../core/util.mjs';
import {suggest} from './suggest.mjs';

export const opt=(name,value,description,extra={})=>({name,type:'string',value,description,...extra});
export const req=(name,value,description)=>opt(name,value,description,{required:true});
export const OUT=opt('out','file','Write the JSON result to this file instead of printing it');
export const MANIFESTS=[req('model','file','Model manifest (JSON)'),req('device','file','Device manifest (JSON)'),req('runtime','file','Runtime capability manifest (JSON)')];
export const BENCH=[opt('runs','n','Timed runs, 2..100'),opt('iterations','n','Iterations per run, 1..10000'),opt('inputs','n','Synthetic inputs, 2..100')];
export const EXIT_OK={0:'Success',2:'Invalid input or tool error'};

export const num=(value,fallback)=>value===undefined?fallback:Number(value);

// Turns any failure while writing into ES-E2008.
export function writing(fn){
 try{return fn();}
 catch(err){throw new EsError('ES-E2008',err.message);}
}

export const unknownCommand=(registry,name)=>
 new EsError('ES-E1001',`Unknown command: ${name}`,{suggestion:suggest(name,registry.commands.map(c=>c.name))});

// Data goes to --out when given, otherwise to stdout.
export function result(out,data){
 if(!out)return {data};
 writing(()=>writeJson(out,data));
 return {data:{ok:true,written:out},text:''};
}
