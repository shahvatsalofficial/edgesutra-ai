// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {isDate,listGallery,TODAY} from '../../core/devices.mjs';
import {EsError} from '../../core/errors.mjs';
import {EXIT_OK,opt,OUT,result} from '../shared.mjs';

export default {
 name:'devices',
 summary:'List the examples gallery: vendor-declared devices with provenance, never probed',
 usage:'[--id name] [--today YYYY-MM-DD] [--out file]',
 options:[opt('id','name','Show one gallery device'),opt('today','YYYY-MM-DD','Date used for the 18-month freshness check'),OUT],
 examples:['edgesutra devices --json','edgesutra devices --id raspberry-pi-5'],
 exitCodes:{...EXIT_OK,2:'Unknown device, invalid gallery or tool error'},
 run({options:o}){
  if(o.today!==undefined&&!isDate(o.today))throw new EsError('ES-E2010','--today must be YYYY-MM-DD');
  const today=o.today??TODAY;
  const devices=listGallery({today});
  if(o.id){
   const one=devices.find(d=>d.name===o.id);
   if(!one)throw new EsError('ES-E2010',`Unknown gallery device: ${o.id}`);
   return result(o.out,one);
  }
  return result(o.out,{kind:'device-gallery',today,count:devices.length,devices:devices.map(d=>({name:d.name,title:d.title,sourceTag:d.sourceTag,availableMemoryMB:d.availableMemoryMB,memoryLabel:d.memoryLabel,verdict:d.verdict,compatibilityStatus:d.compatibilityStatus,deviceExecution:d.deviceExecution,stale:d.stale,specSheet:d.specSheet.url}))});
 },
};
