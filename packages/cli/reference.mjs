// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// CLI reference built from command, error and rule metadata. Used by docs/CLI.md and the Pages site.
import {ERRORS} from '../core/errors.mjs';
import {RULES} from '../core/rules.mjs';
import {GLOBAL_OPTIONS} from './args.mjs';
import {commands} from './registry.mjs';

const cell=s=>String(s).replaceAll('|','\\|');
const table=(head,rows)=>[`| ${head.join(' | ')} |`,`|${head.map(()=>'---').join('|')}|`,...rows.map(r=>`| ${r.map(cell).join(' | ')} |`)].join('\n');

export function referenceMarkdown(){
 const command=c=>[`### ${c.name}`,'',`${c.summary}.`,'','```text',`edgesutra ${c.name} ${c.usage??''}`.trimEnd(),'```','',
  ...(c.options.length?[table(['Option','Required','Meaning'],c.options.map(o=>[`\`--${o.name}${o.type==='boolean'?'':` <${o.value}>`}\``,o.required?'yes':'no',o.description])),'']:[]),
  'Examples:','','```bash',...c.examples,'```'].join('\n');
 const codes=[0,1,2];
 return ['## Global options','',table(['Option','Meaning'],GLOBAL_OPTIONS.map(o=>[`\`--${o.name}\``,o.description])),'',
  'Colour is used only on a terminal that supports it. Set `NO_COLOR` to any non-empty value to turn it off. Piped output never contains ANSI codes and there are no spinners.','',
  '## Exit codes','','`0` ok, `1` blocked or incompatible, `2` invalid input or tool error. A dash means the command never returns that code.','',
  table(['Command',...codes.map(String)],commands.map(c=>[`\`${c.name}\``,...codes.map(n=>c.exitCodes[n]??'-')])),'',
  '## JSON output','',
  'With `--json`, stdout holds exactly one JSON object. Commands that produce a report print the report itself; with `--out` they print `{"ok": true, "written": "<file>"}`. A failure prints `{"ok": false, "error": {"code", "message", "cause", "fix"}}`, plus `suggestion` for likely typos. A failed `verify` prints its result with the same `error` object.','',
  '## Commands','',commands.map(command).join('\n\n'),'',
  '## Error codes','','Codes are stable: they are never renumbered or reused.','',
  table(['Code','Title','Cause','Fix'],ERRORS.map(e=>[`\`${e.code}\``,e.title,e.cause,e.fix])),'',
  '## Finding ids','','Run `edgesutra explain <id>` for why it matters, how to fix it and what is not proven.','',
  table(['Id','Severity','Meaning'],Object.entries(RULES).map(([id,r])=>[`\`${id}\``,r.severity,r.means])),
 ].join('\n');
}
