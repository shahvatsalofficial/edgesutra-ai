// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import fs from 'node:fs';
import path from 'node:path';
import {EsError} from '../../core/errors.mjs';
import {readJson,validateHash} from '../../core/util.mjs';
import {markdownReport,htmlReport} from '../../reporting/report.mjs';
import {EXIT_OK,opt,req,writing} from '../shared.mjs';

export default {
 name:'render',
 summary:'Render a verified report as Markdown or HTML',
 usage:'--input <report.json> [--format md|html] --out <file>',
 options:[req('input','file','Report written by this tool'),opt('format','md|html','Output format (default md)'),req('out','file','File to write')],
 examples:['edgesutra render --input audit-report.json --format html --out report.html'],
 exitCodes:EXIT_OK,
 run({options:o}){
  const input=readJson(o.input),format=o.format||'md';
  if(!validateHash(input))throw new EsError('ES-E2006','Report integrity invalid');
  if(!['md','html'].includes(format))throw new EsError('ES-E1006','Format must be md or html');
  let text;
  try{text=format==='md'?markdownReport(input):htmlReport(input);}
  catch(err){throw new EsError('ES-E2009',`Cannot render this report: ${err.message}`);}
  writing(()=>{fs.mkdirSync(path.dirname(path.resolve(o.out)),{recursive:true});fs.writeFileSync(o.out,text,{mode:0o600});});
  return {data:{ok:true,written:o.out,format},text:`Wrote ${o.out}`};
 },
};
