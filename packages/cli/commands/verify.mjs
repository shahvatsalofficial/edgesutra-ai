// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {EsError} from '../../core/errors.mjs';
import {readJson,validateHash} from '../../core/util.mjs';
import {EXIT_OK,req} from '../shared.mjs';

export default {
 name:'verify',
 summary:'Recompute the SHA-256 integrity field of a report',
 usage:'--input <report.json>',
 options:[req('input','file','Report written by this tool')],
 examples:['edgesutra verify --input audit-report.json'],
 exitCodes:{...EXIT_OK,2:'Integrity failed, invalid input or tool error'},
 run({options:o}){
  const body=readJson(o.input),verified=validateHash(body),data={verified,kind:body?.kind||'unknown'};
  return {data,text:JSON.stringify(data),exitCode:verified?0:2,error:verified?undefined:new EsError('ES-E2006','Report integrity invalid')};
 },
};
