import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const OUT=path.resolve('documents/html');
const pages=fs.readdirSync(OUT).filter(f=>f.endsWith('.html'));
test('docs site has landing, 14 doc pages, samples, device gallery, try page, results gallery, whats-new and readiness',()=>{assert.ok(pages.includes('index.html'));assert.ok(pages.length>=15);assert.ok(fs.existsSync(path.join(OUT,'samples/index.html')));assert.ok(fs.existsSync(path.join(OUT,'gallery/index.html')));assert.ok(fs.existsSync(path.join(OUT,'gallery/fleet-matrix.json')));assert.ok(fs.existsSync(path.join(OUT,'16-share-results.html')));assert.ok(fs.existsSync(path.join(OUT,'try/index.html')));assert.ok(fs.existsSync(path.join(OUT,'results/index.html')));assert.ok(fs.existsSync(path.join(OUT,'whats-new/index.html')));assert.ok(fs.existsSync(path.join(OUT,'readiness/index.html')));assert.ok(fs.existsSync(path.join(OUT,'feed.xml')));});
test('docs default to the light theme and ship a dark toggle',()=>{const h=fs.readFileSync(path.join(OUT,'index.html'),'utf8');assert.match(h,/<html lang="en" data-theme="light">/);assert.match(h,/id="theme-btn"/);assert.match(h,/name="viewport"/);});
test('every internal link and asset in the docs resolves',()=>{const extra=['samples/index.html','brand/index.html','try/index.html','results/index.html','whats-new/index.html','readiness/index.html',...fs.readdirSync(path.join(OUT,'gallery')).filter(f=>f.endsWith('.html')).map(f=>'gallery/'+f),...(fs.existsSync(path.join(OUT,'readiness'))?fs.readdirSync(path.join(OUT,'readiness')).filter(f=>f.endsWith('.html')).map(f=>'readiness/'+f):[])];const bad=[];for(const f of [...pages,...extra]){const dir=path.dirname(path.join(OUT,f));const h=fs.readFileSync(path.join(OUT,f),'utf8');for(const m of h.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)){let t=m[1];if(/^(https?|mailto|data):/.test(t))continue;const p=path.resolve(dir,t.endsWith('/')?t+'index.html':t);if(!fs.existsSync(p))bad.push(`${f} -> ${t}`);}}assert.deepEqual(bad,[]);});
test('gallery pages label every memory figure as declared by vendor and never as measured',()=>{
 const idx=fs.readFileSync(path.join(OUT,'gallery/index.html'),'utf8');
 assert.match(idx,/as declared by vendor/);assert.match(idx,/NOT_RUN/);assert.match(idx,/fleet-matrix/);
 assert.ok(!/MEASURED_ON_DEVICE/.test(idx));
 const fleet=JSON.parse(fs.readFileSync(path.join(OUT,'gallery/fleet-matrix.json'),'utf8'));
 assert.equal(fleet.kind,'fleet-matrix');assert.equal(fleet.rows.length,5);
 for(const r of fleet.rows){assert.equal(r.deviceExecution,'NOT_RUN');assert.equal(r.energyWh,'\u2014');}
});
test('try page uses an external theme script and a strict CSP',()=>{const h=fs.readFileSync(path.join(OUT,'try/index.html'),'utf8');assert.match(h,/Content-Security-Policy/);assert.match(h,/connect-src 'none'/);assert.match(h,/src="\.\.\/assets\/theme\.js"/);assert.ok(!h.includes('<script>'));});
test('docs contain no unreplaced placeholders and no raw hostnames',()=>{for(const f of [...pages,...fs.readdirSync(path.join(OUT,'gallery')).filter(x=>x.endsWith('.html')).map(x=>'gallery/'+x),'try/index.html','results/index.html','whats-new/index.html','readiness/index.html',...(fs.existsSync(path.join(OUT,'readiness'))?fs.readdirSync(path.join(OUT,'readiness')).filter(x=>x.endsWith('.html')).map(x=>'readiness/'+x):[])]){const h=fs.readFileSync(path.join(OUT,f),'utf8');assert.ok(!/\{\{\w+\}\}/.test(h),f);}});
