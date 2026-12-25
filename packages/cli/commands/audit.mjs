// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import fs from 'node:fs';
import path from 'node:path';
import {runAudit} from '../../core/audit.mjs';
import {sha256} from '../../core/util.mjs';
import {markdownReport,htmlReport} from '../../reporting/report.mjs';
import {BENCH,num,opt,req,writing} from '../shared.mjs';

export default {
 name:'audit',
 summary:'Write a full report bundle (JSON, Markdown, HTML, checksums) with a verdict',
 usage:'--out <directory> [--model f --device f --runtime f | --onnx model.onnx]',
 options:[req('out','directory','Directory for the report bundle'),opt('model','file','Model manifest (JSON)'),opt('device','file','Device manifest (JSON)'),opt('runtime','file','Runtime capability manifest (JSON)'),opt('onnx','file','Real ONNX file to inspect instead of a model manifest'),...BENCH],
 examples:['edgesutra audit --out ./edge-audit','edgesutra audit --out ./edge-audit --onnx model.onnx --json'],
 exitCodes:{0:'Report written; verdict REVIEW_REQUIRED',1:'Report written; verdict BLOCKED',2:'Invalid input or tool error'},
 async run({options:o}){
  const dir=path.resolve(o.out);
  const {summary,artifacts}=await runAudit({model:o.model,device:o.device,runtime:o.runtime,onnx:o.onnx,bench:{runs:num(o.runs,5),iterations:num(o.iterations,60),inputs:num(o.inputs,16)}});
  writing(()=>{
   fs.mkdirSync(dir,{recursive:true});
   const sums=[];
   const put=(name,text)=>{fs.writeFileSync(path.join(dir,name),text,{mode:0o600});sums.push(`${sha256(Buffer.from(text))}  ${name}`);};
   for(const [name,a] of Object.entries(artifacts))put(name,JSON.stringify(a,null,2)+'\n');
   put('audit-report.json',JSON.stringify(summary,null,2)+'\n');
   put('audit-report.md',markdownReport(summary));
   put('audit-report.html',htmlReport(summary));
   fs.writeFileSync(path.join(dir,'SHA256SUMS.txt'),sums.join('\n')+'\n',{mode:0o600});
  });
  return {
   data:{verdict:summary.verdict,compatibility:summary.compatibilityStatus,outputDirectory:dir,files:[...Object.keys(artifacts),'audit-report.json','audit-report.md','audit-report.html','SHA256SUMS.txt']},
   exitCode:summary.verdict==='BLOCKED'?1:0,
  };
 },
};
