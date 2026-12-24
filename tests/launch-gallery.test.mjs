// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Gallery, launch-draft, no-social-posting and job-summary checks: each has a clean and a planted-bad case.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {checkGallery,validate} from '../scripts/check-gallery.mjs';
import {checkLaunch} from '../scripts/check-launch.mjs';
import {checkNoSocial} from '../scripts/check-no-social.mjs';
import {summaryMarkdown} from '../scripts/action-summary.mjs';
import {galleryBody} from '../documents/site/share-pages.mjs';

const ROOT=path.resolve(import.meta.dirname,'..');
const temp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'es-lg-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;};
const run=(script,...a)=>spawnSync(process.execPath,[path.join(ROOT,'scripts',script),...a],{encoding:'utf8'});
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const entry={id:'sample-one',model:'tiny-model',device:'Raspberry Pi 5',tier:'STATIC_MATCH',verdict:'REVIEW_REQUIRED',toolVersion:'0.2.2',date:'2026-12-24',contributor:'octocat'};
const gallery=(t,entries,extra={})=>{const f=path.join(temp(t),'g.json');fs.writeFileSync(f,JSON.stringify({schemaVersion:1,entries,...extra}));return f;};

test('the committed gallery and template are valid',t=>{
 assert.deepEqual(checkGallery(path.join(ROOT,'data/gallery.json')),[]);
 const template=JSON.parse(read('data/gallery.template.json'));
 assert.deepEqual(checkGallery(gallery(t,[template])),[]);
 const r=run('check-gallery.mjs');assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/gallery check passed/);
});

test('a PR entry without an evidence tier or with a leak exits 1',t=>{
 const {tier,...noTier}=entry;
 const bad=[[[noTier],/tier/],[[{...entry,notes:'see C:\\Users\\bob\\run'}],/leak|pattern/],[[{...entry,device:'/home/bob/board'}],/leak|pattern/],[[{...entry,notes:'ran on 192.168.0.4'}],/leak/],[[{...entry,tier:'MEASURED_ON_DEVICE'}],/tier/],
  [[{...entry,tier:'NOT_RUN',verdict:'REVIEW_REQUIRED'}],/verdict/],[[{...entry,tier:'BLOCKED'}],/verdict/],[[{...entry,notes:'it is compatible and passed'}],/claim word/],[[entry,entry],/duplicate id/],[[{...entry,secret:'x'}],/not allowed/],[[{...entry,date:'today'}],/date/]];
 for(const [entries,why] of bad){
  const f=gallery(t,entries),r=run('check-gallery.mjs',f);
  assert.equal(r.status,1,JSON.stringify(entries));assert.match(r.stderr,why);
 }
 assert.equal(run('check-gallery.mjs',path.join(ROOT,'nope.json')).status,1);
 const broken=path.join(temp(t),'b.json');fs.writeFileSync(broken,'{');assert.equal(run('check-gallery.mjs',broken).status,1);
 assert.ok(checkGallery(gallery(t,[],{extra:1})).length);
});

test('the mini schema validator covers the keywords the schema uses',()=>{
 assert.deepEqual(validate({type:'integer',const:1},1),[]);
 for(const [schema,value] of [[{type:'string',minLength:2},'a'],[{type:'string',maxLength:1},'ab'],[{type:'array',maxItems:0},[1]],[{type:'object',required:['a']},{}],[{type:'array'},{}],[{const:1},2],[{enum:['a']},'b']])
  assert.ok(validate(schema,value).length,JSON.stringify(schema));
});

test('gallery page lists entries, escapes them and handles an empty list',()=>{
 const html=galleryBody({entries:[{...entry,model:'<img src=x>',notes:'n & m'}]},'https://example.test/repo');
 assert.ok(html.includes('&lt;img src=x&gt;'));assert.ok(!html.includes('<img src=x>'));assert.ok(html.includes('n &amp; m'));assert.ok(html.includes('STATIC_MATCH'));
 assert.match(galleryBody({entries:[]},'https://example.test/repo'),/No results yet/);
 const linked=galleryBody({entries:[{...entry,link:'https://github.com/octocat/demo/tree/main/edge-audit',notes:undefined}]},'https://example.test/repo');
 assert.match(linked,/report<\/a>/);
});

const launchCopy=t=>{const d=temp(t);for(const p of ['docs/launch','docs/proof','examples/reports/comparison.json','agents/manifest.json','package.json'])fs.cpSync(path.join(ROOT,p),path.join(d,p),{recursive:true});return d;};
const edit=(d,f,fn)=>{const p=path.join(d,f);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')));};

test('every launch draft passes the claim linter',t=>{
 assert.deepEqual(checkLaunch(ROOT),[]);
 const r=run('check-launch.mjs',launchCopy(t));assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/launch check passed: 10 drafts/);
});

test('planted launch problems exit 1',t=>{
 const plants={
  'unsupported number':[d=>edit(d,'docs/launch/linkedin.md',s=>s+'\nIt is 37% smaller.\n'),/unsupported number 37/],
  'speed claim':[d=>edit(d,'docs/launch/x.md',s=>s+'\nThe fastest check.\n'),/banned claim/],
  'multiplier':[d=>edit(d,'docs/launch/show-hn.md',s=>s+'\n2x faster.\n'),/banned claim/],
  'wrong licence':[d=>edit(d,'docs/launch/devto-article.md',s=>s+'\nMIT licensed.\n'),/banned claim/],
  'long HN title':[d=>edit(d,'docs/launch/show-hn.md',s=>s.replace(/^Title: .*$/m,'Title: Show HN: '+'a'.repeat(90))),/title is \d+ characters/],
  'missing title':[d=>edit(d,'docs/launch/show-hn.md',s=>s.replace(/^Title: .*$/m,'')),/needs a Title/],
  'long X post':[d=>edit(d,'docs/launch/x.md',s=>s.replace('--- post ---\n','--- post ---\n'+'a'.repeat(300)+'\n')),/post 1 is \d+ characters/],
  'long LinkedIn':[d=>edit(d,'docs/launch/linkedin.md',s=>s+'word '.repeat(700)),/LinkedIn post is/],
  'no repo URL':[d=>edit(d,'docs/launch/reddit-embedded.md',s=>s.replaceAll('https://github.com/shahvatsalofficial/edgesutra-ai','the repo')),/repository URL/],
  'no limits section':[d=>edit(d,'docs/launch/reddit-localllama.md',s=>s.replaceAll('Not measured','Other').replaceAll('not measured','other')),/Not measured/],
  'stale fact':[d=>edit(d,'docs/launch/facts.json',s=>s.replace('"value": "0.2.2"','"value": "9.9.9"')),/fact version/],
  'fact without source':[d=>edit(d,'docs/launch/facts.json',s=>s.replace('"pointer": "/version"','"pointer": "/nope"')),/fact version/],
  'count fact on a non-array':[d=>edit(d,'docs/launch/facts.json',s=>s.replace('"pointer": "/roles", "count": true','"pointer": "/project", "count": true')),/fact skills/],
  'missing draft':[d=>fs.rmSync(path.join(d,'docs/launch/x.md')),/x\.md: missing/],
 };
 for(const [name,[plant,why]] of Object.entries(plants)){
  const d=launchCopy(t);plant(d);const r=run('check-launch.mjs',d);
  assert.equal(r.status,1,name+r.stdout);assert.match(r.stderr,why,name);
 }
});

test('no workflow or script posts to a social network; a planted call exits 1',t=>{
 assert.deepEqual(checkNoSocial(ROOT),[]);
 const clean=run('check-no-social.mjs');assert.equal(clean.status,0,clean.stderr);
 for(const [file,text] of [['.github/workflows/post.yml','run: curl -X POST https://api.twitter.com/2/tweets'],['scripts/post.mjs',"fetch('https://api.linkedin.com/v2/ugcPosts')"],['scripts/r.py','praw.Reddit().subreddit("x").submit("t")'],['packages/p.mjs',"fetch('https://dev.to/api/articles')"],['.github/workflows/a.yml','uses: ethomson/send-tweet-action@v1']]){
  const d=temp(t);fs.mkdirSync(path.join(d,path.dirname(file)),{recursive:true});fs.writeFileSync(path.join(d,file),text);
  const r=run('check-no-social.mjs',d);assert.equal(r.status,1,file);assert.ok(r.stderr.includes(file));
 }
});

test('the job summary shows the result as escaped text and states what is not run',t=>{
 const md=summaryMarkdown({model:'a|b',device:'<d>',tier:'STATIC_MATCH',verdict:'REVIEW_REQUIRED',version:'0.2.2'});
 assert.ok(md.includes('a\\|b'));assert.ok(md.includes('&lt;d&gt;'));assert.match(md,/Not run on the device/);
 const d=temp(t),out=path.join(d,'s.md'),b=path.join(d,'bundle');
 assert.equal(spawnSync(process.execPath,[path.join(ROOT,'packages/cli/index.mjs'),'audit','--out',b,'--runs','2','--iterations','2','--inputs','3']).status,0);
 assert.equal(run('action-summary.mjs',b,out).status,0);assert.match(fs.readFileSync(out,'utf8'),/STATIC_MATCH/);
 assert.equal(run('action-summary.mjs',path.join(d,'none'),out).status,1);
 assert.equal(run('action-summary.mjs').status,1);
 const action=read('actions/share-card/action.yml');
 assert.ok(!/run:[^\n]*\$\{\{\s*inputs/.test(action),'inputs must not be interpolated into shell');
 assert.match(action,/upload-artifact@[0-9a-f]{40}/);
});
