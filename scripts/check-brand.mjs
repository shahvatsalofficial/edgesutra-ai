#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Brand gate: safe SVGs, required files, pages that reference them, AA theme colours. Exit 1 on any problem.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {contrast,walk} from '../documents/site/brand.mjs';

const REQUIRED=['assets/brand/README.md','assets/brand/brand-tokens.css','assets/brand/brand-tokens.json','assets/brand/brand-kit.html','assets/brand/favicon.ico',
 ...['logo-horizontal-light','logo-horizontal-dark','logo-mark','favicon'].map(n=>`assets/brand/svg/${n}.svg`),
 ...['favicon.svg','favicon.ico','apple-touch-icon.png','icon-192.png','icon-512.png','icon-512-maskable.png','social-card.png','site.webmanifest','brand/index.html','brand/edgesutra-ai-brand.zip','try/index.html','gallery/index.html','results/index.html'].map(n=>`documents/html/${n}`)];
const UNSAFE=[[/<script[\s>/]/i,'script element'],[/<foreignObject/i,'foreignObject'],[/\son[a-z]+\s*=/i,'event handler'],[/<!ENTITY/i,'entity declaration'],[/@import/i,'CSS import'],[/(?:href|src)\s*=\s*(?!["']#)/i,'external reference'],[/url\(\s*(?!["']?#)/i,'external url()']];
const HEAD=[[/<link rel="icon" type="image\/svg\+xml" href="(\.\.\/)?favicon\.svg">/,'favicon.svg link'],[/<link rel="icon" href="(\.\.\/)?favicon\.ico"/,'favicon.ico link'],[/<link rel="apple-touch-icon" href="(\.\.\/)?apple-touch-icon\.png">/,'apple-touch-icon link'],[/<link rel="manifest" href="(\.\.\/)?site\.webmanifest">/,'manifest link'],[/property="og:image" content="https:\/\/[^"]+\/social-card\.png"/,'og:image'],[/name="twitter:card" content="summary_large_image"/,'twitter:card'],[/name="twitter:image" content="https:\/\/[^"]+\/social-card\.png"/,'twitter:image'],[/<header class="nav">(?:(?!<\/header>).)*class="es-logo"/s,'header logo'],[/<footer class="site">(?:(?!<\/footer>).)*class="es-logo"/s,'footer logo']];
const PAIRS=['text','muted','brand'].flatMap(f=>['bg','soft','surface'].map(b=>[f,b])).concat([['brand','brand-soft'],['on-brand','brand'],['on-brand','brand-2']]);

/** Returns a list of problems; an empty list means the tree passes. */
export function checkBrand(root){
 const problems=[],at=p=>path.join(root,p),read=p=>fs.existsSync(at(p))?fs.readFileSync(at(p),'utf8'):'';
 for(const f of REQUIRED)if(!fs.existsSync(at(f)))problems.push(`${f}: missing`);
 for(const top of ['assets/brand','documents/html'])if(fs.existsSync(at(top)))for(const f of walk(at(top)).filter(n=>n.endsWith('.svg'))){const s=read(`${top}/${f}`);for(const [re,why] of UNSAFE)if(re.test(s))problems.push(`${top}/${f}: ${why}`);}
 const site=at('documents/html');
 if(fs.existsSync(site))for(const f of walk(site).filter(n=>n.endsWith('.html')&&!n.startsWith('samples/audit/')&&!/^readiness\/[^/]+\//.test(n))){const h=read(`documents/html/${f}`);for(const [re,what] of HEAD)if(!re.test(h))problems.push(`documents/html/${f}: missing ${what}`);}
 const manifest=read('documents/html/site.webmanifest');
 if(manifest)for(const {src} of JSON.parse(manifest).icons)if(!fs.existsSync(at(`documents/html/${src}`)))problems.push(`site.webmanifest: missing icon ${src}`);
 const readme=read('README.md');
 for(const v of ['dark','light'])if(!new RegExp(`<picture>(?:(?!</picture>).)*https://raw\\.githubusercontent\\.com/[^"]+/logo-horizontal-${v}\\.svg`,'s').test(readme))problems.push(`README.md: <picture> lacks absolute ${v} logo`);
 const css=read('documents/site/site.css');
 for(const theme of ['light','dark']){
  const block=css.match(new RegExp(`\\[data-theme=${theme}\\]\\{([^}]*)\\}`))?.[1]??'';
  const vars=Object.fromEntries([...block.matchAll(/--([\w-]+):(#[0-9a-fA-F]{6})\b/g)].map(m=>[m[1],m[2]]));
  for(const [f,b] of PAIRS){
   if(!vars[f]||!vars[b])problems.push(`site.css ${theme}: --${vars[f]?b:f} is not a #rrggbb colour`);
   else if(contrast(vars[f],vars[b])<4.5)problems.push(`site.css ${theme}: --${f} on --${b} is ${contrast(vars[f],vars[b]).toFixed(2)}:1, below 4.5:1`);
  }
 }
 return problems;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const problems=checkBrand(path.resolve(process.argv[2]??path.join(import.meta.dirname,'..')));
 if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}else console.log('brand check passed');
}
