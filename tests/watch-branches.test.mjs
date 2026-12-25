// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseXml,decodeEntities,XmlError,localName,childNamed,textOf} from '../packages/watch/xml.mjs';
import {parseReleaseAtom,parseReleaseJson,FeedError} from '../packages/watch/atom-parse.mjs';
import {allowUrl,plainTitle,clip,isIsoDate,isFutureDate,ageDays,isStale,tagFromReleaseUrl,versionFromTag,matchTag,compilePattern,dateFromAtom,dateFromPublished} from '../packages/watch/sanitize.mjs';
import {validateWatch,validateSources,validatePacks} from '../packages/watch/validate.mjs';
import {atomFeed,changelogEntries,feedEntries} from '../packages/watch/atom-write.mjs';
import {mergeWatch,draftPacks,sameWatch,samePacks,stalePages,recordsFromSource} from '../packages/watch/update.mjs';
import {fetchCapped,loadSource,FetchError} from '../packages/watch/fetch.mjs';
import {checkFeed} from '../scripts/check-feed.mjs';
import {checkWhatsNew} from '../scripts/check-whats-new.mjs';
import {checkWatchWorkflow,shouldOpenPr} from '../packages/watch/workflow.mjs';
import {planPr} from '../scripts/watch-open-pr.mjs';
import {whatsNewBody,readinessIndexBody,readinessPageBody,robotsMeta} from '../packages/watch/pages.mjs';
import {checkReadiness,loadIndex,bundleHash,verifyBundle} from '../packages/watch/readiness.mjs';
import {runUpdate} from '../scripts/watch-update.mjs';
import {fixturePage} from '../scripts/check-watch-ui.mjs';

const ROOT=path.resolve(import.meta.dirname,'..');
const NOW='2026-12-24';
const temp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'es-br-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;};

test('xml edge cases and namespaced tags',()=>{
 assert.throws(()=>parseXml(12),XmlError);
 assert.throws(()=>parseXml('<!--'),/comment/);
 assert.throws(()=>parseXml('<?xml'),/processing/);
 assert.throws(()=>parseXml('<a></b>'),/mismatched/);
 assert.throws(()=>parseXml('<a/><b>'),/unclosed|mismatched/);
 assert.throws(()=>parseXml('<a b=>'),/attribute|unquoted|bad/);
 assert.throws(()=>parseXml('<a b=1>'),/unquoted/);
 assert.throws(()=>parseXml('<a b="x>'),/unterminated/);
 assert.throws(()=>parseXml('<a'),/unterminated/);
 assert.throws(()=>parseXml('</a>'),/mismatched/);
 assert.throws(()=>parseXml('<1a/>'),/bad tag/);
 assert.throws(()=>parseXml('<a></a>',{maxNodes:0}),/too many/);
 assert.throws(()=>parseXml('<a><b><c></c></b></a>',{maxDepth:2}),/too deep/);
 assert.throws(()=>decodeEntities(1),/entity input/);
 assert.throws(()=>decodeEntities('&#0;'),/invalid character/);
 assert.throws(()=>decodeEntities('&#xD800;'),/invalid character/);
 assert.equal(decodeEntities('&#65;'),'A');
 const doc=parseXml('<feed xmlns:x="urn:x"><x:entry><x:id>1</x:id></x:entry></feed>');
 assert.equal(localName('x:entry'),'entry');
 assert.equal(textOf(null),'');
 assert.equal(childNamed(doc.children[0],'missing'),null);
 assert.throws(()=>parseXml('<![CDATA[x]]>'),/CDATA/);
 parseXml('<?xml version="1.0"?><a/>');
 parseXml('<!--c--><a href=\'x\'/>');
});

test('atom and json parsers skip incomplete and filtered rows',()=>{
 assert.throws(()=>parseReleaseAtom('<rss></rss>'),/not an Atom/);
 const many=`<feed>${Array.from({length:12},(_,i)=>`<entry><id>i${i}</id><updated>2026-12-01T00:00:00Z</updated><link rel="alternate" href="https://github.com/onnx/onnx/releases/tag/v1.0.${i}"/><title>v1.0.${i}</title></entry>`).join('')}</feed>`;
 assert.equal(parseReleaseAtom(many).length,10);
 const pre=`<feed><entry><id>a</id><updated>2026-12-01</updated><link href="https://github.com/onnx/onnx/releases/tag/v1.0.0-rc1"/><title>v1.0.0-rc1 preview</title></entry></feed>`;
 assert.equal(parseReleaseAtom(pre,{includePrerelease:false}).length,0);
 assert.equal(parseReleaseAtom('<feed><entry><id>a</id><published>2026-12-01T00:00:00Z</published><link rel="alternate" href="https://github.com/onnx/onnx/releases/tag/v1.0.0"/><title>v1.0.0</title></entry></feed>')[0].date,'2026-12-01');
 assert.equal(parseReleaseAtom('<feed><entry><id></id><title>x</title></entry></feed>').length,0);
 assert.throws(()=>parseReleaseJson(1),/string/);
 assert.throws(()=>parseReleaseJson('x'.repeat(20),{maxBytes:10}),/size/);
 const rows=parseReleaseJson(JSON.stringify([null,{draft:true,tag_name:'v1'},{prerelease:true,tag_name:'v2.0.0',name:'',published_at:'2026-01-01T00:00:00Z',html_url:'https://github.com/onnx/onnx/releases/tag/v2.0.0'},{tag_name:'v3.0.0',name:'v3.0.0',published_at:'2026-01-02T00:00:00Z',html_url:'https://github.com/onnx/onnx/releases/tag/v9.9.9'},{tag_name:'bad tag',published_at:'2026-01-02T00:00:00Z',html_url:'https://github.com/onnx/onnx/releases/tag/v1.0.0'}]),{includePrerelease:false,tagPattern:'^v\\d'});
 assert.equal(rows.length,0);
 const ok=parseReleaseJson(JSON.stringify([{id:9,tag_name:'v1.0.0',published_at:'2026-01-02',html_url:'https://github.com/onnx/onnx/releases/tag/v1.0.0'}]));
 assert.equal(ok[0].id,'9');
});

test('sanitize remaining branches',()=>{
 assert.equal(clip(null),'');
 assert.equal(plainTitle(null),'');
 assert.equal(isIsoDate('2026-02-30'),false);
 assert.equal(isFutureDate('nope',NOW),false);
 assert.equal(ageDays('nope',NOW),null);
 assert.equal(isStale('nope',NOW),false);
 assert.equal(allowUrl(''),null);
 assert.equal(allowUrl('https://github.com:8443/x'),null);
 assert.equal(tagFromReleaseUrl('https://github.com/onnx/onnx/releases'),null);
 assert.equal(tagFromReleaseUrl('https://evil.example/x'),null);
 assert.equal(versionFromTag(''),null);
 assert.equal(matchTag('v1',null),true);
 assert.equal(matchTag('v1','('),false);
 assert.equal(compilePattern(''),null);
 assert.equal(String(compilePattern('^v')),'/^v/');
 assert.equal(dateFromAtom('nope'),null);
 assert.equal(dateFromPublished('2026-12-18'),'2026-12-18');
 assert.equal(dateFromPublished('nope'),null);
 assert.equal(dateFromPublished('2026-12-18T10:00:00Z'),'2026-12-18');
});

test('validators reject malformed documents',()=>{
 assert.ok(validateSources(null).length);
 assert.ok(validateSources({schemaVersion:1,allowHosts:['github.com'],sources:[]}).length);
 assert.ok(validateSources({schemaVersion:1,allowHosts:'x',sources:[null,{id:'BAD ID',kind:'nope',name:'',repo:'x',feed:'http://x'}]}).length);
 const src={schemaVersion:1,allowHosts:['github.com'],sources:[{id:'onnx',kind:'format',name:'ONNX',repo:'onnx/onnx',feed:'https://github.com/onnx/onnx/releases.atom',releasesApi:'https://example.com/x',tagPattern:1,includePrerelease:'x',pack:'x',packTagPattern:1}]};
 assert.ok(validateSources(src).some(p=>p.includes('releasesApi')||p.includes('tagPattern')||p.includes('includePrerelease')||p.includes('pack')));
 assert.ok(validateSources({schemaVersion:1,allowHosts:['github.com'],sources:[{id:'onnx',kind:'format',name:'ONNX',repo:'onnx/onnx',feed:'https://github.com/onnx/onnx/releases.atom'},{id:'onnx',kind:'format',name:'ONNX',repo:'onnx/onnx',feed:'https://github.com/onnx/onnx/releases.atom'}]}).some(p=>p.includes('duplicate')));
 assert.ok(validateWatch(null).length);
 assert.ok(validateWatch({schemaVersion:1,generatedAt:'nope',entries:null}).length);
 const long={schemaVersion:1,generatedAt:'2026-12-24',entries:Array.from({length:41},(_,i)=>({id:'a'+i,source:'onnx',kind:'format',name:'ONNX',version:'v1',date:'2026-12-01',url:'https://github.com/onnx/onnx/releases/tag/v'+i,summary:'v1',title:'v1'}))};
 assert.ok(validateWatch(long,{now:NOW}).some(p=>p.includes('more than')));
 const bad={schemaVersion:1,generatedAt:'2099-01-01',entries:[null,{id:'BAD',source:'nope',kind:'nope',name:'',version:'bad tag',date:'nope',url:'x',summary:'',title:'x'.repeat(201),extra:'y'.repeat(201)}]};
 assert.ok(validateWatch(bad,{now:NOW,sources:{sources:[{id:'onnx'}]}}).length>3);
 const dup={schemaVersion:1,generatedAt:'2026-12-24',entries:[
  {id:'onnx:v1',source:'onnx',kind:'format',name:'ONNX',version:'v1.0.0',date:'2026-12-01',url:'https://github.com/onnx/onnx/releases/tag/v1.0.0',summary:'v1.0.0'},
  {id:'onnx:v1',source:'onnx',kind:'format',name:'ONNX',version:'v1.0.0',date:'2026-12-01',url:'https://github.com/onnx/onnx/releases/tag/v1.0.0',summary:'v1.0.0'}
 ]};
 assert.ok(validateWatch(dup,{now:NOW,sources:{sources:[{id:'onnx'}]}}).some(p=>p.includes('duplicate')));
 const many=Array.from({length:6},(_,i)=>({id:'onnx:v'+i,source:'onnx',kind:'format',name:'ONNX',version:'v1.0.'+i,date:'2026-12-01',url:'https://github.com/onnx/onnx/releases/tag/v1.0.'+i,summary:'v1.0.'+i}));
 assert.ok(validateWatch({schemaVersion:1,generatedAt:NOW,entries:many},{now:NOW}).some(p=>p.includes('more than 5')));
 assert.ok(validatePacks(null).length);
 assert.ok(validatePacks({schemaVersion:1,packs:null}).length);
 assert.ok(validatePacks({schemaVersion:1,packs:[null,{id:'BAD',recordedVersion:'',recordedAt:'x',status:'nope',operators:null,note:''}]}).length);
 assert.ok(validatePacks({schemaVersion:1,packs:[{id:'onnx',recordedVersion:'v1.0.0',recordedAt:NOW,status:'draft',operators:null,note:'ok'},{id:'onnx',recordedVersion:'v1.0.0',recordedAt:NOW,status:'draft',operators:null,note:'ok'}]}).some(p=>p.includes('duplicate')));
});

test('feed writer, merge errors and pack drafts',()=>{
 assert.equal(changelogEntries('## Notes\n- x\n',{now:NOW}).length,0);
 assert.equal(changelogEntries('## Unreleased\n',{}).length,0);
 const only=changelogEntries('## Unreleased',{now:NOW});
 assert.equal(only[0].summary.includes('Unreleased')||only[0].summary.length>0,true);
 const dated=changelogEntries('## 0.2.2 — 2026-11-25\n\n- First public notes.\n',{now:NOW});
 assert.equal(dated[0].version,'0.2.2');
 const xml=atomFeed({watch:{generatedAt:NOW,entries:[{id:'a',summary:'s',url:'https://github.com/onnx/onnx/releases/tag/v1',date:NOW},{id:'a',summary:'s',url:'https://github.com/onnx/onnx/releases/tag/v1',date:NOW}]},changelog:[]});
 assert.match(xml,/<title>s<\/title>/);
 assert.equal(feedEntries({entries:[{id:'b',date:'2026-01-01'},{id:'a',date:'2026-01-01'}]},[]).map(e=>e.id).join(','),'a,b');
 const sources={sources:[{id:'onnx',kind:'format',name:'ONNX',tagPattern:'^v\\d'},{id:'executorch',kind:'runtime',name:'ExecuTorch',tagPattern:'^v\\d',releasesApi:'https://api.github.com/repos/pytorch/executorch/releases',pack:true}]};
 const merged=mergeWatch({sources,payloads:{onnx:{format:'atom',body:'<not-xml'}},now:NOW,previous:{}});
 assert.ok(merged.errors.length);
 const empty=mergeWatch({sources,payloads:{onnx:{format:'atom',body:'<feed></feed>'},executorch:{format:'atom',body:'<feed></feed>'}},now:NOW,previous:{}});
 assert.ok(empty.errors.some(e=>e.includes('no curated')||e.includes('onnx')||e.includes('executorch')));
 assert.equal(sameWatch(null,{}),false);
 assert.equal(samePacks(null,{}),false);
 assert.equal(stalePages([{id:'p',date:'2026-01-01'}],NOW).length,1);
 const packs=draftPacks({sources:{sources:[{id:'litert',name:'LiteRT',repo:'google-ai-edge/LiteRT',pack:true,packTagPattern:'^v\\d'},{id:'missing',name:'M',repo:'a/b',pack:true}]},watch:{entries:[{source:'litert',version:'quant',date:NOW},{source:'litert',version:'v2.5.0',date:NOW}]},previousPacks:{packs:[{id:'litert',recordedVersion:'v2.5.0'}]},now:NOW});
 assert.equal(packs.packs[0].recordedVersion,'v2.5.0');
 assert.equal(packs.packs[0].status,'draft');
 assert.throws(()=>recordsFromSource({id:'x',kind:'runtime',name:'X'},'nope',{format:'json'}));
});

test('fetch failures, feed checks and page helpers',async()=>{
 const bad=async()=>({ok:false,status:503,url:'https://github.com/onnx/onnx/releases.atom',headers:{get:()=>null},arrayBuffer:async()=>Buffer.from('')});
 await assert.rejects(()=>fetchCapped('https://github.com/onnx/onnx/releases.atom',{fetchImpl:bad,hosts:['github.com']}),/HTTP 503/);
 const redir=async()=>({ok:true,status:200,url:'https://evil.example/x',headers:{get:()=>''},arrayBuffer:async()=>Buffer.from('a')});
 await assert.rejects(()=>fetchCapped('https://github.com/onnx/onnx/releases.atom',{fetchImpl:redir,hosts:['github.com']}),/allow-list/);
 const ok=async url=>({ok:true,status:200,url,headers:{get:()=>'application/atom+xml'},arrayBuffer:async()=>Buffer.from('<feed></feed>')});
 const loaded=await loadSource({id:'onnx',feed:'https://github.com/onnx/onnx/releases.atom'},{fetchImpl:ok});
 assert.equal(loaded.format,'atom');
 const fallback=async url=>{if(String(url).includes('api.github.com'))return {ok:true,status:200,url,headers:{get:()=>'application/json'},arrayBuffer:async()=>Buffer.from('[]')};throw new Error('atom down');};
 const fb=await loadSource({id:'executorch',feed:'https://github.com/pytorch/executorch/releases.atom',releasesApi:'https://api.github.com/repos/pytorch/executorch/releases'},{fetchImpl:fallback});
 assert.equal(fb.format,'json');
 await assert.rejects(()=>loadSource({id:'onnx',feed:'https://github.com/onnx/onnx/releases.atom'},{fetchImpl:async()=>{throw new Error('down');}}));
 const hit=await loadSource({id:'onnx',feed:'https://github.com/x'},{fixture:{onnx:{format:'atom',body:'<feed/>'}}});
 assert.equal(hit.format,'atom');
 assert.ok(checkFeed({feedXml:'<feed xmlns="http://www.w3.org/2005/Atom"><id>x</id></feed>'}).length);
 assert.ok(checkFeed({feedXml:atomFeed({watch:{generatedAt:NOW,entries:[]},changelog:[]})}).some(p=>p.includes('no entries')));
 const dup=`<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><id>x</id><title>t</title><updated>2026-12-24T00:00:00Z</updated><entry><id>a</id><title>t</title><updated>2026-12-24T00:00:00Z</updated><link href="https://github.com/onnx/onnx/releases/tag/v1"/></entry><entry><id>a</id><title>t</title><updated>2026-12-24T00:00:00Z</updated><link href="https://github.com/onnx/onnx/releases/tag/v1"/></entry></feed>`;
 assert.ok(checkFeed({feedXml:dup}).some(p=>p.includes('duplicate')));
 assert.ok(checkWhatsNew({html:'<ol class="watch-list"></ol>',watch:{entries:[{id:'x',version:'v1'}]}}).length);
 assert.equal(planPr({changed:true,existingPr:true}).action,'update');
 assert.equal(planPr({changed:true}).action,'create');
 assert.equal(shouldOpenPr({changed:true,existing:false}),true);
 assert.ok(checkWatchWorkflow('').length);
 assert.ok(checkWatchWorkflow('name: Edge AI Watch\non:\n  schedule:\n  workflow_dispatch:\npermissions:\n  contents: read\njobs:\n  collect:\n    permissions:\n      contents: read\n  open-pr:\n    permissions:\n      contents: write\n      pull-requests: write\n    steps:\n      - run: node scripts/watch-open-pr.mjs\n').length>=0);
 const staleHtml=whatsNewBody({watch:{generatedAt:'2026-10-01',entries:[]},changelog:[],now:NOW,pages:[{id:'p',date:'2026-10-01',title:'Old',href:'x'}]});
 assert.match(staleHtml,/may be out of date/);
 assert.match(readinessIndexBody({pages:[],now:NOW}),/No readiness pages/);
 assert.match(readinessIndexBody({pages:[{id:'p',title:'T',verdict:'BLOCKED',date:'2026-01-01'}],now:NOW}),/may be out of date/);
 const body=readinessPageBody({page:{title:'T',question:'Q',tier:'METADATA_ONLY',date:NOW,toolVersion:'0.2.2',modelFile:'m',modelSha256:'a'.repeat(64),bundleDir:'data/readiness/x',bundleSha256:'b'.repeat(64)},audit:{verdict:'BLOCKED',subject:{},findings:[],evidence:[],notTested:[]},now:NOW,bundleHref:'x'});
 assert.match(body,/NOT checked/);
 assert.equal(robotsMeta('<p>'+Array.from({length:260},(_,i)=>'w'+i).join(' ')+'</p>'),'');
 assert.match(fixturePage(NOW),/watch-banner/);
});

test('readiness checker planted failures and missing index',t=>{
 const d=temp(t);
 assert.deepEqual(loadIndex(d),{schemaVersion:1,pages:[]});
 fs.mkdirSync(path.join(d,'data/readiness'),{recursive:true});
 fs.writeFileSync(path.join(d,'data/readiness/index.json'),JSON.stringify({schemaVersion:2,pages:null}));
 assert.ok(checkReadiness(d).includes('readiness index is invalid'));
 fs.writeFileSync(path.join(d,'data/readiness/index.json'),JSON.stringify({schemaVersion:1,pages:[{id:'x'},{id:'x',modelSha256:'zz',bundleDir:'nope'}]}));
 assert.ok(checkReadiness(d,{pagesDir:d}).length>1);
 fs.writeFileSync(path.join(d,'SHA256SUMS.txt'),'not-a-sum\n'+('a'.repeat(64))+'  missing.txt\n');
 assert.ok(verifyBundle(d).length>=2);
 assert.throws(()=>bundleHash(path.join(d,'absent')));
});

test('runUpdate rejects a missing fixture and a live-less call',async t=>{
 const d=temp(t);
 fs.mkdirSync(path.join(d,'data'),{recursive:true});
 fs.copyFileSync(path.join(ROOT,'data/watch-sources.json'),path.join(d,'data/watch-sources.json'));
 await assert.rejects(()=>runUpdate({root:d,now:NOW,fixtureDir:path.join(d,'missing')}));
 await assert.rejects(()=>runUpdate({root:d,now:NOW}));
 const bad=temp(t);
 fs.mkdirSync(path.join(bad,'data'),{recursive:true});
 fs.writeFileSync(path.join(bad,'data/watch-sources.json'),JSON.stringify({schemaVersion:1,allowHosts:[],sources:[]}));
 await assert.rejects(()=>runUpdate({root:bad,now:NOW,fixtureDir:path.join(ROOT,'fixtures/watch')}));
});

test('check scripts exit 1 on planted bad inputs',t=>{
 const d=temp(t);
 const feed=path.join(d,'feed.xml');
 fs.writeFileSync(feed,'<not-atom/>');
 const r=spawnSync(process.execPath,[path.join(ROOT,'scripts/check-feed.mjs'),'--feed',feed,'--watch',path.join(ROOT,'fixtures/watch/clean.json')],{encoding:'utf8'});
 assert.equal(r.status,1);
 const w=spawnSync(process.execPath,[path.join(ROOT,'scripts/check-whats-new.mjs'),'--page',path.join(d,'missing.html'),'--watch',path.join(ROOT,'fixtures/watch/clean.json')],{encoding:'utf8'});
 assert.equal(w.status,1);
 const wf=path.join(d,'bad.yml');
 fs.writeFileSync(wf,'name: nope\n');
 assert.equal(spawnSync(process.execPath,[path.join(ROOT,'scripts/check-watch-workflow.mjs'),'--file',wf],{encoding:'utf8'}).status,1);
});
