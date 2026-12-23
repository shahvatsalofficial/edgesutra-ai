// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {checkCompatibility} from '../../core/compat.mjs';
import {makePlan} from '../../core/plan.mjs';
import {readJson} from '../../core/util.mjs';
import {EXIT_OK,MANIFESTS,OUT,opt,result} from '../shared.mjs';

export default {
 name:'plan',
 summary:'Write a non-executing conversion plan with manifest fingerprints',
 usage:'--model <file> --device <file> --runtime <file> [--precision int8|float16] [--out file]',
 options:[...MANIFESTS,opt('precision','int8|float16','Proposed target precision (default int8)'),OUT],
 examples:['edgesutra plan --model model.json --device device.json --runtime runtime.json --precision float16'],
 exitCodes:EXIT_OK,
 run({options:o}){
  const model=readJson(o.model),device=readJson(o.device),runtime=readJson(o.runtime);
  return result(o.out,makePlan(model,device,runtime,checkCompatibility(model,device,runtime),{targetPrecision:o.precision||'int8'}));
 },
};
