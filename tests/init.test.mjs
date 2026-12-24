// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Guided init and shell completions. Planted-bad cases must exit 2 (or fail a parser); clean cases must succeed.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {Readable} from 'node:stream';
import {trySymlink} from './helpers.mjs';
import {run} from '../packages/cli/run.mjs';
import {commands,createRegistry} from '../packages/cli/registry.mjs';
import {completionScript,COMPLETION_SHELLS,parseCompletion} from '../packages/cli/completions.mjs';
import {askAnswers,INIT_QUESTIONS,safeRel,DEVICE_CLASSES,RUNTIMES,runInit} from '../packages/cli/init.mjs';

const CLI=path.resolve('packages/cli/index.mjs');
const FX=p=>path.resolve('fixtures',p);
const SMALL=['--runs','2','--iterations','2','--inputs','3'];
let dir,seq=0;
const tmp=name=>path.join(dir,name);
const fresh=()=>{const d=tmp(`p${++seq}`);fs.mkdirSync(d);return d;};
const cli=(args,opts={})=>spawnSync(process.execPath,[CLI,...args],{encoding:'utf8',timeout:60000,...opts});
const one=text=>JSON.parse(text);
const INIT_FLAGS=(extra=[])=>['init','--yes','--model',FX('model-compatible.json'),...extra];
const written=p=>['model.json','device.json','runtime.json','edgesutra.config.json','EDGESUTRA.md'].map(f=>path.join(p,f));

before(()=>{dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-init-'));});
after(()=>fs.rmSync(dir,{recursive:true,force:true}));

function sink(){const s={isTTY:false,text:'',write(x){s.text+=x;return true;}};return s;}
async function inproc(argv,{stdin,env={}}={}){
 const stdout=sink(),stderr=sink();
 const code=await run(argv,{stdout,stderr,env,stdin});
 return {code,out:stdout.text,err:stderr.text};
}

function findBash(){
 for(const c of ['bash','bash.exe','C:\\Program Files\\Git\\bin\\bash.exe','C:\\Program Files\\Git\\usr\\bin\\bash.exe']){
  const r=spawnSync(c,['-c','exit 0'],{encoding:'utf8'});
  if(!r.error&&r.status===0)return c;
 }
 return null;
}
function findPowerShell(){
 for(const c of ['pwsh','pwsh.exe','powershell.exe','powershell']){
  const r=spawnSync(c,['-NoProfile','-Command','exit 0'],{encoding:'utf8'});
  if(!r.error&&r.status===0)return c;
 }
 return null;
}
function parsePowerShell(exe,file){
 const script=`$e=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile(${JSON.stringify(file)},[ref]$t,[ref]$e); if($e){$e|ForEach-Object{$_.ToString()}; exit 1} else {exit 0}`;
 return spawnSync(exe,['-NoProfile','-Command',script],{encoding:'utf8'});
}

// ---------- init: acceptance and security ----------
test('non-interactive init in a temp dir creates the expected files; audit exits 0 or 1, never 2',()=>{
 const d=fresh();
 const r=cli([...INIT_FLAGS(['--dir',d,'--json'])]);
 assert.equal(r.status,0,r.stdout+r.stderr);
 const j=one(r.stdout);
 assert.equal(j.ok,true);assert.ok(Array.isArray(j.files)&&j.files.length>=5);
 for(const f of written(d))assert.ok(fs.existsSync(f),f);
 const cfg=JSON.parse(fs.readFileSync(path.join(d,'edgesutra.config.json'),'utf8'));
 assert.equal(cfg.kind,'edgesutra-config');assert.equal(cfg.schemaVersion,1);
 assert.equal(cfg.model,'model.json');assert.equal(cfg.device,'device.json');assert.equal(cfg.runtime,'runtime.json');
 assert.ok(['int8','float16','float32'].includes(cfg.precision));
 assert.equal(typeof cfg.budgets.memoryMB,'number');
 const audit=cli(['audit','--out',path.join(d,'audit'),'--model',path.join(d,'model.json'),'--device',path.join(d,'device.json'),'--runtime',path.join(d,'runtime.json'),...SMALL]);
 assert.ok(audit.status===0||audit.status===1,`audit exit ${audit.status}: ${audit.stdout}${audit.stderr}`);
 assert.notEqual(audit.status,2);
});

test('init --ci yes also writes the workflow file',()=>{
 const d=fresh();
 const r=cli(INIT_FLAGS(['--dir',d,'--ci','yes']));
 assert.equal(r.status,0,r.stderr);
 const wf=path.join(d,'.github','workflows','edgesutra-audit.yml');
 assert.ok(fs.existsSync(wf));
 const text=fs.readFileSync(wf,'utf8');
 assert.match(text,/edgesutra/);assert.match(text,/audit/);
 assert.match(text,/model.json/);
});

test('existing files are not overwritten; --force is required to replace them',()=>{
 const d=fresh();
 assert.equal(cli(INIT_FLAGS(['--dir',d])).status,0);
 const before=fs.readFileSync(path.join(d,'model.json'),'utf8');
 fs.writeFileSync(path.join(d,'model.json'),before.replace('toy-dense','KEEP-ME'));
 const refused=cli([...INIT_FLAGS(['--dir',d,'--json'])]);
 assert.equal(refused.status,2);assert.equal(one(refused.stdout).error.code,'ES-E3007');
 assert.match(fs.readFileSync(path.join(d,'model.json'),'utf8'),/KEEP-ME/);
 const forced=cli(INIT_FLAGS(['--dir',d,'--force']));
 assert.equal(forced.status,0,forced.stderr);
 assert.doesNotMatch(fs.readFileSync(path.join(d,'model.json'),'utf8'),/KEEP-ME/);
});

test('--dry-run writes nothing and lists every file',()=>{
 const d=fresh();
 const r=cli([...INIT_FLAGS(['--dir',d,'--dry-run','--json'])]);
 assert.equal(r.status,0,r.stdout+r.stderr);
 const j=one(r.stdout);
 assert.equal(j.dryRun,true);assert.ok(j.files.length>=5);
 for(const name of ['model.json','device.json','runtime.json','edgesutra.config.json','EDGESUTRA.md'])
  assert.ok(j.files.some(f=>f.endsWith(name)||f.includes(name)),name);
 assert.deepEqual(fs.readdirSync(d),[]);
 const text=cli(INIT_FLAGS(['--dir',d,'--dry-run']));
 assert.equal(text.status,0);assert.match(text.stdout,/model\.json/);assert.match(text.stdout,/device\.json/);
 assert.deepEqual(fs.readdirSync(d),[]);
});

test('path traversal in --dir is rejected; clean relative dir is accepted',()=>{
 const d=fresh();
 const bad=cli([...INIT_FLAGS(['--dir','../escape','--json'])]);
 assert.equal(bad.status,2);assert.equal(one(bad.stdout).error.code,'ES-E3007');
 assert.equal(cli(INIT_FLAGS(['--dir',d])).status,0);
 assert.equal(safeRel('ok/file.json'),'ok/file.json');
 assert.throws(()=>safeRel('../x'),/traversal|path/i);
 assert.throws(()=>safeRel('a/../../b'),/traversal|path/i);
});

test('init --yes without --model exits 2 (planted); with --model exits 0 (clean)',()=>{
 const d=fresh();
 const bad=cli(['init','--yes','--dir',d,'--json']);
 assert.equal(bad.status,2);assert.equal(one(bad.stdout).error.code,'ES-E1005');
 assert.equal(cli(INIT_FLAGS(['--dir',d])).status,0);
});

test('piped init without --yes is refused (planted); --yes is the clean non-interactive path',()=>{
 const d=fresh();
 const bad=cli(['init','--dir',d,'--model',FX('model-compatible.json'),'--json'],{stdio:['pipe','pipe','pipe']});
 assert.equal(bad.status,2);assert.equal(one(bad.stdout).error.code,'ES-E3007');
 assert.equal(cli(INIT_FLAGS(['--dir',d])).status,0);
});

test('invalid device class, runtime, precision and CI value are rejected',()=>{
 const d=fresh();
 for(const extra of [['--device-class','toaster'],['--runtime','cuda'],['--precision','int4'],['--ci','maybe'],['--budget-memory','-1'],['--budget-latency','abc']]){
  const r=cli([...INIT_FLAGS(['--dir',fresh(),...extra,'--json'])]);
  assert.equal(r.status,2,extra.join(' '));assert.equal(one(r.stdout).error.code,'ES-E1006',extra.join(' '));
 }
 assert.equal(cli(INIT_FLAGS(['--dir',d,'--device-class','low-end','--runtime','toy-js','--precision','int8','--ci','no'])).status,0);
});

test('ONNX model path produces a declared manifest; audit still exits 0 or 1',()=>{
 const d=fresh();
 const r=cli(['init','--yes','--dir',d,'--model',FX('models/tiny.onnx'),'--runtime','onnx-cpu-declared','--json']);
 assert.equal(r.status,0,r.stdout+r.stderr);
 const model=JSON.parse(fs.readFileSync(path.join(d,'model.json'),'utf8'));
 assert.equal(model.format,'onnx');assert.ok(model.operators.length>=1);
 const audit=cli(['audit','--out',path.join(d,'a'),'--model',path.join(d,'model.json'),'--device',path.join(d,'device.json'),'--runtime',path.join(d,'runtime.json'),...SMALL]);
 assert.ok(audit.status===0||audit.status===1,String(audit.status));
});

test('interactive init asks six questions with why-lines and writes files',async()=>{
 const d=fresh();
 const answers=[FX('model-compatible.json'),'low-end','toy-js','int8','256','no'].join('\n')+'\n';
 const r=await inproc(['init','--dir',d],{stdin:Readable.from([answers])});
 assert.equal(r.code,0,r.out+r.err);
 for(const q of INIT_QUESTIONS){
  assert.ok(r.err.includes(q.ask),q.ask);
  assert.ok(r.err.includes(q.why),q.why);
 }
 for(const f of written(d))assert.ok(fs.existsSync(f),f);
});

test('interactive answers are validated; a bad device class is refused',async()=>{
 const d=fresh();
 const answers=[FX('model-compatible.json'),'toaster','toy-js','int8','256','no'].join('\n')+'\n';
 const r=await inproc(['init','--dir',d,'--json'],{stdin:Readable.from([answers])});
 assert.equal(r.code,2);assert.equal(one(r.out).error.code,'ES-E1006');
 assert.equal(fs.existsSync(path.join(d,'model.json')),false);
});

test('askAnswers uses defaults when the user presses enter',async()=>{
 const got=await askAnswers({stdin:Readable.from(['\n'.repeat(6)]),stderr:sink(),defaults:{model:FX('model-compatible.json'),deviceClass:'sbc',runtime:'toy-js',precision:'int8',budgets:'512',ci:'no'}});
 assert.equal(got.deviceClass,'sbc');assert.equal(got.runtime,'toy-js');assert.equal(got.ci,'no');
 assert.ok(DEVICE_CLASSES.includes(got.deviceClass));assert.ok(RUNTIMES.includes(got.runtime));
});

test('init refuses a missing model file and a directory as --dir that is a file',()=>{
 const d=fresh();
 const missing=cli([...INIT_FLAGS(['--dir',d,'--model',tmp('no-such.json'),'--json'])]);
 assert.equal(missing.status,2);
 const file=tmp('not-a-dir');fs.writeFileSync(file,'x');
 const bad=cli([...INIT_FLAGS(['--dir',file,'--json'])]);
 assert.equal(bad.status,2);
});

test('init refuses a symlinked --dir when the host allows creating links',t=>{
 const d=fresh(),link=tmp(`link${seq}`);
 if(!trySymlink(t,d,link,'dir'))return;
 const r=cli([...INIT_FLAGS(['--dir',link,'--json'])]);
 assert.equal(r.status,2);assert.equal(one(r.stdout).error.code,'ES-E3007');
});

test('dry-run with existing files still writes nothing and does not require --force to preview',()=>{
 const d=fresh();
 assert.equal(cli(INIT_FLAGS(['--dir',d])).status,0);
 const stamp=fs.readFileSync(path.join(d,'EDGESUTRA.md'),'utf8');
 const r=cli(INIT_FLAGS(['--dir',d,'--dry-run']));
 assert.equal(r.status,0,r.stderr);
 assert.equal(fs.readFileSync(path.join(d,'EDGESUTRA.md'),'utf8'),stamp);
});

test('--force without --yes still refuses overwrite when files exist? force is consent',()=>{
 const d=fresh();
 assert.equal(cli(INIT_FLAGS(['--dir',d])).status,0);
 fs.writeFileSync(path.join(d,'device.json'),'{"stale":true}\n');
 assert.equal(cli(INIT_FLAGS(['--dir',d,'--force'])).status,0);
 assert.equal(JSON.parse(fs.readFileSync(path.join(d,'device.json'),'utf8')).schemaVersion,1);
});

// ---------- completions ----------
test('completion powershell|bash|zsh prints a script that names every registered command',()=>{
 for(const shell of COMPLETION_SHELLS){
  const r=cli(['completion',shell]);
  assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,'');
  for(const c of commands)assert.ok(r.stdout.includes(c.name),`${shell} missing ${c.name}`);
  assert.ok(r.stdout.includes('--json'));
  const j=one(cli(['completion',shell,'--json']).stdout);
  assert.equal(j.shell,shell);assert.equal(typeof j.script,'string');assert.ok(j.script.includes('audit'));
 }
});

test('a later command added to the registry appears in every completion script',()=>{
 const gallery={name:'gallery',summary:'s',options:[{name:'tag',type:'string',value:'t',description:'d'}],examples:['edgesutra gallery'],exitCodes:{0:'ok',2:'bad'},run(){}};
 const registry=createRegistry([...commands,gallery]);
 for(const shell of COMPLETION_SHELLS){
  const script=completionScript(shell,registry);
  assert.ok(script.includes('gallery'),shell);assert.ok(script.includes('--tag'),shell);
 }
});

test('unknown completion shell exits 2 (planted); known shells exit 0 (clean)',()=>{
 const bad=cli(['completion','fish','--json']);
 assert.equal(bad.status,2);assert.equal(one(bad.stdout).error.code,'ES-E3008');
 assert.equal(cli(['completion','bash']).status,0);
 assert.throws(()=>completionScript('fish',{commands}),/shell/i);
});

test('generated PowerShell completion parses (clean) and a truncated script does not (planted)',t=>{
 const exe=findPowerShell();
 if(!exe){t.skip('PowerShell parser not available on this host');return;}
 const good=tmp('edgesutra.ps1');
 fs.writeFileSync(good,cli(['completion','powershell']).stdout);
 const ok=parsePowerShell(exe,good);
 assert.equal(ok.status,0,ok.stdout+ok.stderr);
 const bad=tmp('broken.ps1');
 fs.writeFileSync(bad,'function {\n');
 const planted=parsePowerShell(exe,bad);
 assert.notEqual(planted.status,0,'planted invalid PowerShell must fail the parser');
});

test('generated bash completion parses with bash -n (clean) and a truncated script does not (planted)',t=>{
 const bash=findBash();
 if(!bash){t.skip('bash not available on this host');return;}
 const good=tmp('edgesutra.bash');
 fs.writeFileSync(good,cli(['completion','bash']).stdout);
 const ok=spawnSync(bash,['-n',good],{encoding:'utf8'});
 assert.equal(ok.status,0,ok.stderr);
 const bad=tmp('broken.bash');
 fs.writeFileSync(bad,'if then\n');
 const planted=spawnSync(bash,['-n',bad],{encoding:'utf8'});
 assert.notEqual(planted.status,0,'planted invalid bash must fail bash -n');
});

test('generated zsh completion is non-empty and names the completer; zsh -n when zsh exists',t=>{
 const script=cli(['completion','zsh']).stdout;
 assert.match(script,/compdef|#compdef|_edgesutra/);
 const zsh=spawnSync('zsh',['-c','exit 0'],{encoding:'utf8'});
 if(zsh.error||zsh.status!==0){t.skip('zsh not available on this host');return;}
 const good=tmp('edgesutra.zsh');fs.writeFileSync(good,script);
 assert.equal(spawnSync('zsh',['-n',good],{encoding:'utf8'}).status,0);
 const bad=tmp('broken.zsh');fs.writeFileSync(bad,'if then\n');
 assert.notEqual(spawnSync('zsh',['-n',bad],{encoding:'utf8'}).status,0);
});

test('parseCompletion refuses a non-registry object (planted) and accepts the live registry (clean)',()=>{
 assert.throws(()=>parseCompletion(null),/registry/i);
 assert.ok(parseCompletion({commands}).commands.length===commands.length);
});

test('completion with no shell argument exits 2',()=>{
 assert.equal(cli(['completion']).status,2);
});

test('safeRel rejects empty, absolute and null paths (planted) and keeps a relative file (clean)',()=>{
 assert.equal(safeRel('model.json'),'model.json');
 assert.throws(()=>safeRel(''),/path/i);
 assert.throws(()=>safeRel(path.resolve('model.json')),/path/i);
 assert.throws(()=>safeRel('a\0b'),/path/i);
 assert.throws(()=>safeRel('.'),/path/i);
});

test('parseCompletion rejects an unsafe command name (planted)',()=>{
 assert.throws(()=>parseCompletion({commands:[{name:'Bad',options:[],positionals:[]}]}),/Unsafe|registry/i);
 assert.equal(parseCompletion({commands:[{name:'ok',options:[{name:'x'}],positionals:[{name:'y'}],aliases:['--version','nope']}]}).commands[0].name,'ok');
});

test('init with every answer flag and no --yes succeeds when stdin is not a TTY',()=>{
 const d=fresh();
 const r=cli(['init','--dir',d,'--model',FX('model-compatible.json'),'--device-class','sbc','--runtime','toy-js','--precision','float16','--budget-memory','512','--ci','no','--budget-latency','40']);
 assert.equal(r.status,0,r.stderr);
 assert.equal(JSON.parse(fs.readFileSync(path.join(d,'edgesutra.config.json'),'utf8')).budgets.latencyMs,40);
});

test('init creates a missing directory and rejects a non-object JSON model',()=>{
 const d=path.join(dir,'created-later');
 assert.equal(fs.existsSync(d),false);
 assert.equal(cli(INIT_FLAGS(['--dir',d])).status,0);
 assert.ok(fs.existsSync(path.join(d,'model.json')));
 fs.writeFileSync(tmp('arr.json'),'[]');
 const again=cli([...INIT_FLAGS(['--dir',fresh(),'--model',tmp('arr.json'),'--json'])]);
 assert.equal(again.status,2);
});

test('interactive model question with no default and empty answer is refused',async()=>{
 const d=fresh();
 const r=await inproc(['init','--dir',d,'--json'],{stdin:Readable.from(['\n','low-end\n','toy-js\n','int8\n','256\n','no\n'])});
 assert.equal(r.code,2);assert.equal(one(r.out).error.code,'ES-E1005');
});

test('runInit covers remaining branches: positional dir, TTY prompt flag, force replace, non-file dest, write failure',async()=>{
 const yes={yes:true,model:FX('model-compatible.json')};
 await assert.rejects(()=>runInit({options:{...yes,dir:''},args:[]}),e=>e.code==='ES-E3007');
 assert.equal(cli(['init','--yes','--model',FX('model-compatible.json'),'--dir','','--json']).status,2);
 await assert.rejects(()=>runInit({options:{...yes,model:'bad\0path'},args:[]}),e=>e.code==='ES-E2001');
 await assert.rejects(()=>runInit({options:{...yes,'budget-latency':'0'},args:[fresh()]}),e=>e.code==='ES-E1006');
 await assert.rejects(()=>runInit({options:{...yes,'budget-memory':'0'},args:[fresh()]}),e=>e.code==='ES-E1006');
 const pos=fresh();
 const wrote=await runInit({options:yes,args:[pos],interactive:false});
 assert.equal(wrote.data.ok,true);
 const forced=await runInit({options:{...yes,force:true},args:[pos]});
 assert.equal(forced.data.dryRun,false);
 const blocked=fresh();
 fs.mkdirSync(path.join(blocked,'model.json'));
 await assert.rejects(()=>runInit({options:{...yes,force:true},args:[blocked]}),e=>e.code==='ES-E3007');
 const ci=fresh();
 fs.writeFileSync(path.join(ci,'.github'),'not-a-dir');
 await assert.rejects(()=>runInit({options:{...yes,ci:'yes'},args:[ci]}),e=>e.code==='ES-E2008'||e.code==='ES-E3007'||e.code==='ES-E2001');
 const tty=await runInit({options:{model:FX('model-compatible.json')},args:[fresh()],stdin:Readable.from([`${FX('model-compatible.json')}\n`,'desktop\n','toy-js\n','float32\n','1024\n','no\n']),stderr:sink(),interactive:true});
 assert.equal(tty.data.config.deviceClass,'desktop');
 const ended=await askAnswers({stdin:Readable.from([]),stderr:sink(),defaults:{model:FX('model-compatible.json')}});
 assert.equal(ended.deviceClass,'low-end');
});
