// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Result card, badge and share-safe rules.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {TIERS,safeLabel,leakFindings,summarize,cardSvg,badgeSvg,badgeMessage,badgeMarkdown,shareText,tierWords} from '../packages/reporting/share.mjs';
import {cardPng,decodePng,encodePng} from '../packages/reporting/png.mjs';
import {cardFiles,loadBundle} from '../packages/cli/bundle.mjs';
import {sealed} from '../packages/core/util.mjs';
import {wellFormed} from './helpers.mjs';

const ROOT=path.resolve(import.meta.dirname,'..'),CLI=path.join(ROOT,'packages/cli/index.mjs'),FX=p=>path.join(ROOT,'fixtures',p);
const SMALL=['--runs','2','--iterations','2','--inputs','3'];
const BANNED=/pass|ready|compatible/i;
let dir;
const tmp=n=>path.join(dir,n);
const cli=(...a)=>spawnSync(process.execPath,[CLI,...a],{encoding:'utf8',timeout:60000});
const texts=svg=>[...svg.matchAll(/<(?:title|desc|text)[^>]*>([^<]*)</g)].map(m=>m[1]).join('\n');
const bundle=(name,report)=>{const d=tmp(name);fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'audit-report.json'),JSON.stringify(report));return d;};
const audit=(over={})=>sealed({schemaVersion:1,kind:'audit-report',toolVersion:'0.2.2',verdict:'REVIEW_REQUIRED',compatibilityStatus:'STATICALLY_COMPATIBLE',subject:{modelId:'tiny-model',deviceId:'raspberry-pi-5',runtimeId:'toy-js',inputs:'user-supplied'},...over});
const plan=(over={})=>sealed({schemaVersion:1,kind:'conversion-plan',modelId:'tiny-model',deviceId:'raspberry-pi-5',compatibilityStatus:'STATICALLY_COMPATIBLE',conversionExecuted:false,...over});
const compat=(status,over={})=>sealed({schemaVersion:1,kind:'compatibility-report',modelId:'tiny-model',deviceId:'raspberry-pi-5',status,...over});

before(()=>{
 dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-share-'));
 const r=cli('audit','--out',tmp('real'),...SMALL);assert.equal(r.status,0,r.stderr);
});
after(()=>fs.rmSync(dir,{recursive:true,force:true}));

test('safe labels keep ordinary names and drop file extensions',()=>{
 for(const [raw,want] of [['toy-dense-model-v1','toy-dense-model-v1'],['tiny.onnx','tiny'],['Raspberry Pi 5','Raspberry Pi 5'],['llama3.2 (1B)','llama3.2 (1B)']])
  assert.equal(safeLabel(raw,{fallback:'x'}),want);
 assert.equal(safeLabel('a'.repeat(90),{fallback:'x'}),'x');
 assert.equal(safeLabel('abcde-'.repeat(12),{fallback:'x'}).length,48);
});

test('planted leaks in names are replaced by the fallback',()=>{
 const bad=['C:\\Users\\alice\\m.onnx','/home/alice/model','..\\up','10.0.0.12','build.corp.internal','my-nas.local','DESKTOP-AB12CD3','ghp_abcdefghijklmnopqrstuvwxyz012345','sk-abcdefghijklmnop1234','a1'.repeat(16),'alice@example.com','<script>','"quoted"','line\nbreak','',null,{},'production ready','compatible build','all tests passed','x'.repeat(201)];
 for(const raw of bad)assert.equal(safeLabel(raw,{fallback:'unnamed'}),'unnamed',String(raw));
 assert.equal(safeLabel('alice-model',{fallback:'u',deny:['ALICE']}),'u');
 assert.equal(safeLabel('alice-model',{fallback:'u',deny:['al','']}),'alice-model','short terms are ignored');
});

test('leak scan finds planted leaks and accepts clean text',()=>{
 for(const bad of ['at C:\\Users\\bob\\x','in /home/bob/x','\\\\server\\share','host 192.168.1.9','token npm_abcdefghijklmnopqrstuvwxyz0123','on buildbox-7','-----BEGIN PRIVATE KEY-----','x@y.com'])
  assert.ok(leakFindings(bad,['buildbox-7']).length,bad);
 assert.deepEqual(leakFindings('toy-dense-model-v1 on Raspberry Pi 5, v0.2.2, checked offline',['bob']),[]);
});

test('summaries state the evidence tier for every report kind',()=>{
 assert.deepEqual(TIERS,['STATIC_MATCH','BLOCKED','UNKNOWN','NOT_RUN']);
 const cases=[[audit(),'STATIC_MATCH','REVIEW_REQUIRED'],[audit({compatibilityStatus:'INCOMPATIBLE',verdict:'BLOCKED'}),'BLOCKED','BLOCKED'],[audit({compatibilityStatus:'REQUIRES_VERIFICATION'}),'UNKNOWN','REVIEW_REQUIRED'],[audit({compatibilityStatus:'NOT_RUN'}),'NOT_RUN','NOT_RUN'],
  [compat('STATICALLY_COMPATIBLE'),'STATIC_MATCH','REVIEW_REQUIRED'],[compat('INCOMPATIBLE'),'BLOCKED','BLOCKED'],[plan(),'NOT_RUN','NOT_RUN']];
 for(const [r,tier,verdict] of cases){const s=summarize(r,{version:'0.2.2'});assert.equal(s.tier,tier);assert.equal(s.verdict,verdict);assert.equal(s.version,'0.2.2');}
 assert.throws(()=>summarize({kind:'toy-benchmark'}),/audit, compatibility or conversion-plan/);
 assert.throws(()=>summarize(null),/audit, compatibility or conversion-plan/);
 assert.throws(()=>summarize(audit({compatibilityStatus:'GREAT'})),/status/);
 assert.throws(()=>summarize(audit({verdict:'GO_CANDIDATE'})),/verdict/);
 assert.equal(summarize(audit({toolVersion:'<img>'}),{}).version,'unknown');
 const redacted=summarize(audit({subject:{modelId:'/home/bob/m',deviceId:'nas.local',inputs:'user-supplied'}}));
 assert.deepEqual([redacted.model,redacted.device,redacted.redacted],['unnamed model','unnamed device',['model','device']]);
 assert.equal(summarize(audit(),{model:'Named',device:'Board'}).model,'Named');
 assert.throws(()=>summarize(audit(),{model:'C:\\x'}),/not safe to share/);
 assert.throws(()=>summarize(audit(),{device:'10.1.1.1'}),/not safe to share/);
});

test('a NOT_RUN result never says pass, ready or compatible, anywhere',()=>{
 for(const r of [plan(),audit({compatibilityStatus:'NOT_RUN'}),plan({modelId:'bypass',deviceId:'ready-board'})]){
  const s=summarize(r,{version:'0.2.2'});
  const all=[badgeMessage(s),texts(badgeSvg(s)),texts(cardSvg(s,{theme:'light',logo:''})),shareText(s),badgeMarkdown(s,'edge-badge.svg'),tierWords(s.tier)].join('\n').replace(/bypass/g,'');
  assert.ok(!BANNED.test(all),all);assert.match(badgeMessage(s),/NOT_RUN/);
 }
});

test('a STATIC_MATCH badge says static only; every badge names its tier',()=>{
 const s=summarize(audit());
 assert.equal(badgeMessage(s),'STATIC_MATCH (static only), raspberry-pi-5');
 assert.ok(!BANNED.test(badgeSvg(s).replace(/<[^>]+>/g,' ')));
 for(const status of ['INCOMPATIBLE','REQUIRES_VERIFICATION']){const x=summarize(compat(status));assert.ok(badgeMessage(x).includes(x.tier));assert.ok(!BANNED.test(badgeMessage(x)));}
 assert.match(badgeMarkdown(s,'edge-badge.svg'),/^\[!\[edge check: STATIC_MATCH \(static only\), raspberry-pi-5\]\(edge-badge\.svg\)\]\(https:\/\/shahvatsalofficial\.github\.io\/edgesutra-ai\/16-share-results\.html#badge\)$/);
});

test('card and badge SVG are well formed, titled and escaped',()=>{
 const s={...summarize(audit(),{version:'0.2.2'}),model:'a<b>&"c',device:"d'e",synthetic:true};
 for(const theme of ['light','dark']){
  const svg=cardSvg(s,{theme,logo:fs.readFileSync(path.join(ROOT,`assets/brand/svg/logo-horizontal-${theme}.svg`),'utf8')});
  assert.ok(wellFormed(svg),theme);assert.match(svg,/width="1200" height="630"/);assert.match(svg,/<title>/);assert.ok(!svg.includes('a<b>'));assert.ok(svg.includes('a&lt;b&gt;&amp;&quot;c'));
  for(const want of ['checked offline','synthetic sample','v0.2.2','STATIC_MATCH','REVIEW_REQUIRED','Not run on the device','Apache-2.0'])assert.ok(texts(svg).includes(want),want);
  assert.ok(!/\bMIT\b/.test(texts(svg)));
 }
 const badge=badgeSvg(s);assert.ok(wellFormed(badge));assert.match(badge,/<title>/);assert.match(badge,/role="img"/);
 assert.ok(cardSvg(summarize(plan()),{theme:'light',logo:''}).includes('prepared offline'));
 assert.throws(()=>cardSvg(s,{theme:'neon',logo:''}),/theme/);
 assert.ok(!wellFormed('<svg><a></svg>'));assert.ok(!wellFormed('<svg>&bad</svg>'));assert.ok(!wellFormed('<svg a=1/>'));assert.ok(!wellFormed('<svg/><svg/>'));
});

test('PNG cards are 1200x630, valid, deterministic and differ by theme',()=>{
 const s=summarize(audit(),{version:'0.2.2'});
 const logo=t=>fs.readFileSync(path.join(ROOT,`assets/brand/png/logo-horizontal-${t}-600.png`));
 const light=cardPng(s,{theme:'light',logo:logo('light')}),dark=cardPng(s,{theme:'dark',logo:logo('dark')});
 for(const p of [light,dark]){
  assert.equal(p.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(p.readUInt32BE(16),1200);assert.equal(p.readUInt32BE(20),630);
  const img=decodePng(p);assert.equal(img.data.length,1200*630*img.channels);assert.ok(new Set(img.data.subarray(0,1200*200*3)).size>4,'something was drawn');
 }
 assert.ok(light.equals(cardPng(s,{theme:'light',logo:logo('light')})));assert.ok(!light.equals(dark));
 assert.equal(cardPng(s,{theme:'light'}).readUInt32BE(16),1200,'logo is optional');
 assert.equal(cardPng({...s,model:'Ünïcode',synthetic:true},{theme:'light'}).readUInt32BE(16),1200);
});

test('PNG reader handles every filter type and rejects bad input',()=>{
 const rgb=Buffer.from(Array.from({length:4*5*3},(_,i)=>(i*13)%256)),back=decodePng(encodePng(4,5,rgb));
 assert.deepEqual([back.width,back.height,back.channels],[4,5,3]);assert.ok(back.data.equals(rgb));
 const good=encodePng(4,5,rgb),len=good.readUInt32BE(33),raw=zlib.inflateSync(good.subarray(41,41+len));
 for(let j=0;j<5;j++)raw[j*13]=j;
 const idat=zlib.deflateSync(raw),head=Buffer.from(good.subarray(0,33)),size=Buffer.alloc(4);size.writeUInt32BE(idat.length);
 assert.equal(decodePng(Buffer.concat([head,size,Buffer.from('IDAT'),idat,Buffer.alloc(4),good.subarray(-12)])).data.length,60);
 assert.throws(()=>decodePng(Buffer.from('nope')),/PNG/);
 const palette=Buffer.from(good);palette[25]=3;assert.throws(()=>decodePng(palette),/unsupported/);
 const huge=Buffer.from(good);huge.writeUInt32BE(100000,16);assert.throws(()=>decodePng(huge),/unsupported/);
 assert.throws(()=>encodePng(4,5,Buffer.alloc(3)),/size/);
});

test('bundles load from a directory or file; tampered and unsafe input is refused',()=>{
 assert.equal(loadBundle(tmp('real')).kind,'audit-report');
 assert.equal(loadBundle(path.join(tmp('real'),'audit-report.json')).kind,'audit-report');
 assert.equal(loadBundle(path.join(tmp('real'),'compatibility.json')).kind,'compatibility-report');
 const t={...audit(),verdict:'BLOCKED'};
 assert.throws(()=>loadBundle(bundle('tampered',t)),e=>e.code==='ES-E2006');
 assert.throws(()=>loadBundle(tmp('missing')),/ENOENT/);
 fs.mkdirSync(tmp('empty'),{recursive:true});assert.throws(()=>loadBundle(tmp('empty')),e=>e.code==='ES-E2002'||e.code==='ENOENT');
});

test('edgesutra card writes leak-free SVG and PNG in both themes',()=>{
 const out=tmp('cards'),r=cli('card',tmp('real'),'--out',out,'--json');
 assert.equal(r.status,0,r.stdout+r.stderr);const j=JSON.parse(r.stdout);
 assert.deepEqual(j.files,['card-light.svg','card-light.png','card-dark.svg','card-dark.png','share.txt']);assert.equal(j.tier,'STATIC_MATCH');
 const host=os.hostname(),user=os.userInfo().username;
 for(const f of j.files.filter(f=>!f.endsWith('.png'))){
  const s=fs.readFileSync(path.join(out,f),'utf8');
  assert.ok(!/[A-Za-z]:\\|\/(?:home|Users|tmp)\//.test(s),f);assert.ok(!s.includes(os.tmpdir()),f);
  for(const term of [host,user])if(term.length>=3)assert.ok(!texts(s).toLowerCase().includes(term.toLowerCase()),`${f} ${term}`);
 }
 const png=fs.readFileSync(path.join(out,'card-light.png'));assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);
 assert.ok(!png.includes(Buffer.from(os.tmpdir())));
 const one=tmp('one');assert.equal(cli('card',tmp('real'),'--out',one,'--theme','dark','--name','My Model','--device-name','Pi 5').status,0);
 assert.deepEqual(fs.readdirSync(one).sort(),['card-dark.png','card-dark.svg','share.txt']);assert.match(fs.readFileSync(path.join(one,'share.txt'),'utf8'),/My Model on Pi 5/);
});

test('edgesutra badge writes a static SVG and a README snippet',()=>{
 const out=tmp('b/edge-badge.svg'),r=cli('badge',tmp('real'),'--out',out,'--device-name','Raspberry Pi 5','--json');
 assert.equal(r.status,0,r.stdout+r.stderr);const j=JSON.parse(r.stdout);
 assert.equal(j.message,'STATIC_MATCH (static only), Raspberry Pi 5');assert.match(j.markdown,/16-share-results\.html#badge/);
 const svg=fs.readFileSync(out,'utf8');assert.ok(wellFormed(svg));assert.ok(!/<script|href=/.test(svg));
 assert.match(cli('badge',tmp('real'),'--out',out).stdout,/\[!\[edge check:/);
 const cwd=tmp('badge-cwd');fs.mkdirSync(cwd,{recursive:true});
 const dflt=spawnSync(process.execPath,[CLI,'badge',tmp('real')],{encoding:'utf8',cwd,timeout:60000});
 assert.equal(dflt.status,0,dflt.stderr);assert.ok(fs.existsSync(path.join(cwd,'edge-badge.svg')));
 const spaced=cli('badge',tmp('real'),'--out',tmp('my badge (1).svg'),'--json');
 assert.equal(spaced.status,0,spaced.stderr);assert.match(JSON.parse(spaced.stdout).markdown,/my%20badge%20%281%29\.svg/);
});

test('card and badge refuse bad input with exit 2 and a stable code',()=>{
 const code=(...a)=>{const r=cli(...a,'--json');assert.equal(r.status,2,a.join(' ')+r.stdout);return JSON.parse(r.stdout).error.code;};
 assert.equal(code('card'),'ES-E1005');
 assert.equal(code('card',tmp('real'),'--theme','neon'),'ES-E1006');
 assert.equal(code('card',tmp('real'),'--name','C:\\secret'),'ES-E1006');
 assert.equal(code('badge',tmp('real'),'--device-name','host.local','--out',tmp('x.svg')),'ES-E1006');
 assert.equal(code('badge',tmp('nowhere')),'ES-E2001');
 assert.equal(code('card',bundle('odd',sealed({kind:'toy-benchmark'}))),'ES-E2009');
 fs.writeFileSync(tmp('file'),'x');
  assert.equal(code('card',tmp('real'),'--out',tmp('file')),'ES-E2008');
 assert.equal(code('badge',tmp('real'),'--out',path.join(tmp('file'),'b.svg')),'ES-E2008');
 const red=bundle('redact',sealed({schemaVersion:1,kind:'audit-report',toolVersion:'0.2.2',verdict:'REVIEW_REQUIRED',compatibilityStatus:'STATICALLY_COMPATIBLE',subject:{modelId:'/home/bob/m',deviceId:'pi',inputs:'user-supplied'}}));
 const rr=cli('card',red,'--out',tmp('redact-card'),'--theme','light');
 assert.equal(rr.status,0,rr.stdout+rr.stderr);assert.match(rr.stdout,/Replaced an unsafe model name/);
});

test('card files are refused if a leak slips into the text (defence in depth)',()=>{
 const s=summarize(audit());
 assert.throws(()=>cardFiles({...s,model:'/home/bob/secret'},['light']),/leak/);
 assert.equal(cardFiles(s,['light']).length,3);
});

test('xmllint validates the SVG when it is installed',t=>{
 if(spawnSync('xmllint',['--version']).error){t.skip('xmllint is not installed here');return;}
 const f=tmp('x.svg');fs.writeFileSync(f,cardSvg(summarize(audit()),{theme:'light',logo:''}));
 assert.equal(spawnSync('xmllint',['--noout',f]).status,0);
});
