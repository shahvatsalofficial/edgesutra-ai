#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Writes the share-safe result of a report bundle as Markdown, for a CI job summary. Posts nothing.
// Usage: node scripts/action-summary.mjs <bundle> <out.md>
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadBundle,machineTerms} from '../packages/cli/bundle.mjs';
import {SITE,esc,summarize,tierWords} from '../packages/reporting/share.mjs';

const cell=s=>esc(s).replaceAll('|','\\|');

export function summaryMarkdown(s){
 return ['## EdgeSutra AI result card','',`![Result card for ${cell(s.model)} on ${cell(s.device)}](card-light.svg)`,'',
  '| Field | Value |','|---|---|',`| Model | ${cell(s.model)} |`,`| Target device | ${cell(s.device)} |`,`| Evidence tier | ${s.tier} |`,`| Verdict | ${s.verdict} |`,
  `| Tool | EdgeSutra AI v${cell(s.version)} |`,'',`${tierWords(s.tier)} Checked offline. This is not proof that the model runs on the device.`,'',`[What the tiers mean](${SITE}16-share-results.html)`,''].join('\n');
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const [bundle,out]=process.argv.slice(2);
 try{
  if(!bundle||!out)throw new Error('usage: action-summary.mjs <bundle> <out.md>');
  fs.writeFileSync(out,summaryMarkdown(summarize(loadBundle(path.resolve(bundle)),{deny:machineTerms()})));
 }catch(e){console.error(`action-summary: ${e.message}`);process.exitCode=1;}
}
