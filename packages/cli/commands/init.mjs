// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {EXIT_OK,opt} from '../shared.mjs';
import {runInit} from '../init.mjs';

const flag=(name,description)=>({name,type:'boolean',description});

export default {
 name:'init',
 summary:'Scaffold manifests, a config file and an optional CI workflow from six questions or flags',
 usage:'[--yes --model file] [--dir directory] [--device-class low-end|sbc|phone|desktop] [--runtime toy-js|onnx-cpu-declared] [--precision int8|float16|float32] [--budget-memory n] [--budget-latency n] [--ci yes|no] [--force] [--dry-run]',
 options:[
  opt('dir','directory','Project directory to write into (default .)'),
  opt('model','file','Model ONNX file or JSON manifest'),
  opt('device-class','low-end|sbc|phone|desktop','Declared device class'),
  opt('runtime','toy-js|onnx-cpu-declared','Declared runtime id'),
  opt('precision','int8|float16|float32','Precision goal'),
  opt('budget-memory','n','Memory budget in MB'),
  opt('budget-latency','n','Optional latency budget in milliseconds'),
  opt('ci','yes|no','Write a GitHub Actions workflow when yes'),
  flag('yes','Non-interactive: use flags and defaults, do not prompt'),
  flag('force','Overwrite files that already exist'),
  flag('dry-run','Print every file that would be written and write nothing'),
 ],
 examples:['edgesutra init --yes --model model.json --dir .','edgesutra init --yes --model model.onnx --dry-run'],
 exitCodes:{...EXIT_OK,0:'Files written, or dry-run listed them'},
 async run(ctx){return runInit(ctx);},
};
