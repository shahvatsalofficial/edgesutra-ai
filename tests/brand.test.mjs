// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {checkBrand} from '../scripts/check-brand.mjs';
import {KIT,WRONG_LICENCE,contrast,crc32,eraseRect,inlineLogo,socialCard,walk,writeBrand,writeIcons,zip} from '../documents/site/brand.mjs';
import {htmlReport} from '../packages/reporting/report.mjs';
import {sealed} from '../packages/core/util.mjs';

const ROOT=path.resolve(import.meta.dirname,'..'),CHECK=path.join(ROOT,'scripts/check-brand.mjs');
const temp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'es-brand-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;};
const tree=t=>{const d=temp(t);for(const p of ['assets/brand','documents/html','documents/site/site.css','README.md'])fs.cpSync(path.join(ROOT,p),path.join(d,p),{recursive:true});return d;};
const edit=(d,f,fn)=>{const p=path.join(d,f);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')));};
const run=d=>spawnSync(process.execPath,[CHECK,d],{encoding:'utf8'});

test('clean tree passes the brand check',t=>{
 assert.deepEqual(checkBrand(ROOT),[]);
 const r=run(tree(t));assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/brand check passed/);
});

test('planted unsafe SVGs are rejected',t=>{
 const d=tree(t),svg='assets/brand/svg/logo-mark.svg',clean=fs.readFileSync(path.join(d,svg),'utf8');
 for(const [bad,why] of [['<script>1</script>','script element'],['<rect onload="1"/>','event handler'],['<image href="https://example.com/x.png"/>','external reference'],['<rect fill="url(https://example.com/#a)"/>','external url()'],['<foreignObject/>','foreignObject'],['<style>@import "x";</style>','CSS import']]){
  fs.writeFileSync(path.join(d,svg),clean.replace('</svg>',bad+'</svg>'));
  assert.ok(checkBrand(d).includes(`${svg}: ${why}`),why);
 }
 const r=run(d);assert.equal(r.status,1);assert.match(r.stderr,/logo-mark\.svg/);
});

test('planted missing files, references and low contrast are rejected',t=>{
 const d=tree(t);
 fs.rmSync(path.join(d,'assets/brand/favicon.ico'));fs.rmSync(path.join(d,'documents/html/icon-192.png'));
 edit(d,'documents/html/index.html',h=>h.replace('rel="manifest"','rel="x"').replaceAll('class="es-logo"','class="x"'));
 edit(d,'README.md',s=>s.replace(/https:\/\/raw\.githubusercontent\.com\/[^"]+-dark\.svg/,'assets/brand/svg/logo-horizontal-dark.svg'));
 edit(d,'documents/site/site.css',s=>s.replace(/--muted:#[0-9A-Fa-f]{6}/,'--muted:#cccccc').replace(/(\[data-theme=dark\]\{[^}]*?)--text:#[0-9A-Fa-f]{6};/,'$1'));
 const found=checkBrand(d).join('\n');
 for(const want of ['favicon.ico: missing','missing icon icon-192.png','missing manifest link','missing header logo','missing footer logo','absolute dark logo','--muted on --bg','--text is not a #rrggbb colour'])assert.ok(found.includes(want),want);
});

test('an empty tree reports problems instead of crashing',t=>{assert.ok(checkBrand(temp(t)).length>10);});

test('inline logo has unique ids, no fixed size and a name',()=>{
 const a=inlineLogo(),b=inlineLogo(),id=s=>s.match(/ id="([^"]+)"/)[1];
 assert.notEqual(id(a),id(b));assert.ok(a.includes(`url(#${id(a)})`));
 assert.match(a,/^<svg class="es-logo" role="img" aria-label="EdgeSutra AI" /);assert.ok(!/<title>|^<svg[^>]* width=/.test(a));
});

test('the CSS dark swap reproduces the official dark lockup exactly',()=>{
 const read=n=>fs.readFileSync(path.join(KIT,`svg/logo-horizontal-${n}.svg`),'utf8');
 assert.equal(read('light').replaceAll('" fill="#1F0F0C"','" fill="#FBEDE9"').replaceAll('" fill="#A8281C"','" fill="#FF8A70"'),read('dark'));
});

test('contrast matches the kit tokens',()=>{
 assert.equal(contrast('#FFFFFF','#A8281C').toFixed(2),'7.03');assert.equal(contrast('#A8281C','#170B09').toFixed(2),'2.74');assert.equal(contrast('#000000','#ffffff'),21);
});

test('zip is deterministic, stored, sorted and checksummed',()=>{
 const entries=[['b.txt',Buffer.from('two')],['a.txt',Buffer.from('one')]],z=zip(entries);
 assert.ok(z.equals(zip([...entries].reverse())));
 assert.equal(z.readUInt32LE(0),0x04034b50);assert.equal(z.toString('utf8',30,35),'a.txt');assert.equal(z.toString('utf8',35,38),'one');
 assert.equal(z.readUInt32LE(14),crc32(Buffer.from('one')));assert.equal(z.readUInt16LE(z.length-12),2);
 assert.equal(crc32(Buffer.from('123456789')),0xcbf43926);
});

// Every PNG filter type, so the decoder is exercised beyond what one encoder happens to emit.
const png=(type,bpp,depth=8)=>{
 const chunk=(n,data)=>{const body=Buffer.concat([Buffer.from(n),data]),l=Buffer.alloc(4),c=Buffer.alloc(4);l.writeUInt32BE(data.length);c.writeUInt32BE(crc32(body));return Buffer.concat([l,body,c]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(4,0);ihdr.writeUInt32BE(5,4);ihdr[8]=depth;ihdr[9]=type;
 const raw=Buffer.concat([0,1,2,3,4].map(f=>Buffer.from([f,...Array.from({length:4*bpp},(_,i)=>i*7+f)])));
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
};
const pixels=(buf,bpp)=>{const len=buf.readUInt32BE(33),raw=zlib.inflateSync(buf.subarray(41,41+len));return Array.from({length:5},(_,j)=>[...raw.subarray(j*(4*bpp+1)+1,(j+1)*(4*bpp+1))]);};

test('eraseRect paints only the rectangle and rejects bad input',()=>{
 for(const [type,bpp] of [[2,3],[6,4]]){
  const same=pixels(eraseRect(png(type,bpp),{x:0,y:0,w:0,h:0},'#000000'),bpp),done=pixels(eraseRect(png(type,bpp),{x:1,y:1,w:2,h:2},'#170B09'),bpp);
  assert.deepEqual(done[0],same[0]);assert.deepEqual(done[1].slice(bpp,bpp+3),[0x17,0x0b,0x09]);assert.deepEqual(done[1].slice(0,bpp),same[1].slice(0,bpp));
 }
 assert.throws(()=>eraseRect(png(3,1),{x:0,y:0,w:1,h:1},'#000000'),/unsupported/);
 assert.throws(()=>eraseRect(png(2,3),{x:3,y:0,w:2,h:1},'#000000'),/outside/);
});

test('the published social card differs from the kit card only by the erased licence text',()=>{
 const card=socialCard();assert.equal(card.readUInt32BE(16),1200);assert.equal(card.readUInt32BE(20),630);
 assert.ok(!card.equals(fs.readFileSync(path.join(KIT,'png/social-card-1200x630.png'))));
});

test('site icons, brand page and zip are written from the kit',t=>{
 const d=temp(t);writeIcons(d);const body=writeBrand(d);
 for(const {src} of JSON.parse(fs.readFileSync(path.join(d,'site.webmanifest'),'utf8')).icons)assert.ok(fs.existsSync(path.join(d,src)),src);
 assert.match(body,/2\.74:1<\/td><td>Do not use/);assert.match(body,/3\.75:1<\/td><td>Large text/);
 for(const m of body.matchAll(/(?:href|src)="(?!\.\.)([^"#]+)"/g))assert.ok(fs.existsSync(path.join(d,'brand',m[1])),m[1]);
 const z=fs.readFileSync(path.join(d,'brand/edgesutra-ai-brand.zip'));
 for(const f of walk(KIT))assert.equal(z.includes(`edgesutra-ai-brand/${f}`),!WRONG_LICENCE.test(f),f);
});

test('HTML reports carry the logo and a self-contained favicon',()=>{
 const h=htmlReport(sealed({kind:'extra'}));
 assert.match(h,/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,%3Csvg/);
 assert.match(h,/<svg class="es-logo" role="img" aria-label="EdgeSutra AI"/);
 assert.ok(!/(?:href|src)="https?:/.test(h));
});
