#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Headless check: a page dated 61 days before the injected now shows the stale banner.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {whatsNewBody,staleBanner} from '../packages/watch/pages.mjs';

const NOW=process.env.EDGE_WATCH_NOW??'2026-12-24';
const STALE='2026-10-24';

export function fixturePage(now=NOW){
 const watch={schemaVersion:1,generatedAt:STALE,entries:[{id:'onnx:v1.24.0',source:'onnx',kind:'format',name:'ONNX',version:'v1.24.0',date:'2026-12-18',url:'https://github.com/onnx/onnx/releases/tag/v1.24.0',title:'v1.24.0',summary:'v1.24.0'}]};
 const body=whatsNewBody({watch,changelog:[],now,pages:[]});
 return `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Watch fixture</title></head><body>${body}</body></html>`;
}

async function loadPlaywright(){
 try{return await import('playwright');}
 catch{
  try{return await import('playwright-core');}
  catch{
   try{
    const local=pathToFileURL(path.join(path.resolve(import.meta.dirname,'..'),'.github/ci-tools/node_modules/playwright/index.js')).href;
    return await import(local);
   }catch{return null;}
  }
 }
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const html=fixturePage(NOW);
 if(!html.includes('may be out of date')){console.error('fixture page did not render the banner');process.exit(1);}
 const pw=await loadPlaywright();
 if(!pw){console.error('SKIPPED playwright (not installed)');console.log(staleBanner(STALE,NOW));process.exit(process.env.WATCH_UI_REQUIRE==='1'?1:0);}
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-watch-ui-'));
 fs.writeFileSync(path.join(dir,'index.html'),html);
 const server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(fs.readFileSync(path.join(dir,'index.html')));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const {port}=server.address();
 const browser=await pw.chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded'});
  const banner=page.locator('.watch-banner');
  if(await banner.count()!==1)throw new Error('banner missing at 390px');
  if(!(await banner.isVisible()))throw new Error('banner not visible at 390px');
  await page.setViewportSize({width:1440,height:900});
  if(!(await banner.isVisible()))throw new Error('banner not visible at 1440px');
  const shotDir=path.join(process.cwd(),'watch-ui-artifacts');
  fs.mkdirSync(shotDir,{recursive:true});
  await page.screenshot({path:path.join(shotDir,'banner-1440.png'),fullPage:true});
  console.log('watch ui check passed');
 }catch(e){console.error(e.message);process.exitCode=1;}
 finally{await browser.close();server.close();fs.rmSync(dir,{recursive:true,force:true});}
}
