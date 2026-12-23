// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// All terminal output goes through here: JSON/quiet/verbose modes, colour rules, control-character stripping.
const STYLE={bold:'1',red:'31',cyan:'36',dim:'2'};
// Everything that can drive a terminal, except newline and tab.
export const clean=s=>String(s).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'?');

export function colorEnabled(stream,env){
 if(env.NO_COLOR!==undefined&&env.NO_COLOR!=='')return false;
 if(env.TERM==='dumb'||!stream.isTTY)return false;
 // Node knows which Windows consoles accept ANSI.
 return typeof stream.hasColors==='function'&&stream.hasColors();
}

export function createIo({flags,stdout,stderr,env}){
 const painter=stream=>{
  const on=!flags.json&&colorEnabled(stream,env);
  return (style,text)=>on?`\x1b[${STYLE[style]}m${clean(text)}\x1b[0m`:clean(text);
 };
 const line=(stream,text)=>stream.write(text.endsWith('\n')?text:`${text}\n`);
 const json=value=>line(stdout,JSON.stringify(value,null,2));
 function debug(text){if(flags.verbose)line(stderr,clean(`[verbose] ${text}`));}
 function errorText(err){
  const p=painter(stderr);
  return [`${p('red',`EdgeSutra error [${err.code}]:`)} ${p('bold',err.message)}`,
   ...(err.suggestion?[`  Did you mean "${p('cyan',err.suggestion)}"?`]:[]),
   `  Cause: ${clean(err.reason)}`,`  Fix:   ${clean(err.fix)}`,
   p('dim',`  More:  edgesutra explain ${err.code}`)].join('\n');
 }
 function error(err,original){
  if(flags.json)json({ok:false,error:err.toJSON()});else line(stderr,errorText(err));
  if(flags.verbose&&original?.stack)line(stderr,clean(original.stack));
 }
 // result: {data, text?, error?}. text is a string or (paint)=>string; '' prints nothing.
 function emit({data,text,error:failed}){
  if(flags.json)return json(failed?{...data,error:failed.toJSON()}:data);
  if(!flags.quiet){
   const out=typeof text==='function'?text(painter(stdout)):text??JSON.stringify(data,null,2);
   if(out!=='')line(stdout,out);
  }
  if(failed)line(stderr,errorText(failed));
 }
 return {emit,error,debug};
}
