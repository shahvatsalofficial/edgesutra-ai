// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Installer lifecycle: install, list, dry-run, update, uninstall, install record and path safety.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {installSkills,updateSkills,uninstallSkills,listSkills,desiredFiles,hashText,MANIFEST,SKILLS,TARGETS,VARIANTS} from '../packages/core/install.mjs';
import {trySymlink} from './helpers.mjs';

const made=[];
const temp=(name='es i ')=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),name));made.push(d);return d;};
after(()=>{for(const d of made)fs.rmSync(d,{recursive:true,force:true});});

const CLI=path.resolve('packages/cli/index.mjs');
const cli=(...a)=>spawnSync(process.execPath,[CLI,...a,'--json'],{encoding:'utf8',timeout:60000});
const at=(p,rel)=>path.join(p,...rel.split('/'));
const read=(p,rel)=>fs.readFileSync(at(p,rel),'utf8');
const put=(p,rel,text)=>{fs.mkdirSync(path.dirname(at(p,rel)),{recursive:true});fs.writeFileSync(at(p,rel),text);};
const record=p=>JSON.parse(read(p,MANIFEST));
const setRecord=(p,fn)=>{const r=record(p);fn(r);put(p,MANIFEST,JSON.stringify(r));};
// Every path and content under a project, to prove that nothing changed.
const snapshot=p=>JSON.stringify(fs.readdirSync(p,{recursive:true}).map(String).sort().map(f=>[f,fs.statSync(path.join(p,f)).isFile()?fs.readFileSync(path.join(p,f),'utf8'):null]));
const PRIME='.claude/skills/edgesutra-prime/SKILL.md';
// A tiny source tree, used to simulate a newer package version.
function source(files){const d=temp('es-src-');for(const [rel,text] of Object.entries(files))put(d,rel,text);return d;}
const skill=(name,body='body')=>`---\nname: ${name}\ndescription: Use when testing ${name}.\n---\n${body}\n`;
const V1={'edgesutra-a/SKILL.md':skill('edgesutra-a'),'edgesutra-b/SKILL.md':skill('edgesutra-b'),'edgesutra-a/refs/x.md':'x1\n','edgesutra-a/evals.json':'{}'};

test('install copies skills and supporting files, never evals.json, and records version and hashes',()=>{
 const p=temp(),r=installSkills('claude',p);
 assert.ok(r.count>=20);assert.equal(r.nativeActivation,'NOT_TESTED');
 assert.ok(fs.existsSync(at(p,'.claude/skills/edgesutra-shared/references/evidence-statuses.md')));
 assert.ok(!fs.readdirSync(at(p,'.claude/skills'),{recursive:true}).map(String).some(f=>f.endsWith('evals.json')));
 const entry=record(p).installs.claude;
 assert.match(entry.version,/^\d+\.\d+\.\d+$/);
 for(const [rel,hash] of Object.entries(entry.files))assert.equal(hashText(fs.readFileSync(at(p,rel))),hash,rel);
});

test('dry-run writes nothing for install, update and uninstall',()=>{
 const p=temp(),empty=snapshot(p);
 const plan=installSkills('cursor',p,{dryRun:true});
 assert.ok(plan.written.length>20&&plan.dryRun);assert.equal(snapshot(p),empty);
 installSkills('claude',p);put(p,PRIME,'mine');
 const before=snapshot(p);
 assert.ok(updateSkills('claude',p,{dryRun:true,force:true}).updated.includes(PRIME));
 assert.ok(uninstallSkills('claude',p,{dryRun:true}).removed.length>20);
 assert.equal(snapshot(p),before);
});

test('update refuses to overwrite a user-edited file without --force and writes nothing at all',()=>{
 const src=source(V1),p=temp();installSkills('claude',p,{source:src});
 put(p,'.claude/skills/edgesutra-a/SKILL.md','user edit');put(src,'edgesutra-b/SKILL.md',skill('edgesutra-b','v2'));
 const before=snapshot(p);
 assert.throws(()=>updateSkills('claude',p,{source:src}),e=>e.code==='ES-E3007'&&e.message.includes('edgesutra-a/SKILL.md'));
 assert.equal(snapshot(p),before);
 const r=updateSkills('claude',p,{source:src,force:true});
 assert.equal(r.updated.length,2);assert.equal(read(p,'.claude/skills/edgesutra-a/SKILL.md'),skill('edgesutra-a'));
 assert.equal(updateSkills('claude',p,{source:src}).updated.length,0,'second update is a no-op');
});

test('update adds, restores and retires files; edited retired files are kept',()=>{
 const src=source(V1),p=temp();installSkills('claude',p,{source:src});
 fs.rmSync(at(p,'.claude/skills/edgesutra-b/SKILL.md'));
 put(src,'edgesutra-c/SKILL.md',skill('edgesutra-c'));
 let r=updateSkills('claude',p,{source:src});
 assert.deepEqual(r.written.sort(),['.claude/skills/edgesutra-b/SKILL.md','.claude/skills/edgesutra-c/SKILL.md']);
 put(p,'.claude/skills/edgesutra-a/refs/x.md','mine');
 fs.rmSync(path.join(src,'edgesutra-a'),{recursive:true});fs.rmSync(path.join(src,'edgesutra-c'),{recursive:true});
 r=updateSkills('claude',p,{source:src});
 assert.deepEqual(r.removed.sort(),['.claude/skills/edgesutra-a/SKILL.md','.claude/skills/edgesutra-c/SKILL.md']);
 assert.deepEqual(r.kept,['.claude/skills/edgesutra-a/refs/x.md']);
 assert.ok(!fs.existsSync(at(p,'.claude/skills/edgesutra-c'))&&fs.existsSync(at(p,'.claude/skills/edgesutra-a/refs/x.md')));
});

test('update never overwrites a file this tool did not install, even with --force',()=>{
 const src=source(V1),p=temp();installSkills('claude',p,{source:src});
 put(p,'.claude/skills/edgesutra-c/SKILL.md','not ours');put(src,'edgesutra-c/SKILL.md',skill('edgesutra-c'));
 const r=updateSkills('claude',p,{source:src,force:true});
 assert.deepEqual(r.skipped,['.claude/skills/edgesutra-c/SKILL.md']);
 assert.equal(read(p,'.claude/skills/edgesutra-c/SKILL.md'),'not ours');
});

test('CRLF conversion of an installed file is not treated as a user edit',()=>{
 const p=temp();installSkills('claude',p);put(p,PRIME,read(p,PRIME).replace(/\n/g,'\r\n'));
 assert.equal(updateSkills('claude',p).updated.length,0);
 assert.ok(uninstallSkills('claude',p).removed.includes(PRIME));
});

test('uninstall removes only tracked files and the directories it created',()=>{
 const p=temp();put(p,'.claude/settings.json','{}');installSkills('claude',p);
 put(p,'.claude/skills/my-own/SKILL.md','mine');put(p,'.claude/skills/edgesutra-prime/notes.md','mine');
 const r=uninstallSkills('claude',p);
 assert.ok(r.removed.length>20);assert.deepEqual(r.kept,[]);
 assert.deepEqual(fs.readdirSync(p,{recursive:true}).map(f=>String(f).replaceAll('\\','/')).filter(f=>fs.statSync(at(p,f)).isFile()).sort(),
  ['.claude/settings.json','.claude/skills/edgesutra-prime/notes.md','.claude/skills/my-own/SKILL.md']);
});

test('uninstall keeps edited files until --force, then removes the record',()=>{
 const p=temp();installSkills('claude',p);put(p,PRIME,'mine');
 assert.deepEqual(uninstallSkills('claude',p).kept,[PRIME]);
 assert.equal(read(p,PRIME),'mine');assert.deepEqual(Object.keys(record(p).installs.claude.files),[PRIME]);
 assert.deepEqual(uninstallSkills('claude',p,{force:true}).removed,[PRIME]);
 assert.deepEqual(fs.readdirSync(p),[]);
});

test('two IDEs share one record; uninstalling one leaves the other',()=>{
 const p=temp();installSkills('claude',p);installSkills('codex',p);uninstallSkills('claude',p);
 assert.deepEqual(Object.keys(record(p).installs),['codex']);
 assert.ok(fs.existsSync(at(p,'.agents/skills/edgesutra-prime/SKILL.md'))&&!fs.existsSync(at(p,'.claude')));
});

test('list shows available skills and per-file state',()=>{
 const p=temp();
 assert.deepEqual(listSkills().installs,[]);assert.ok(listSkills().skills.length>=20);
 assert.deepEqual(listSkills({project:p}).installs,[]);
 installSkills('claude',p);installSkills('codex',p);put(p,PRIME,'mine');fs.rmSync(at(p,'.claude/skills/edgesutra-device-atlas/SKILL.md'));
 const [claude]=listSkills({project:p,ide:'claude'}).installs;
 assert.deepEqual([claude.ide,claude.modified,claude.missing],['claude',[PRIME],['.claude/skills/edgesutra-device-atlas/SKILL.md']]);
 assert.equal(listSkills({project:p}).installs.length,2);
 assert.throws(()=>listSkills({ide:'vim'}),/Unsupported IDE/);
});

test('Cursor gets an .mdc rule and Copilot gets copilot-instructions.md, with links that resolve',()=>{
 assert.deepEqual(VARIANTS,{cursor:'.cursor/rules/edgesutra.mdc',copilot:'.github/copilot-instructions.md'});
 for(const [ide,rel] of Object.entries(VARIANTS)){
  const p=temp();assert.ok(installSkills(ide,p).written.includes(rel));
  const text=read(p,rel),links=[...text.matchAll(/\]\(([^)]+)\)/g)].map(m=>m[1]);
  assert.ok(links.length>20,ide);
  for(const link of links)assert.ok(fs.existsSync(path.resolve(path.dirname(at(p,rel)),link)),`${ide} ${link}`);
  assert.equal(text.startsWith('---\ndescription: '),ide==='cursor');
 }
});

test('an existing copilot-instructions.md is never touched, not even with --force or uninstall',()=>{
 const p=temp(),rel=VARIANTS.copilot;put(p,rel,'my own instructions');
 assert.deepEqual(installSkills('copilot',p).skipped,[rel]);
 assert.deepEqual(updateSkills('copilot',p,{force:true}).skipped,[rel]);
 uninstallSkills('copilot',p,{force:true});
 assert.equal(read(p,rel),'my own instructions');
});

test('install does not clobber: a second install or an existing skill folder is refused, nothing written',()=>{
 const p=temp();put(p,'.claude/skills/edgesutra-prime/keep.txt','k');const before=snapshot(p);
 assert.throws(()=>installSkills('claude',p),/Existing skill would be overwritten: edgesutra-prime/);
 assert.throws(()=>installSkills('claude',p,{dryRun:true}),/overwritten/);
 assert.equal(snapshot(p),before);
});

test('a 0.2.2 install without a record is adopted by update and then upgraded',()=>{
 const src=source(V1),p=temp();
 put(p,'.claude/skills/edgesutra-a/SKILL.md','old release\n');put(p,'.claude/skills/edgesutra-b/SKILL.md','edited by user\n');
 const r=updateSkills('claude',p,{source:src,legacy:{'edgesutra-a/SKILL.md':hashText('old release\n'),'edgesutra-b/SKILL.md':hashText('old b\n')}});
 assert.deepEqual(r.updated,['.claude/skills/edgesutra-a/SKILL.md']);
 assert.deepEqual(r.skipped,['.claude/skills/edgesutra-b/SKILL.md']);
 assert.equal(read(p,'.claude/skills/edgesutra-b/SKILL.md'),'edited by user\n');
 const shipped=JSON.parse(fs.readFileSync('packages/core/legacy-skills.json','utf8'));
 assert.equal(Object.keys(shipped).length,20);
});

test('update and uninstall without an install record are refused',()=>{
 const p=temp();
 for(const fn of [updateSkills,uninstallSkills])assert.throws(()=>fn('claude',p),e=>e.code==='ES-E3008');
});

test('input validation: IDE names, project path and source tree',()=>{
 const p=temp(),file=path.join(p,'f');fs.writeFileSync(file,'x');
 for(const ide of ['vim','__proto__','toString',undefined])assert.throws(()=>installSkills(ide,p),/Unsupported IDE/);
 for(const bad of ['',undefined,'a\0b','x'.repeat(5000)])assert.throws(()=>installSkills('claude',bad),e=>e.code==='ES-E3004');
 assert.throws(()=>installSkills('claude',file),/existing directory/);
 assert.throws(()=>installSkills('claude',path.join(p,'absent')),/ENOENT/);
 assert.throws(()=>installSkills('claude',p,{source:temp()}),/Source skills missing/);
 assert.throws(()=>installSkills('claude',p,{source:source({'edgesutra-a/SKILL.md':'x','edgesutra-a/bad name.md':'x'})}),/Unsafe source/);
});

test('a destination that is a file, or a tracked path that became a directory, is refused',()=>{
 const p=temp();put(p,'.claude','a file');assert.throws(()=>installSkills('claude',p),/must be a directory/);
 const q=temp();installSkills('claude',q);fs.rmSync(at(q,PRIME));fs.mkdirSync(at(q,PRIME));
 for(const fn of [updateSkills,uninstallSkills])assert.throws(()=>fn('claude',q),/regular file/);
});

test('a tampered install record cannot make the tool touch other files',()=>{
 const p=temp();installSkills('claude',p);put(p,'important.txt','keep');
 const evil=['../outside.txt','important.txt','.claude/skills/../../important.txt','C:/Windows/win.ini','/etc/passwd','.claude\\skills\\edgesutra-a\\x',
  '.claude/skills/my-own/SKILL.md','.claude/skills/edgesutra-a/.. /x','.cursor/rules/edgesutra.mdc','.claude/skills/edgesutra-a/'+'x'.repeat(400)];
 const good=read(p,MANIFEST),reset=()=>put(p,MANIFEST,good);
 const refused=()=>{for(const fn of [updateSkills,uninstallSkills])assert.throws(()=>fn('claude',p,{force:true}),e=>e.code==='ES-E3009');};
 for(const rel of evil){reset();setRecord(p,r=>{r.installs.claude.files[rel]=hashText('keep');});refused();}
 for(const dir of ['..','.','important','.claude/skills/my-own','.claude/../x']){reset();setRecord(p,r=>r.installs.claude.dirs.push(dir));refused();}
 const shapes=[r=>r.schemaVersion=2,r=>r.tool='other',r=>r.installs=[],r=>r.installs.vim={},r=>r.installs.claude=null,r=>r.installs.claude.version=1,
  r=>r.installs.claude.files=[],r=>r.installs.claude.files[PRIME]='nothex',r=>r.installs.claude.dirs='x'];
 for(const shape of shapes){reset();setRecord(p,shape);refused();}
 put(p,MANIFEST,'null');refused();
 put(p,MANIFEST,'{');assert.throws(()=>uninstallSkills('claude',p),e=>e.code==='ES-E2003');
 put(p,MANIFEST,' '.repeat(600000));assert.throws(()=>uninstallSkills('claude',p),e=>e.code==='ES-E2002');
 assert.equal(read(p,'important.txt'),'keep');assert.ok(fs.existsSync(at(p,PRIME)));
});

test('links are refused at every level (junctions work without admin rights on Windows)',t=>{
 const type=process.platform==='win32'?'junction':'dir';
 for(const rel of ['.claude','.claude/skills','.claude/skills/edgesutra-prime']){
  const p=temp(),outside=temp();fs.mkdirSync(path.dirname(at(p,rel)),{recursive:true});
  if(!trySymlink(t,outside,at(p,rel),type))return;
  assert.throws(()=>installSkills('claude',p),/symlinked destination/,rel);
  assert.deepEqual(fs.readdirSync(outside),[],rel);
 }
 const p=temp(),outside=temp();installSkills('claude',p);
 const dir=at(p,'.claude/skills/edgesutra-prime');put(outside,'SKILL.md','outside');fs.rmSync(dir,{recursive:true});
 fs.symlinkSync(outside,dir,type);
 for(const fn of [updateSkills,uninstallSkills])assert.throws(()=>fn('claude',p,{force:true}),/symlinked destination/);
 assert.equal(read(outside,'SKILL.md'),'outside');
});

test('a symlinked install record or source file is refused',t=>{
 const p=temp(),real=path.join(temp(),'r.json');installSkills('claude',p);
 fs.renameSync(at(p,MANIFEST),real);
 if(!trySymlink(t,real,at(p,MANIFEST),'file'))return;
 assert.throws(()=>uninstallSkills('claude',p),/symlinked destination/);
 const src=source(V1);fs.symlinkSync(real,path.join(src,'edgesutra-a','link.md'),'file');
 assert.throws(()=>installSkills('claude',temp(),{source:src}),/Unsafe source/);
});

test('CLI: paths with spaces work for install, list, update, dry-run and uninstall',()=>{
 const p=path.join(temp('es win '),'My Projects','edge app');fs.mkdirSync(p,{recursive:true});
 const run=(...a)=>{const r=cli(...a);assert.equal(r.status,0,r.stdout+r.stderr);return JSON.parse(r.stdout);};
 const target=['--ide','cursor','--project',p];
 assert.ok(run('install',...target,'--dry-run').dryRun);assert.deepEqual(fs.readdirSync(p),[]);
 assert.ok(run('install',...target).count>=20);
 assert.equal(run('install','--list','--project',p).installs[0].modified.length,0);
 assert.ok(run('install','--list').skills.length>=20);
 assert.equal(run('install',...target,'--update').updated.length,0);
 put(p,'.cursor/skills/edgesutra-prime/SKILL.md','mine');
 const refused=cli('install',...target,'--update');assert.equal(refused.status,2);assert.equal(JSON.parse(refused.stdout).error.code,'ES-E3007');
 assert.equal(run('install',...target,'--update','--force').updated.length,1);
 assert.ok(run('uninstall',...target,'--dry-run').removed.length>20);
 assert.ok(run('uninstall',...target).removed.length>20);assert.deepEqual(fs.readdirSync(p),[]);
});

test('CLI: conflicting or missing install options are refused',()=>{
 const p=temp(),code=(...a)=>{const r=cli('install',...a);assert.equal(r.status,2,r.stdout);return JSON.parse(r.stdout).error.code;};
 assert.equal(code('--project',p),'ES-E1005');assert.equal(code('--ide','claude'),'ES-E1005');
 assert.equal(code('--list','--update'),'ES-E1007');
 assert.equal(code('--ide','claude','--project',p,'--force'),'ES-E1007');
 assert.deepEqual(fs.readdirSync(p),[]);
});

test('every IDE target installs under its documented folder',()=>{
 for(const [ide,target] of Object.entries(TARGETS)){
  const files=desiredFiles(ide,SKILLS);
  assert.ok([...files.keys()].every(f=>f.startsWith(`${target}/edgesutra-`)||f===VARIANTS[ide]),ide);
 }
});
