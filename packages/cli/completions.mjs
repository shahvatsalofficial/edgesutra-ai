// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Completion scripts generated from the command registry so a later command is covered automatically.
import {GLOBAL_OPTIONS} from './args.mjs';
import {EsError} from '../core/errors.mjs';

export const COMPLETION_SHELLS=Object.freeze(['powershell','bash','zsh']);

const NAME=/^[a-z][a-z0-9-]*$/;

export function parseCompletion(registry){
 if(!registry||!Array.isArray(registry.commands))throw new EsError('ES-E9999','Completion needs the command registry');
 const commands=registry.commands.map(c=>{
  if(!NAME.test(c.name))throw new EsError('ES-E9999',`Unsafe command name: ${c.name}`);
  const flags=[...GLOBAL_OPTIONS.map(o=>`--${o.name}`),...(c.options??[]).map(o=>`--${o.name}`)];
  const positionals=(c.positionals??[]).map(p=>p.name);
  return {name:c.name,aliases:[...(c.aliases??[])].filter(a=>a.startsWith('--')||NAME.test(a)),flags,positionals};
 });
 return {commands,names:commands.map(c=>c.name)};
}

function words(list){return list.map(x=>`'${String(x).replaceAll("'","''")}'`).join(',');}

function bash(spec){
 const cases=spec.commands.map(c=>{
  const opts=c.flags.join(' ');
  return `    ${c.name}) COMPREPLY=( $(compgen -W "${opts}" -- "$cur") ) ;;`;
 }).join('\n');
 return `# edgesutra completion bash. Generated from the command registry. Do not edit by hand.
_edgesutra() {
  local cur cmd
  COMPREPLY=()
  cur="\${COMP_WORDS[COMP_CWORD]}"
  if [[ \${COMP_CWORD} -eq 1 ]]; then
    COMPREPLY=( $(compgen -W "${spec.names.join(' ')}" -- "$cur") )
    return 0
  fi
  cmd="\${COMP_WORDS[1]}"
  case "$cmd" in
${cases}
    completion) COMPREPLY=( $(compgen -W "${COMPLETION_SHELLS.join(' ')}" -- "$cur") ) ;;
  esac
  return 0
}
complete -F _edgesutra edgesutra edgesutra-ai
`;
}

function zsh(spec){
 const cases=spec.commands.map(c=>{
  const opts=c.flags.map(f=>`'${f}'`).join(' ');
  return `    ${c.name}) opts=(${opts}) ;;`;
 }).join('\n');
 return `#compdef edgesutra edgesutra-ai
# edgesutra completion zsh. Generated from the command registry. Do not edit by hand.
_edgesutra() {
  local -a cmds opts
  cmds=(${spec.names.join(' ')})
  if (( CURRENT == 2 )); then
    _describe 'command' cmds
    return
  fi
  case "\${words[2]}" in
${cases}
    completion) opts=(${COMPLETION_SHELLS.join(' ')}) ;;
  esac
  _describe 'option' opts
}
compdef _edgesutra edgesutra edgesutra-ai
`;
}

function powershell(spec){
 const map=spec.commands.map(c=>`    '${c.name}' = @(${words(c.flags)})`).join('\n');
 return `# edgesutra completion powershell. Generated from the command registry. Do not edit by hand.
Register-ArgumentCompleter -Native -CommandName @('edgesutra','edgesutra-ai') -ScriptBlock {
  param($wordToComplete, $commandAst, $cursorPosition)
  $commands = @(${words(spec.names)})
  $flags = @{
${map}
  }
  $shells = @(${words(COMPLETION_SHELLS)})
  $tokens = @($commandAst.CommandElements | ForEach-Object { $_.ToString() })
  if ($tokens.Count -le 2 -and $wordToComplete -notlike '-*') {
    $commands | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object {
      [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_)
    }
    return
  }
  $cmd = $tokens[1]
  $list = @()
  if ($flags.ContainsKey($cmd)) { $list = @($flags[$cmd]) }
  if ($cmd -eq 'completion') { $list = @($list + $shells) }
  $list | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object {
    $kind = if ($_ -like '-*') { 'ParameterName' } else { 'ParameterValue' }
    [System.Management.Automation.CompletionResult]::new($_, $_, $kind, $_)
  }
}
`;
}

export function completionScript(shell,registry){
 if(!COMPLETION_SHELLS.includes(shell))throw new EsError('ES-E3011',`Unsupported completion shell: ${shell}`);
 const spec=parseCompletion(registry);
 if(shell==='bash')return bash(spec);
 if(shell==='zsh')return zsh(spec);
 return powershell(spec);
}
