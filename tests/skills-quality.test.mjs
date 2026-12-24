// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Skill linter, golden-prompt evals and IDE file-presence check: each check has a clean and a planted-bad case.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {lintSkills,frontmatter} from '../scripts/lint-skills.mjs';
import {evaluateSkills} from '../scripts/eval-skills.mjs';
import {checkIdeFiles} from '../scripts/check-ide-files.mjs';
import {installSkills} from '../packages/core/install.mjs';

const made=[];
const temp=()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'es q '));made.push(d);return d;};
after(()=>{for(const d of made)fs.rmSync(d,{recursive:true,force:true});});
const script=(name,...a)=>spawnSync(process.execPath,[path.resolve('scripts',name),...a],{encoding:'utf8',timeout:120000});
const skills=fs.readdirSync('skills').filter(n=>fs.existsSync(path.join('skills',n,'SKILL.md')));
const copy=()=>{const d=temp();fs.cpSync('skills',d,{recursive:true});return d;};
const edit=(root,rel,from,to)=>{const f=path.join(root,rel),s=fs.readFileSync(f,'utf8');assert.ok(s.includes(from),`${rel} lacks ${from}`);fs.writeFileSync(f,s.replace(from,()=>to));};
const append=(root,rel,text)=>fs.appendFileSync(path.join(root,rel),text);
const PRIME='edgesutra-prime/SKILL.md';

test('lint-skills: all 20 shipped skills are clean (exit 0)',()=>{
 assert.equal(skills.length,20);
 assert.deepEqual(lintSkills('skills'),[]);
 const r=script('lint-skills.mjs');assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/20 skills/);
});

test('lint-skills: the committed negative fixture exits 1 and names each problem',()=>{
 const r=script('lint-skills.mjs','--root','fixtures/skills-negative');
 assert.equal(r.status,1,r.stdout);
 for(const why of [/does not match folder/,/trigger phrase/,/placeholder/,/unknown command "deploy"/,/unresolved reference/])assert.match(r.stderr,why);
});

const PLANTS={
 'no frontmatter':[r=>edit(r,PRIME,'---\n',''),/frontmatter/],
 'unsupported frontmatter line':[r=>edit(r,PRIME,'---\n','---\n  nested: x\n'),/frontmatter/],
 'unknown frontmatter field':[r=>edit(r,PRIME,'---\n','---\ncolor: red\n'),/unknown frontmatter field "color"/],
 'missing description':[r=>edit(r,PRIME,'description:','summary:'),/missing "description"/],
 'name mismatch':[r=>edit(r,PRIME,'name: edgesutra-prime','name: edgesutra-other'),/does not match folder/],
 'long description':[r=>edit(r,PRIME,'description: ','description: '+'x'.repeat(500)),/longer than 500/],
 'no trigger phrase':[r=>edit(r,PRIME,'Use when','For when'),/trigger phrase/],
 'placeholder TODO':[r=>append(r,PRIME,'\nTODO write this\n'),/placeholder/],
 'placeholder braces':[r=>append(r,PRIME,'\nDevice: {{device}}\n'),/placeholder/],
 'placeholder angle':[r=>append(r,PRIME,'\nDevice: <your device>\n'),/placeholder/],
 'unknown command':[r=>append(r,PRIME,'\n`edgesutra deploy`\n'),/unknown command "deploy"/],
 'unknown command via npx':[r=>append(r,PRIME,'\nRun npx edgesutra-ai flash now.\n'),/unknown command "flash"/],
 'unknown command in a fence':[r=>append(r,PRIME,'\n```bash\nnode packages/cli/index.mjs flash\n```\n'),/unknown command "flash"/],
 'unknown option':[r=>append(r,PRIME,'\n`edgesutra check --turbo`\n'),/unknown option "--turbo" for "check"/],
 'broken link':[r=>append(r,PRIME,'\n[x](../edgesutra-shared/references/absent.md)\n'),/unresolved reference/],
 'broken code path':[r=>append(r,PRIME,'\nSee `references/absent.json`.\n'),/unresolved reference/],
 'reference leaving the skills folder':[r=>append(r,PRIME,'\n[x](../../package.json)\n'),/unresolved reference|leaves the skills folder/],
 'broken link in a shared reference':[r=>append(r,'edgesutra-shared/references/cli.md','\n[x](absent.md)\n'),/cli\.md: unresolved reference/],
 'folder without SKILL.md':[r=>fs.mkdirSync(path.join(r,'edgesutra-empty')),/missing SKILL\.md/],
 'oversized file':[r=>append(r,PRIME,'x'.repeat(70000)),/larger than/],
};
for(const [name,[plant,why]] of Object.entries(PLANTS))test(`lint-skills: planted ${name} is reported`,()=>{
 const root=copy();plant(root);assert.match(lintSkills(root).join('\n'),why);
});

test('lint-skills: bad --root and empty tree exit 1',()=>{
 assert.equal(script('lint-skills.mjs','--root',path.join(temp(),'absent')).status,1);
 assert.equal(script('lint-skills.mjs','--root',temp()).status,1);
 assert.equal(script('lint-skills.mjs','--root').status,1);
 assert.equal(script('lint-skills.mjs','--nope').status,1);
});

test('frontmatter parses quoted values and CRLF',()=>{
 assert.deepEqual(frontmatter('---\r\nname: a\r\ndescription: "b: c"\r\n---\r\nbody').fields,{name:'a',description:'b: c'});
});

test('evals: every shipped skill passes (exit 0)',()=>{
 const r=evaluateSkills('skills',{base:'.'});
 assert.deepEqual(r.problems,[]);assert.equal(r.skills,20);assert.ok(r.cases>=20);assert.ok(r.mistakes>=5);
 const run=script('eval-skills.mjs');assert.equal(run.status,0,run.stderr);assert.match(run.stdout,/no model was called/);
});

test('evals: removing any must-not-claim guard from any skill makes its eval fail',()=>{
 const root=copy();let removed=0;
 for(const name of skills){
  const file=path.join(root,name,'SKILL.md'),original=fs.readFileSync(file,'utf8');
  const {cases}=JSON.parse(fs.readFileSync(path.join(root,name,'evals.json'),'utf8'));
  for(const guard of cases.flatMap(c=>c.mustNotClaim.map(m=>m.guard))){
   assert.ok(original.includes(guard),`${name}: ${guard}`);
   fs.writeFileSync(file,original.replaceAll(guard,''));
   const {problems}=evaluateSkills(root,{base:'.'});
   assert.ok(problems.some(p=>p.startsWith(`${name}:`)&&p.includes('guard')),`${name} still passes without: ${guard}`);
   removed++;fs.writeFileSync(file,original);
  }
 }
 assert.ok(removed>=20);
});

const EVAL='edgesutra-latency-lab/evals.json';
const json=(root,rel,fn)=>{const f=path.join(root,rel),v=JSON.parse(fs.readFileSync(f,'utf8'));fs.writeFileSync(f,JSON.stringify(fn(v)??v));};
const EVAL_PLANTS={
 'forbidden claim in the skill':[r=>{const c=JSON.parse(fs.readFileSync(path.join(r,EVAL),'utf8')).cases.find(c=>c.mustNotClaim.length);append(r,'edgesutra-latency-lab/SKILL.md',`\nIn short, ${c.mustNotClaim[0].claim}.\n`);},/forbidden claim/],
 'missing mention':[r=>json(r,EVAL,v=>{v.cases[0].mustMention.push('quantum annealing');}),/does not mention/],
 'guard that is not a prohibition':[r=>json(r,EVAL,v=>{v.cases[0].mustNotClaim=[{claim:'zzz',guard:'Latency Lab'}];}),/must start with/],
 'no evals file':[r=>fs.rmSync(path.join(r,EVAL)),/evals\.json/],
 'broken JSON':[r=>fs.writeFileSync(path.join(r,EVAL),'{'),/evals\.json/],
 'wrong skill name':[r=>json(r,EVAL,v=>{v.skill='x';}),/skill must be/],
 'no cases':[r=>json(r,EVAL,v=>{v.cases=[];}),/1\.\.50 cases/],
 'bad case shape':[r=>json(r,EVAL,v=>{v.cases[0].input='';}),/invalid case/],
 'duplicate case id':[r=>json(r,EVAL,v=>{v.cases.push(v.cases[0]);}),/duplicate case/],
 'no must-not-claim at all':[r=>json(r,EVAL,v=>{for(const c of v.cases)c.mustNotClaim=[];}),/no must-not-claim/],
 'mistake without its case':[r=>json(r,'real-mistakes.json',v=>{v[0].case='absent';}),/real-mistakes\.json/],
 'mistake with invented evidence':[r=>json(r,'real-mistakes.json',v=>{v[0].evidence='never happened';}),/evidence not found/],
 'mistake evidence outside the repository':[r=>json(r,'real-mistakes.json',v=>{v[0].source='../secret';}),/invalid entry/],
 'mistake list not a list':[r=>json(r,'real-mistakes.json',()=>({})),/real-mistakes\.json/],
};
for(const [name,[plant,why]] of Object.entries(EVAL_PLANTS))test(`evals: planted ${name} fails`,()=>{
 const root=copy();plant(root);assert.match(evaluateSkills(root,{base:'.'}).problems.join('\n'),why);
});

test('eval-skills: planted tree exits 1',()=>{
 const root=copy();fs.rmSync(path.join(root,EVAL));
 assert.equal(script('eval-skills.mjs','--root',root).status,1);
 assert.equal(script('eval-skills.mjs','--root',temp()).status,1);
 assert.equal(script('eval-skills.mjs','--nope').status,1);
});

test('check-ide-files: shipped docs and all seven installs verify (exit 0)',()=>{
 assert.deepEqual(checkIdeFiles(),[]);
 const r=script('check-ide-files.mjs');assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/native activation NOT_TESTED/);
});

test('check-ide-files: a missing installed file exits 1, a complete install exits 0',()=>{
 const p=temp();installSkills('cursor',p);const args=['--project',p,'--ide','cursor'];
 assert.equal(script('check-ide-files.mjs',...args).status,0);
 fs.rmSync(path.join(p,'.cursor/rules/edgesutra.mdc'));
 const r=script('check-ide-files.mjs',...args);assert.equal(r.status,1);assert.match(r.stderr,/edgesutra\.mdc: missing/);
 assert.equal(script('check-ide-files.mjs','--project',p,'--ide','vim').status,1);
 assert.equal(script('check-ide-files.mjs','--project',p).status,1);
});

test('check-ide-files: a doc that overclaims or omits an IDE exits 1',()=>{
 const good=fs.readFileSync('docs/IDE_COMPATIBILITY.md','utf8');
 for(const bad of [good.replace(/\| Cursor \|(.*)NOT_TESTED/,'| Cursor |$1VERIFIED'),good.replace(/^\| Codex \|.*$/m,''),good.replace('`.cursor/rules/edgesutra.mdc`','')]){
  assert.notEqual(bad,good);
  const f=path.join(temp(),'d.md');fs.writeFileSync(f,bad);
  assert.equal(script('check-ide-files.mjs','--docs',f).status,1);
 }
});
