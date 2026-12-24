// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {VERSION} from '../../core/version.mjs';
import {EXIT_OK,OUT,result} from '../shared.mjs';

export default {
 name:'doctor',
 summary:'List what this installation can and cannot do',
 usage:'[--out file]',
 options:[OUT],
 examples:['edgesutra doctor --json'],
 exitCodes:EXIT_OK,
 run({options:o}){
  return result(o.out,{tool:'EdgeSutra AI',version:VERSION,runtime:process.version,capabilities:['host-profile','manifest-compatibility','conversion-plan','toy-cpu-benchmark','bench-compare','audit-md-html','report','localhost-server','skill-install','device-gallery'],noKey:true,verifiedIdeActivation:false,nativeOnnxRuntime:false});
 },
};
