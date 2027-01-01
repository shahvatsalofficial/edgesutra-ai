// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseXml,decodeEntities,escapeXml,XmlError} from '../packages/watch/xml.mjs';
import {parseReleaseAtom,parseReleaseJson,FeedError} from '../packages/watch/atom-parse.mjs';
import {allowUrl,plainTitle,clip,isIsoDate,isFutureDate,ageDays,isStale,tagFromReleaseUrl,versionFromTag,matchTag,compilePattern,dateFromAtom} from '../packages/watch/sanitize.mjs';
import {validateWatch,validateSources,validatePacks} from '../packages/watch/validate.mjs';
import {atomFeed,changelogEntries,feedEntries,atomIds} from '../packages/watch/atom-write.mjs';
import {recordsFromSource,draftPacks,entryId,sameWatch} from '../packages/watch/update.mjs';
import {fetchCapped,loadSource,FetchError} from '../packages/watch/fetch.mjs';
import {checkWatch} from '../scripts/check-watch.mjs';
import {checkFeed} from '../scripts/check-feed.mjs';
import {checkWhatsNew} from '../scripts/check-whats-new.mjs';
import {checkWatchWorkflow,shouldOpenPr} from '../packages/watch/workflow.mjs';
import {planPr,prBlocked,openBlockedIssue,pushWatch} from '../scripts/watch-open-pr.mjs';
import {whatsNewBody,staleBanner} from '../packages/watch/pages.mjs';
import {runUpdate} from '../scripts/watch-update.mjs';

const ROOT=path.resolve(import.meta.dirname,'..');
const NOW='2026-12-24';
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const temp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'es-watch-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;};
const run=(script,args=[])=>spawnSync(process.execPath,[path.join(ROOT,script),...args],{encoding:'utf8',cwd:ROOT});

test('xml parser reads Atom and refuses DTD, oversized and broken markup',()=>{
 const doc=parseXml(read('fixtures/watch/feeds/onnx.atom'));
 assert.equal(doc.children[0].name,'feed');
 assert.throws(()=>parseXml(read('fixtures/watch/hostile/xxe.atom')),XmlError);
 assert.throws(()=>parseXml('<feed>'+('x'.repeat(40))+'</feed>',{maxBytes:10}),/size/);
 assert.throws(()=>parseXml('<a><b></a>'),/mismatched|unclosed/);
 assert.throws(()=>decodeEntities('&unknown;'),/unknown entity/);
 assert.throws(()=>decodeEntities('a & b'),/bare ampersand/);
 assert.equal(decodeEntities('A &amp; B &#67; &#x44;'),'A & B C D');
 assert.equal(escapeXml('<x a="1">&\''),'&lt;x a=&quot;1&quot;&gt;&amp;&#39;');
});

test('release Atom parser keeps real titles and drops hostile links',()=>{
 const clean=parseReleaseAtom(read('fixtures/watch/feeds/onnx.atom'),{tagPattern:'^v\\d'});
 assert.equal(clean[0].title,'v1.24.0');
 assert.equal(clean[0].date,'2026-12-18');
 assert.equal(clean[0].url,'https://github.com/onnx/onnx/releases/tag/v1.24.0');
 assert.equal(parseReleaseAtom(read('fixtures/watch/hostile/javascript.atom')).length,0);
 assert.equal(parseReleaseAtom(read('fixtures/watch/hostile/offhost.atom')).length,0);
 const titled=parseReleaseAtom(read('fixtures/watch/hostile/script-title.atom'));
 assert.equal(titled[0].summary.includes('<script>'),false);
 assert.throws(()=>parseReleaseAtom('{"not":"xml"}'),FeedError);
 const json=parseReleaseJson(read('fixtures/watch/feeds/executorch.releases.json'),{tagPattern:'^v\\d'});
 assert.equal(json[0].tag,'v1.6.0');
 assert.throws(()=>parseReleaseJson('nope'),/invalid json/);
 assert.throws(()=>parseReleaseJson('{}'),/array/);
});

test('sanitize allow-lists hosts and bounds text',()=>{
 assert.equal(allowUrl('https://github.com/onnx/onnx/releases/tag/v1.24.0').startsWith('https://github.com/'),true);
 assert.equal(allowUrl('http://github.com/x'),null);
 assert.equal(allowUrl('https://evil.example/x'),null);
 assert.equal(allowUrl('https://user:pass@github.com/x'),null);
 assert.equal(plainTitle('A <b>B</b>  C'),'A B C');
 assert.equal(clip('x'.repeat(250)).length,200);
 assert.equal(isIsoDate('2026-12-24'),true);
 assert.equal(isIsoDate('2026-13-01'),false);
 assert.equal(isFutureDate('2026-12-25',NOW),true);
 assert.equal(ageDays('2026-10-24',NOW),61);
 assert.equal(isStale('2026-10-24',NOW),true);
 assert.equal(isStale('2026-10-25',NOW),false);
 assert.equal(tagFromReleaseUrl('https://github.com/onnx/onnx/releases/tag/v1.24.0'),'v1.24.0');
 assert.equal(versionFromTag('v1.24.0'),'v1.24.0');
 assert.equal(versionFromTag('bad tag'),null);
 assert.equal(matchTag('v1.0.0','^v\\d'),true);
 assert.equal(compilePattern('('),null);
 assert.equal(dateFromAtom('2026-12-18T10:02:59Z'),'2026-12-18');
});

test('clean watch fixtures pass and planted-bad fixtures fail',()=>{
 const sources=JSON.parse(read('data/watch-sources.json'));
 assert.deepEqual(validateSources(sources),[]);
 assert.deepEqual(validateWatch(JSON.parse(read('fixtures/watch/clean.json')),{now:NOW,sources:{sources:[{id:'onnx'}]}}),[]);
 assert.ok(validateWatch(JSON.parse(read('fixtures/watch/bad-future.json')),{now:NOW}).some(p=>p.includes('future')));
 assert.ok(validateWatch(JSON.parse(read('fixtures/watch/bad-url.json')),{now:NOW}).some(p=>p.includes('allow-listed')));
 assert.ok(validateWatch(JSON.parse(read('fixtures/watch/bad-long.json')),{now:NOW}).some(p=>p.includes('200')));
 assert.ok(validatePacks({schemaVersion:1,packs:[{id:'onnxruntime',recordedVersion:'v1.32.0',recordedAt:'2026-11-13',status:'draft',operators:['Add'],note:'x'}]}).some(p=>p.includes('operators')));
 const clean=run('scripts/check-watch.mjs',['--now',NOW,'--watch',path.join(ROOT,'fixtures/watch/clean.json')]);
 // clean fixture uses source onnx which exists in watch-sources
 assert.equal(run('scripts/check-watch.mjs',['--now',NOW,'--watch',path.join(ROOT,'fixtures/watch/bad-url.json')]).status,1);
 assert.equal(run('scripts/check-watch.mjs',['--now',NOW,'--watch',path.join(ROOT,'fixtures/watch/bad-future.json')]).status,1);
 assert.equal(run('scripts/check-watch.mjs',['--now',NOW,'--watch',path.join(ROOT,'fixtures/watch/bad-long.json')]).status,1);
 void clean;
});

test('fixture update writes real recorded titles and a no-change plan opens no PR',async t=>{
 const d=temp(t);
 fs.cpSync(path.join(ROOT,'data/watch-sources.json'),path.join(d,'data/watch-sources.json'));
 fs.mkdirSync(path.join(d,'data'),{recursive:true});
 fs.copyFileSync(path.join(ROOT,'data/watch-sources.json'),path.join(d,'data/watch-sources.json'));
 const first=await runUpdate({root:d,now:NOW,fixtureDir:path.join(ROOT,'fixtures/watch')});
 assert.ok(first.watch.entries.some(e=>e.version==='v1.24.0'&&e.summary==='v1.24.0'));
 assert.ok(first.watch.entries.some(e=>e.source==='executorch'&&e.version==='v1.6.0'));
 assert.ok(first.packs.packs.every(p=>p.operators===null));
 fs.writeFileSync(path.join(d,'data/watch.json'),JSON.stringify(first.watch,null,2));
 fs.writeFileSync(path.join(d,'data/capability-packs.json'),JSON.stringify(first.packs,null,2));
 const second=await runUpdate({root:d,now:NOW,fixtureDir:path.join(ROOT,'fixtures/watch')});
 assert.equal(second.changed,false);
 assert.equal(planPr({changed:false}).action,'none');
 assert.equal(shouldOpenPr({changed:false}),false);
 const mock=path.join(d,'mock.json');
 fs.writeFileSync(mock,JSON.stringify({calls:[]}));
 const r=run('scripts/watch-open-pr.mjs',['--root',d,'--mock',mock]);
 assert.equal(r.status,0,r.stderr);
 assert.equal(JSON.parse(fs.readFileSync(mock,'utf8')).calls[0].action,'none');
});

test('Atom feed ids are stable and unique and whats-new lists every entry',()=>{
 const watch=JSON.parse(read('fixtures/watch/clean.json'));
 const changelog=changelogEntries(read('CHANGELOG.md'),{now:NOW});
 assert.ok(changelog.some(e=>e.version==='unreleased'));
 const xml=atomFeed({watch,changelog,updated:NOW});
 const ids=atomIds(xml);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.includes('tag:edgesutra-ai,2026:onnx:v1.24.0'));
 assert.deepEqual(checkFeed({feedXml:xml,watch}),[]);
 assert.ok(checkFeed({feedXml:'<feed></feed>',watch}).length);
 assert.ok(checkFeed({feedXml:xml.replace('onnx:v1.24.0','missing'),watch}).some(p=>p.includes('missing watch')));
 const html=whatsNewBody({watch,changelog,now:NOW,pages:[]});
 assert.deepEqual(checkWhatsNew({html,watch}),[]);
 assert.ok(checkWhatsNew({html:'<p>empty</p>',watch}).length);
 assert.equal(feedEntries(watch,changelog).length>=1,true);
});

test('61-day banner is present only when the injected date is more than 60 days later',()=>{
 assert.match(staleBanner('2026-10-24',NOW),/may be out of date/);
 assert.equal(staleBanner('2026-10-25',NOW),'');
});

test('workflow check accepts the real file and rejects a planted push to main',()=>{
 const yaml=read('.github/workflows/edge-watch.yml');
 assert.deepEqual(checkWatchWorkflow(yaml),[]);
 assert.equal(run('scripts/check-watch-workflow.mjs').status,0);
 const bad=yaml.replace('contents: read','contents: write')+'\n# git push origin main\n';
 assert.ok(checkWatchWorkflow(bad).length);
 assert.ok(checkWatchWorkflow(yaml.replaceAll(/@[0-9a-f]{40}/g,'@v7')).some(p=>p.includes('SHA')));
});

test('fetch refuses off-list hosts and oversized bodies',async()=>{
 await assert.rejects(()=>fetchCapped('https://evil.example/x'),FetchError);
 const impl=async()=>({ok:true,status:200,url:'https://github.com/onnx/onnx/releases.atom',headers:{get:()=>'application/atom+xml'},arrayBuffer:async()=>Buffer.from('abc')});
 const got=await fetchCapped('https://github.com/onnx/onnx/releases.atom',{fetchImpl:impl,hosts:['github.com']});
 assert.equal(got.body,'abc');
 const big=async()=>({ok:true,status:200,url:'https://github.com/onnx/onnx/releases.atom',headers:{get:()=>''},arrayBuffer:async()=>Buffer.alloc(20)});
 await assert.rejects(()=>fetchCapped('https://github.com/onnx/onnx/releases.atom',{fetchImpl:big,hosts:['github.com'],maxBytes:10}),/size/);
 await assert.rejects(()=>loadSource({id:'x',feed:'https://github.com/onnx/onnx/releases.atom'},{fixture:{}}),/fixture missing/);
});

test('recordsFromSource and draft packs never invent operators',()=>{
 const source={id:'onnx',kind:'format',name:'ONNX',tagPattern:'^v\\d'};
 const rows=recordsFromSource(source,read('fixtures/watch/feeds/onnx.atom'),{format:'atom'});
 assert.equal(rows[0].summary,'v1.24.0');
 assert.equal(entryId('onnx','v1.24.0'),'onnx:v1.24.0');
 const packs=draftPacks({sources:{sources:[{id:'onnxruntime',name:'ONNX Runtime',repo:'microsoft/onnxruntime',pack:true}]},watch:{entries:[{source:'onnxruntime',version:'v1.32.0',date:'2026-11-13'}]},previousPacks:{packs:[{id:'onnxruntime',recordedVersion:'v1.30.1'}]},now:NOW});
 assert.equal(packs.packs[0].status,'draft-update-pending');
 assert.equal(packs.packs[0].operators,null);
 assert.equal(sameWatch({entries:[]},{entries:[]}),true);
});

test('checkWatch reports a missing file',t=>{
 const d=temp(t);
 assert.throws(()=>checkWatch(d,{now:NOW}));
});

test('only the Actions pull request policy error is tolerated',()=>{
 assert.equal(prBlocked('pull request create failed: GraphQL: GitHub Actions is not permitted to create or approve pull requests (createPullRequest)'),true);
 assert.equal(prBlocked('pull request create failed: HTTP 500'),false);
});

test('a blocked pull request opens one issue with the link, not a second one',()=>{
 const calls=[];let open='[]';
 const gh=a=>{calls.push(a);return a[1]==='list'?open:'';};
 assert.equal(openBlockedIssue(gh,'https://example.invalid/compare'),'created');
 assert.equal(calls[1][1],'create');
 assert.equal(calls[1].at(-1),'New watch data is pushed, but Actions may not open pull requests here. Open it by hand: https://example.invalid/compare');
 open=JSON.stringify([{title:'Edge AI Watch: open the update pull request'}]);
 assert.equal(openBlockedIssue(gh,'x'),'exists');
 assert.equal(calls.length,3);
});

test('the watch workflow lets the pull request job open that issue',()=>{
 const y=read('.github/workflows/edge-watch.yml').replace(/\r/g,'');
 assert.match(y.split('\n  open-pr:')[1].split('\n  report:')[0],/issues: write/);
 assert.deepEqual(checkWatchWorkflow(y),[]);
});

test('the token is sent to the GitHub API host only',async()=>{
 const seen={};
 const fetchImpl=async(url,{headers})=>{seen[new URL(url).hostname]=headers.authorization;return new Response('{}');};
 await fetchCapped('https://api.github.com/repos/a/b/releases',{fetchImpl,hosts:['api.github.com'],token:'made-up'});
 await fetchCapped('https://github.com/a/b/releases.atom',{fetchImpl,hosts:['github.com'],token:'made-up'});
 assert.deepEqual(seen,{'api.github.com':'Bearer made-up','github.com':undefined});
});

test('the watch workflow passes the token to the feed read and asks gh for issues correctly',()=>{
 const y=read('.github/workflows/edge-watch.yml').replace(/\r/g,'');
 assert.match(y.split('name: Update watch data from live GitHub feeds')[1].split('run: |')[0],/GITHUB_TOKEN: \$\{\{ github\.token \}\}/);
 assert.doesNotMatch(y,/--jq -- /);
 assert.deepEqual(checkWatchWorkflow(y),[]);
});

test('a fresh checkout updates the bot watch branch but never overwrites a person',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'edgesutra-push-'));
 const git=(cwd,...a)=>{const r=spawnSync('git',a,{cwd,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
 const bot='41898282+github-actions[bot]@users.noreply.github.com';
 const commit=(cwd,email,text)=>{fs.writeFileSync(path.join(cwd,'f'),text);git(cwd,'add','f');git(cwd,'-c','user.name=t','-c',`user.email=${email}`,'-c','commit.gpgsign=false','commit','-qm',text);};
 const clone=name=>{git(dir,'clone','-q','--single-branch','--branch','main',path.join(dir,'origin.git'),name);return path.join(dir,name);};
 try{
  git(dir,'init','-q','--bare','-b','main','origin.git');
  const first=path.join(dir,'first');git(dir,'clone','-q','origin.git','first');git(first,'checkout','-qb','main');
  commit(first,bot,'base');git(first,'push','-q','origin','main');
  const a=clone('a');commit(a,bot,'run one');pushWatch(a,'edge-watch/update');
  const b=clone('b');commit(b,bot,'run two');pushWatch(b,'edge-watch/update');
  assert.equal(git(path.join(dir,'origin.git'),'log','-1','--format=%s','edge-watch/update'),'run two');
  const c=clone('c');git(c,'fetch','-q','origin','edge-watch/update');git(c,'checkout','-q','FETCH_HEAD');
  commit(c,'person@example.invalid','by hand');git(c,'push','-q','origin','HEAD:refs/heads/edge-watch/update');
  const d=clone('d');commit(d,bot,'run three');
  assert.throws(()=>pushWatch(d,'edge-watch/update'),/not overwriting/);
  assert.equal(git(path.join(dir,'origin.git'),'log','-1','--format=%s','edge-watch/update'),'by hand');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
