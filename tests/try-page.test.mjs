// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Try page: the browser reads a report exactly as the CLI shares it, offline, under the site CSP.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {readReport} from '../documents/site/try-core.mjs';
import {sealed} from '../packages/core/util.mjs';

const ROOT=path.resolve(import.meta.dirname,'..'),SITE_DIR=path.join(ROOT,'documents/html');
const CLI=path.join(ROOT,'packages/cli/index.mjs');
let dir,report,server,base;
const cli=(...a)=>spawnSync(process.execPath,[CLI,...a],{encoding:'utf8',timeout:60000});

before(()=>{
 dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-try-'));
 const r=cli('audit','--out',dir,'--runs','2','--iterations','2','--inputs','3');assert.equal(r.status,0,r.stderr);
 report=fs.readFileSync(path.join(dir,'audit-report.json'),'utf8');
 if(!fs.existsSync(path.join(SITE_DIR,'try.html')))spawnSync(process.execPath,[path.join(ROOT,'documents/build.mjs')],{encoding:'utf8'});
 const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
 server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1'),file=path.join(SITE_DIR,decodeURIComponent(u.pathname).replace(/^\/+/, '')||'index.html');
  const target=fs.existsSync(file)&&fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
  if(!target.startsWith(SITE_DIR)||!fs.existsSync(target)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':types[path.extname(target)]??'application/octet-stream'});res.end(fs.readFileSync(target));
 });
 return new Promise(ok=>server.listen(0,'127.0.0.1',()=>{base=`http://127.0.0.1:${server.address().port}`;ok();}));
});
after(()=>{server.close();fs.rmSync(dir,{recursive:true,force:true});});

test('browser report reader gives the same tier and verdict as the CLI card command',async()=>{
 const card=JSON.parse(cli('card',dir,'--out',path.join(dir,'card'),'--json').stdout);
 const s=await readReport(report);
 assert.deepEqual([s.tier,s.verdict,s.model,s.device],[card.tier,card.verdict,'toy-dense-model-v1','fictional-arm64-prototype']);
 assert.equal(s.synthetic,true);
});

test('browser report reader refuses bad, large, unsigned and tampered files',async()=>{
 const t={...JSON.parse(report),verdict:'BLOCKED'};
 for(const [text,why] of [['{','not valid JSON'],['[]','not an EdgeSutra report'],[JSON.stringify({...JSON.parse(report),integrity:undefined}),'no SHA-256 seal'],[JSON.stringify(t),'seal does not match'],[JSON.stringify(sealed({kind:'toy-benchmark'})),'cannot be shared'],['x'.repeat(2_000_001),'larger than 2 MB']])
  await assert.rejects(readReport(text),e=>e.message.includes(why),why);
});

async function browser(t){
 let pw;
 for(const from of [ROOT,path.join(ROOT,'.github/ci-tools'),'E:/Ai-Agents/EvalSutra-AI']){try{pw=createRequire(path.join(from,'package.json'))('playwright');break;}catch{/* try next */}}
 if(!pw){t.skip('Playwright is not installed here; the CI browser job runs this check');return null;}
 return pw.chromium.launch();
}

for(const [width,theme] of [[390,'light'],[390,'dark'],[1440,'light'],[1440,'dark']])
 test(`try page works offline at ${width}px in ${theme} theme with axe`,async t=>{
  const b=await browser(t);if(!b)return;
  t.after(()=>b.close());
  const ctx=await b.newContext({viewport:{width,height:900},offline:false});
  await ctx.addInitScript(v=>{try{localStorage.setItem('es-theme',v);}catch{/* ignored */}},theme);
  const page=await ctx.newPage(),requests=[],errors=[];
  page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const resp=await page.goto(`${base}/try/`);
  assert.ok(resp.ok());
  const csp=await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  assert.match(csp,/connect-src 'none'/);assert.ok(!csp.includes('unsafe-inline')&&!csp.includes('unsafe-eval'));
  await ctx.setOffline(true);
  await page.click('#sample');
  await page.waitForSelector('#result:not([hidden])');
  const card=JSON.parse(cli('card',dir,'--out',path.join(dir,`card-${width}-${theme}`),'--json').stdout);
  assert.equal(await page.locator('#facts dd').nth(2).textContent(),card.tier);
  assert.equal(await page.locator('#facts dd').nth(3).textContent(),card.verdict);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
  const geo=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:window.innerWidth,card:document.querySelector('#card svg').getBoundingClientRect().width}));
  assert.ok(geo.scroll<=geo.inner,`sideways scroll ${geo.scroll}>${geo.inner}`);assert.ok(geo.card<=geo.inner);
  await page.setInputFiles('#file',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"kind":"audit-report"}')});
  await page.waitForSelector('#error:not([hidden])');assert.match(await page.locator('#error').textContent(),/seal/);
  let axe=null;
  for(const from of [ROOT,path.join(ROOT,'.github/ci-tools'),'E:/Ai-Agents/EvalSutra-AI','E:/Ai-Agents/RachnaSutra-AI']){try{axe=createRequire(path.join(from,'package.json')).resolve('axe-core/axe.min.js');break;}catch{/* next */}}
  if(axe){
   await ctx.setOffline(false);
   await page.route('**/axe.min.js',route=>route.fulfill({path:axe,contentType:'text/javascript'}));
   await page.addScriptTag({url:`${base}/axe.min.js`});
   const bad=await page.evaluate(async()=>(await window.axe.run(document,{runOnly:['wcag2a','wcag2aa']})).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id));
   assert.deepEqual(bad,[]);
  }
  fs.mkdirSync(path.join(ROOT,'test-results'),{recursive:true});
  await page.screenshot({path:path.join(ROOT,'test-results',`try-${width}-${theme}.png`),fullPage:true});
  assert.deepEqual(errors,[]);
  assert.ok(requests.every(u=>u.startsWith(base)||u.endsWith('/axe.min.js')),requests.join(' '));
 });
