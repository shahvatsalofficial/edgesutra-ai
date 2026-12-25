// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {EsError} from '../../core/errors.mjs';
import {EXIT_OK} from '../shared.mjs';
import {COMPLETION_SHELLS,completionScript} from '../completions.mjs';
import {suggest} from '../suggest.mjs';

export default {
 name:'completion',
 summary:'Print a PowerShell, bash or zsh completion script built from the command registry',
 usage:'<powershell|bash|zsh>',
 options:[],
 positionals:[{name:'shell',required:true,description:'powershell, bash or zsh'}],
 examples:['edgesutra completion powershell','edgesutra completion bash'],
 exitCodes:EXIT_OK,
 run({args:[shell],registry}){
  if(!COMPLETION_SHELLS.includes(shell))throw new EsError('ES-E3011',`Unsupported completion shell: ${shell}`,{suggestion:suggest(shell,COMPLETION_SHELLS)});
  const script=completionScript(shell,registry);
  return {data:{shell,script},text:script};
 },
};
