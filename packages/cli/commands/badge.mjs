// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
import fs from 'node:fs';
import path from 'node:path';
import {summarize,badgeSvg,badgeMessage,badgeMarkdown} from '../../reporting/share.mjs';
import {loadBundle,machineTerms} from '../bundle.mjs';
import {EXIT_OK,opt,writing} from '../shared.mjs';

export default {
 name:'badge',
 summary:'Write a static README badge that states the evidence tier of an audited model',
 usage:'<bundle> [--out file] [--device-name text]',
 options:[opt('out','file','SVG file to write (default edge-badge.svg)'),opt('device-name','text','Device name to show')],
 positionals:[{name:'bundle',required:true,description:'Audit output directory, or one report JSON file'}],
 examples:['edgesutra badge ./edge-audit --device-name Raspberry-Pi-5'],
 exitCodes:EXIT_OK,
 run({options:o,args:[bundle]}){
  const s=summarize(loadBundle(bundle),{device:o['device-name'],deny:machineTerms()}),out=o.out??'edge-badge.svg';
  writing(()=>{fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,badgeSvg(s));});
  const markdown=badgeMarkdown(s,path.basename(out).replaceAll(' ','%20').replaceAll('(','%28').replaceAll(')','%29'));
  return {data:{ok:true,written:out,tier:s.tier,message:badgeMessage(s),markdown},text:`Wrote ${out}\n${markdown}`};
 },
};
