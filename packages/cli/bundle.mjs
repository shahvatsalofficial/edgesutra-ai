// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Loads a sealed report bundle for sharing, and builds the card files from it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {EsError} from '../core/errors.mjs';
import {readJson,validateHash} from '../core/util.mjs';
import {ROOT} from '../core/version.mjs';
import {cardSvg,cardLines,cardTitle,leakFindings,shareText} from '../reporting/share.mjs';
import {cardPng} from '../reporting/png.mjs';

/** A bundle is an audit directory, or one report file. Tampered reports are refused. */
export function loadBundle(target){
 const file=fs.statSync(target).isDirectory()?path.join(target,'audit-report.json'):target;
 const report=readJson(file);
 if(!validateHash(report))throw new EsError('ES-E2006','Report integrity invalid');
 return report;
}

/** This machine's names, which must never appear on a shared image. */
export function machineTerms(){
 let user='';try{user=os.userInfo().username;}catch{/* no account entry */}
 return [os.hostname(),user];
}

const asset=p=>fs.readFileSync(path.join(ROOT,'assets/brand',p));

/** [[name,content]] for the requested themes plus share.txt. */
export function cardFiles(summary,themes,deny=[]){
 const shown=[cardTitle(summary),...cardLines(summary).map(l=>l.text),shareText(summary)].join('\n');
 const leaks=leakFindings(shown,deny);
 // The names are already filtered by summarize; this second scan covers everything that is drawn.
 if(leaks.length)throw new EsError('ES-E2009',`Refusing to write a card with a possible leak: ${leaks.join(', ')}`);
 return [...themes.flatMap(theme=>[
  [`card-${theme}.svg`,cardSvg(summary,{theme,logo:asset(`svg/logo-horizontal-${theme}.svg`).toString('utf8')})],
  [`card-${theme}.png`,cardPng(summary,{theme,logo:asset(`png/logo-horizontal-${theme}-600.png`)})],
 ]),['share.txt',shareText(summary)+'\n']];
}
