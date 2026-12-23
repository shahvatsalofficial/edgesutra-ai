// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {checkCompatibility} from '../../core/compat.mjs';
import {readJson} from '../../core/util.mjs';
import {MANIFESTS,OUT,result} from '../shared.mjs';

export default {
 name:'check',
 summary:'Static model, device and runtime contract check',
 usage:'--model <file> --device <file> --runtime <file> [--out file]',
 options:[...MANIFESTS,OUT],
 examples:['edgesutra check --model model.json --device device.json --runtime runtime.json'],
 exitCodes:{0:'No failed check (STATICALLY_COMPATIBLE or REQUIRES_VERIFICATION)',1:'INCOMPATIBLE',2:'Invalid input or tool error'},
 run({options:o}){
  const report=checkCompatibility(readJson(o.model),readJson(o.device),readJson(o.runtime));
  return {...result(o.out,report),exitCode:report.status==='INCOMPATIBLE'?1:0};
 },
};
