// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
import fs from 'node:fs';
import path from 'node:path';
import {EsError} from '../../core/errors.mjs';
import {summarize} from '../../reporting/share.mjs';
import {cardFiles,loadBundle,machineTerms} from '../bundle.mjs';
import {EXIT_OK,opt,writing} from '../shared.mjs';

export default {
 name:'card',
 summary:'Make a share-safe 1200x630 result card (SVG and PNG) from a report bundle',
 usage:'<bundle> [--out directory] [--theme light|dark|both] [--name text] [--device-name text]',
 options:[opt('out','directory','Where to write the card files (default edgesutra-card)'),opt('theme','light|dark|both','Colour theme (default both)'),opt('name','text','Model name to show'),opt('device-name','text','Device name to show')],
 positionals:[{name:'bundle',required:true,description:'Audit output directory, or one report JSON file'}],
 examples:['edgesutra card ./edge-audit','edgesutra card ./edge-audit --theme dark --device-name Raspberry-Pi-5'],
 exitCodes:EXIT_OK,
 run({options:o,args:[bundle]}){
  const theme=o.theme??'both';
  if(!['light','dark','both'].includes(theme))throw new EsError('ES-E1006','theme must be light, dark or both');
  const deny=machineTerms();
  const s=summarize(loadBundle(bundle),{model:o.name,device:o['device-name'],deny});
  const files=cardFiles(s,theme==='both'?['light','dark']:[theme],deny),dir=o.out??'edgesutra-card';
  writing(()=>{fs.mkdirSync(dir,{recursive:true});for(const [name,content] of files)fs.writeFileSync(path.join(dir,name),content);});
  const note=s.redacted.length?`\nReplaced an unsafe ${s.redacted.join(' and ')} name; use --name or --device-name to set one.`:'';
  return {data:{ok:true,written:dir,files:files.map(f=>f[0]),tier:s.tier,verdict:s.verdict,redacted:s.redacted},text:`Wrote ${files.length} files to ${dir} (${s.tier}, ${s.verdict})${note}`};
 },
};
