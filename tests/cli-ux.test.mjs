// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// CLI behaviour contract: --json everywhere, stable ES- codes, explain, NO_COLOR, quiet/verbose, exit codes, help, did-you-mean.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {run} from '../packages/cli/run.mjs';
import {commands,createRegistry} from '../packages/cli/registry.mjs';
import {parseArgs} from '../packages/cli/args.mjs';
import {suggest} from '../packages/cli/suggest.mjs';
import {ERRORS,EsError,toEsError} from '../packages/core/errors.mjs';
import {RULES} from '../packages/core/rules.mjs';
import {referenceMarkdown} from '../packages/cli/reference.mjs';
import {sealed} from '../packages/core/util.mjs';

const CLI=path.resolve('packages/cli/index.mjs');
const FX=p=>path.resolve('fixtures',p);
const M=['--model',FX('model-compatible.json'),'--device',FX('device-cpu.json'),'--runtime',FX('runtime-toy.json')];
const BAD_M=['--model',FX('model-unsupported.json'),'--device',FX('device-cpu.json'),'--runtime',FX('runtime-toy.json')];
const SMALL=['--runs','2','--iterations','2','--inputs','3'];
const TOKEN='t'.repeat(24);
let dir,bench,report,tampered;
const tmp=name=>path.join(dir,name);
const file=(name,text)=>{fs.writeFileSync(tmp(name),text);return tmp(name);};
let seq=0;const fresh=()=>{const d=tmp(`p${++seq}`);fs.mkdirSync(d);return d;};

function cli(args,env={}){
 const base={...process.env};delete base.NO_COLOR;delete base.FORCE_COLOR;delete base.EDGESUTRA_BEARER_TOKEN;
 return spawnSync(process.execPath,[CLI,...args],{encoding:'utf8',timeout:60000,env:{...base,...env}});
}
const one=text=>{const v=JSON.parse(text);assert.ok(v&&typeof v==='object'&&!Array.isArray(v),'expected one JSON object');return v;};
function sink(isTTY=false){const s={isTTY,text:'',write(x){s.text+=x;return true;},hasColors:()=>true};return s;}
async function inproc(argv,{tty=false,env={},registry}={}){
 const stdout=sink(tty),stderr=sink(tty);
 const code=await run(argv,{stdout,stderr,env,...(registry?{registry}:{})});
 return {code,out:stdout.text,err:stderr.text};
}
function serve(args){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[CLI,...args],{env:{...process.env,EDGESUTRA_BEARER_TOKEN:TOKEN}});
  let out='';const timer=setTimeout(()=>{child.kill();reject(new Error('serve timed out: '+out));},30000);
  child.stdout.on('data',d=>{out+=d;if(out.includes('\n}\n')||(!args.includes('--json')&&out.includes('\n'))){clearTimeout(timer);child.kill();resolve(out);}});
  child.on('error',reject);
 });
}

before(()=>{
 dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-ux-'));
 bench=tmp('bench.json');assert.equal(cli(['benchmark',...SMALL,'--out',bench]).status,0);
 report=tmp('compat.json');assert.equal(cli(['check',...M,'--out',report]).status,0);
 assert.equal(cli(['audit','--out',tmp('real-share'),...SMALL]).status,0);
 tampered=file('tampered.json',JSON.stringify({kind:'toy-benchmark',integrity:'0'.repeat(64)}));
});
after(()=>fs.rmSync(dir,{recursive:true,force:true}));

// One working invocation per command. A new command without a row here fails the coverage test below.
const SUCCESS={
 doctor:()=>['doctor'],profile:()=>['profile'],devices:()=>['devices','--today','2026-12-24'],
 inspect:()=>['inspect','--input',FX('models/tiny.onnx')],
 check:()=>['check',...M],plan:()=>['plan',...M],
 card:()=>['card',tmp('real-share'),'--out',tmp('share-card')],
 badge:()=>['badge',tmp('real-share'),'--out',tmp('share-badge.svg')],
 benchmark:()=>['benchmark',...SMALL],
 compare:()=>['compare','--baseline',bench,'--candidate',bench],
 verify:()=>['verify','--input',report],
 render:()=>['render','--input',report,'--format','html','--out',tmp('r.html')],
 install:()=>['install','--ide','claude','--project',fresh()],
 audit:()=>['audit','--out',fresh(),...SMALL],
 uninstall:()=>{const p=fresh();cli(['install','--ide','claude','--project',p]);return ['uninstall','--ide','claude','--project',p];},
 serve:null, // long running: covered separately
 explain:()=>['explain','ES-COMPAT-OPERATORS'],
 help:()=>['help','audit'],
 version:()=>['version'],
 init:()=>{const d=fresh();return ['init','--yes','--dir',d,'--model',FX('model-compatible.json')];},
 completion:()=>['completion','bash'],
};

test('every registered command has a success case',()=>assert.deepEqual(commands.map(c=>c.name).sort(),Object.keys(SUCCESS).sort()));

test('every command with --json prints exactly one JSON object on success',()=>{
 for(const [name,args] of Object.entries(SUCCESS)){if(!args)continue;
  const r=cli([...args(),'--json']);
  assert.equal(r.status,0,`${name}: ${r.stdout}${r.stderr}`);assert.equal(r.stderr,'',name);one(r.stdout);}
});

test('every command with --json prints exactly one JSON error object on failure',()=>{
 for(const c of commands){
  const r=cli([c.name,'--bogus-option','x','--json']);
  assert.equal(r.status,2,c.name);assert.equal(r.stderr,'',c.name);
  const j=one(r.stdout);assert.equal(j.ok,false);assert.equal(j.error.code,'ES-E1002');
  for(const k of ['message','cause','fix'])assert.ok(j.error[k],`${c.name} ${k}`);
 }
});

test('serve --json prints one JSON object; serve --quiet and default behave',async()=>{
 const reports=fresh();
 const j=one(await serve(['serve','--reports',reports,'--port','0','--json']));
 assert.equal(j.host,'127.0.0.1');assert.ok(j.port>0);
 assert.match(await serve(['serve','--reports',reports,'--port','0']),/Local read-only report server on 127\.0\.0\.1:\d+/);
});

test('--json with --out writes the file and still prints one object',()=>{
 const out=tmp('o.json'),r=cli(['check',...M,'--out',out,'--json']);
 assert.equal(r.status,0);assert.deepEqual(one(r.stdout),{ok:true,written:out});
 assert.equal(JSON.parse(fs.readFileSync(out,'utf8')).kind,'compatibility-report');
});

test('default output is unchanged: data JSON on stdout, nothing when --out is used',()=>{
 assert.equal(one(cli(['check',...M]).stdout).kind,'compatibility-report');
 assert.equal(cli(['check',...M,'--out',tmp('d.json')]).stdout,'');
 assert.equal(cli(['version']).stdout.trim(),cli(['--version']).stdout.trim());
 assert.equal(cli(['verify','--input',report]).stdout,'{"verified":true,"kind":"compatibility-report"}\n');
});

test('NO_COLOR=1 output contains no ESC characters for any command, help, explain or error',async()=>{
 const cases=[[],['--help'],['audti'],['explain'],['explain','ES-E1001'],['explain','nope']];
 for(const c of commands)cases.push(['help',c.name],[c.name,'--bogus','x']);
 for(const [name,args] of Object.entries(SUCCESS))if(args)cases.push(args());
 for(const a of cases){
  const r=await inproc(a,{tty:true,env:{NO_COLOR:'1'}});
  assert.ok(!(r.out+r.err).includes('\x1b'),`ESC in ${a.join(' ')}`);
 }
 const child=cli(['help','audit'],{NO_COLOR:'1',FORCE_COLOR:'1'});
 assert.ok(!(child.stdout+child.stderr).includes('\x1b'));
});

test('colour appears only on a capable TTY (planted case proves the ESC check can fail)',async()=>{
 assert.ok((await inproc(['help'],{tty:true})).out.includes('\x1b['),'TTY should be coloured');
 assert.ok((await inproc(['audti'],{tty:true})).err.includes('\x1b['));
 assert.ok((await inproc(['help'],{tty:true,env:{NO_COLOR:''}})).out.includes('\x1b['),'empty NO_COLOR is unset');
 for(const opts of [{tty:false},{tty:true,env:{TERM:'dumb'}},{tty:true,env:{NO_COLOR:'1'}}]){
  const r=await inproc(['help'],opts);assert.ok(!r.out.includes('\x1b'),JSON.stringify(opts));}
 assert.ok(!(await inproc(['help','--json'],{tty:true})).out.includes('\x1b'));
 const noColors=sink(true);noColors.hasColors=()=>false;
 await run(['help'],{stdout:noColors,stderr:sink(),env:{}});assert.ok(!noColors.text.includes('\x1b'),'terminal without colour support');
 assert.ok(!cli(['help']).stdout.includes('\x1b'),'piped output');
});

test('control characters from user input never reach the terminal',async()=>{
 const r=await inproc(['bad\x1b[31m\x9bname'],{env:{}});
 assert.equal(r.code,2);assert.ok(!/[\x1b\x9b]/.test(r.err));
});

test('--quiet prints nothing on success, keeps errors; --json wins over --quiet',()=>{
 for(const [name,args] of Object.entries(SUCCESS)){if(!args)continue;
  const r=cli([...args(),'--quiet']);assert.equal(r.status,0,name);assert.equal(r.stdout+r.stderr,'',name);}
 const e=cli(['check','--quiet']);assert.equal(e.status,2);assert.match(e.stderr,/ES-E1005/);
 const c=cli(['check',...BAD_M,'--quiet']);assert.equal(c.status,1);assert.equal(c.stdout,'');
 assert.equal(one(cli(['version','--quiet','--json']).stdout).version.split('.').length,3);
});

test('--verbose adds stderr diagnostics without touching stdout; with --quiet it is rejected',()=>{
 const plain=cli(['verify','--input',report]),v=cli(['verify','--input',report,'--verbose']);
 assert.equal(v.stdout,plain.stdout);assert.match(v.stderr,/\[verbose\] command: verify/);
 assert.match(cli(['verify','--input',tmp('absent.json'),'--verbose']).stderr,/\n\s+at /);
 const both=cli(['doctor','--quiet','--verbose']);assert.equal(both.status,2);assert.match(both.stderr,/ES-E1007/);
 assert.equal(cli(['--json','doctor']).status,0,'global flags may precede the command');
});

test('unknown command audti suggests audit and exits 2',()=>{
 const r=cli(['audti']);assert.equal(r.status,2);assert.match(r.stderr,/ES-E1001/);assert.match(r.stderr,/Did you mean "audit"\?/);
 assert.equal(one(cli(['audti','--json']).stdout).error.suggestion,'audit');
 assert.doesNotMatch(cli(['zzzzzzzz']).stderr,/Did you mean/);
 assert.match(cli(['help','chek']).stderr,/Did you mean "check"\?/);
 assert.match(cli(['check','--modle','x']).stderr,/Did you mean "--model"\?/);
 assert.match(cli(['explain','ES-COMPAT-OPERATOR']).stderr,/Did you mean "ES-COMPAT-OPERATORS"\?/);
});

test('suggest: near matches only',()=>{
 assert.equal(suggest('audti',['audit','plan']),'audit');
 assert.equal(suggest('AUDIT',['audit']),'audit');
 assert.equal(suggest('x',['audit','plan']),undefined);
 assert.equal(suggest('deploy-the-thing',['audit']),undefined);
});

test('each command help includes usage, exit codes and at least one example that parses',async()=>{
 for(const c of commands){
  assert.ok(c.examples.length>=1,c.name);
  for(const example of c.examples){
   const [bin,name,...rest]=example.split(' ');
   assert.equal(bin,'edgesutra');assert.equal(name,c.name,example);
   assert.doesNotThrow(()=>parseArgs(c,rest.filter(x=>x!=='--json'&&x!=='--quiet')),example);
  }
  const r=await inproc(['help',c.name]);
  assert.equal(r.code,0);for(const s of ['Usage:','Examples:','Exit codes:',c.examples[0]])assert.ok(r.out.includes(s),`${c.name}: ${s}`);
  assert.equal((await inproc([c.name,'--help'])).out,r.out);
  assert.equal((await inproc([c.name,'-h'])).out,r.out);
  assert.equal(one((await inproc(['help',c.name,'--json'])).out).command,c.name);
 }
 const all=await inproc([]);assert.equal(all.code,0);
 for(const c of commands)assert.ok(all.out.includes(c.name));
 assert.equal((await inproc(['-h'])).out,all.out);
 assert.equal(one((await inproc(['--help','--json'])).out).commands.length,commands.length);
});

// Every declared exit code of every command, driven for real.
const EXITS={
 doctor:{2:()=>['doctor','--x','y']},profile:{2:()=>['profile','extra']},
 devices:{2:()=>['devices','--id','no-such-device','--today','2026-12-24']},
 inspect:{2:()=>['inspect','--input',file('bad.onnx','xx')]},
 check:{1:()=>['check',...BAD_M],2:()=>['check']},
 plan:{2:()=>['plan',...M,'--precision','int4']},
 benchmark:{2:()=>['benchmark','--runs','1']},
 compare:{2:()=>['compare','--baseline',report,'--candidate',report]},
 verify:{2:()=>['verify','--input',tampered]},
 render:{2:()=>['render','--input',report,'--format','pdf','--out',tmp('x')]},
 install:{2:()=>['install','--ide','vim','--project',dir]},
 uninstall:{2:()=>['uninstall','--ide','claude','--project',fresh()]},
 audit:{1:()=>['audit','--out',fresh(),...BAD_M,...SMALL],2:()=>['audit']},
 serve:{2:()=>['serve','--reports',dir]},
 explain:{2:()=>['explain','ES-NOPE']},
 help:{2:()=>['help','nope']},
 version:{2:()=>['version','--x','y']},
 init:{2:()=>['init','--yes']},
 completion:{2:()=>['completion','fish']},
 card:{2:()=>['card']},
 badge:{2:()=>['badge']},
};

test('exit-code table: every declared code of every command happens',()=>{
 for(const c of commands){
  const declared=Object.keys(c.exitCodes).map(Number);
  assert.deepEqual(declared.filter(x=>x!==0).sort(),Object.keys(EXITS[c.name]??{}).map(Number).sort(),c.name);
  for(const [code,args] of Object.entries(EXITS[c.name])){
   const r=cli(args());assert.equal(r.status,Number(code),`${c.name} expected ${code}: ${r.stdout}${r.stderr}`);}
 }
});

test('verify of a tampered report keeps exit 2 and names ES-E2006',()=>{
 const r=cli(['verify','--input',tampered]);assert.equal(r.stdout,'{"verified":false,"kind":"toy-benchmark"}\n');assert.match(r.stderr,/ES-E2006/);
 const j=one(cli(['verify','--input',tampered,'--json']).stdout);assert.equal(j.verified,false);assert.equal(j.error.code,'ES-E2006');
 assert.equal(one(cli(['verify','--input',file('null.json','null'),'--json']).stdout).verified,false);
});

// How to reach each stable error code from the command line.
const sealedOdd=sealed({kind:'audit-report'});
const TRIGGERS={
 'ES-E1001':()=>['audti'],'ES-E1002':()=>['doctor','--nope','1'],'ES-E1003':()=>['doctor','stray'],
 'ES-E1004':()=>['benchmark','--runs'],'ES-E1005':()=>['check'],
 'ES-E1006':()=>['render','--input',report,'--format','pdf','--out',tmp('y')],
 'ES-E1007':()=>['doctor','--quiet','--verbose'],'ES-E1008':()=>['explain','ES-NOPE'],
 'ES-E2001':()=>['verify','--input',tmp('absent.json')],'ES-E2002':()=>['verify','--input',dir],
 'ES-E2003':()=>['verify','--input',file('broken.json','{')],
 'ES-E2004':()=>['check','--model',file('m.json','{}'),...M.slice(2)],
 'ES-E2005':()=>['inspect','--input',file('bad2.onnx','xxxx')],
 'ES-E2006':()=>['render','--input',tampered,'--out',tmp('z')],
 'ES-E2007':()=>['compare','--baseline',report,'--candidate',report],
 'ES-E2008':()=>['doctor','--out',path.join(file('plain','x'),'no','out.json')],
 'ES-E2009':()=>['render','--input',file('odd.json',JSON.stringify(sealedOdd)),'--out',tmp('w')],
 'ES-E2010':()=>['devices','--id','no-such-device','--today','2026-12-24'],
 'ES-E3001':()=>['benchmark','--runs','1'],'ES-E3002':()=>['plan',...M,'--precision','int4'],
 'ES-E3003':()=>['install','--ide','vim','--project',dir],
 'ES-E3004':()=>{const p=fresh();cli(['install','--ide','claude','--project',p]);return ['install','--ide','claude','--project',p];},
 'ES-E3005':()=>['serve','--reports',dir],
 'ES-E3007':()=>{const p=fresh();cli(['install','--ide','claude','--project',p]);fs.writeFileSync(path.join(p,'.claude','skills','edgesutra-prime','SKILL.md'),'mine');return ['install','--ide','claude','--project',p,'--update'];},
 'ES-E3008':()=>['uninstall','--ide','claude','--project',fresh()],
 'ES-E3009':()=>{const p=fresh();fs.writeFileSync(path.join(p,'.edgesutra-install.json'),'[]');return ['uninstall','--ide','claude','--project',p];},
 'ES-E3010':()=>['init','--dir',dir,'--model',FX('model-compatible.json')],
 'ES-E3011':()=>['completion','fish'],
};

test('each stable error code is reachable with message, cause and fix',()=>{
 for(const [code,args] of Object.entries(TRIGGERS)){
  const r=cli([...args(),'--json']);assert.equal(r.status,2,`${code}: ${r.stdout}${r.stderr}`);
  const e=one(r.stdout).error;assert.equal(e.code,code,JSON.stringify(e));assert.ok(e.message&&e.cause&&e.fix);
 }
 // ES-E3006 (port busy) and ES-E9999 (internal) are covered by the tests below.
 assert.deepEqual([...Object.keys(TRIGGERS),'ES-E3006','ES-E9999'].sort(),ERRORS.map(e=>e.code).sort());
});

test('busy port reports ES-E3006',async()=>{
 const holder=http.createServer();await new Promise(r=>holder.listen(0,'127.0.0.1',r));
 try{
  const r=await inproc(['serve','--reports',dir,'--port',String(holder.address().port),'--json'],{env:{EDGESUTRA_BEARER_TOKEN:TOKEN}});
  assert.equal(r.code,2);assert.equal(one(r.out).error.code,'ES-E3006');
 }finally{holder.close();}
});

test('unexpected failures report ES-E9999',async()=>{
 const registry=createRegistry([{name:'boom',summary:'fails',options:[],examples:['edgesutra boom'],exitCodes:{0:'ok',2:'error'},run:()=>{throw new TypeError('kaboom');}}]);
 const r=await inproc(['boom','--json'],{registry});assert.equal(r.code,2);assert.equal(one(r.out).error.code,'ES-E9999');
 assert.equal(toEsError('just a string').code,'ES-E9999');
 assert.equal(toEsError(Object.assign(new Error('x'),{code:'EACCES'})).code,'ES-E2001');
 assert.throws(()=>new EsError('ES-E0000','x'),/Unknown error code/);
});

test('the registry refuses malformed commands (planted) and accepts a good one (clean)',()=>{
 const good={name:'gallery',summary:'s',options:[],examples:['edgesutra gallery'],exitCodes:{0:'ok',2:'bad'},run(){}};
 assert.equal(createRegistry([good]).find('gallery'),good);
 assert.equal(createRegistry([good]).find('nope'),undefined);
 const bad=[{...good,name:'Bad Name'},{...good,summary:''},{...good,examples:[]},{...good,exitCodes:{0:'ok'}},{...good,run:null},{...good,options:[{name:'json',type:'boolean',description:'d'}]},{...good,options:[{name:'a',type:'number',description:'d'}]},{...good,options:[{name:'a',type:'string'}]}];
 for(const c of bad)assert.throws(()=>createRegistry([c]),/Invalid command/);
 assert.throws(()=>createRegistry([good,good]),/Invalid command/);
});

test('boolean options and positionals are parsed by the registry parser',async()=>{
 let seen;
 const registry=createRegistry([{name:'demo',summary:'s',options:[{name:'force',type:'boolean',description:'d'}],positionals:[{name:'target',required:true,description:'d'}],examples:['edgesutra demo x'],exitCodes:{0:'ok',2:'bad'},run:ctx=>{seen=ctx;return {data:{done:true}};}}]);
 assert.equal((await inproc(['demo','x','--force'],{registry})).code,0);
 assert.deepEqual([seen.options.force,seen.args],[true,['x']]);
 assert.match((await inproc(['demo'],{registry})).err,/ES-E1005/);
 assert.match((await inproc(['demo','x','-z'],{registry})).err,/ES-E1002/);
});

test('every command module on disk is registered',()=>{
 const onDisk=fs.readdirSync('packages/cli/commands').filter(f=>f.endsWith('.mjs')).map(f=>f.slice(0,-4)).sort();
 assert.deepEqual(onDisk,commands.map(c=>c.name).sort());
});

test('explain gives meaning, why, fix and what is NOT proven for every finding id and error code',async()=>{
 for(const id of [...Object.keys(RULES),...ERRORS.map(e=>e.code)]){
  const j=one((await inproc(['explain',id,'--json'])).out);
  assert.equal(j.id,id);for(const k of ['means','why','fix','notProven'])assert.ok(j[k],`${id} ${k}`);
 }
 const text=(await inproc(['explain','es-compat-operators'])).out;
 for(const s of ['ES-COMPAT-OPERATORS','What it means','Why it matters','How to fix it','What is NOT proven'])assert.ok(text.includes(s),s);
 const list=await inproc(['explain']);assert.ok(list.out.includes('ES-NOT-RUN-DEVICE')&&list.out.includes('ES-E1001'));
 assert.equal((await inproc(['explain','__proto__'])).code,2);
});

test('every finding id emitted by a real audit can be explained',()=>{
 const out=fresh();cli(['audit','--out',out,...BAD_M,...SMALL]);
 const findings=JSON.parse(fs.readFileSync(path.join(out,'audit-report.json'),'utf8')).findings;
 assert.ok(findings.length>3);for(const f of findings)assert.ok(Object.hasOwn(RULES,f.id),f.id);
});

// ---------- script checks: planted-bad must exit 1, clean must exit 0 ----------
function copyRepo(){
 const root=fresh();
 for(const d of ['packages','docs'])fs.cpSync(d,path.join(root,d),{recursive:true});
 return root;
}
const checkExplain=root=>spawnSync(process.execPath,['scripts/check-explain.mjs','--root',root],{encoding:'utf8'});
const edit=(root,rel,from,to)=>{const f=path.join(root,rel),s=fs.readFileSync(f,'utf8');assert.ok(s.includes(from),`${rel} lacks ${from}`);fs.writeFileSync(f,s.replace(from,to));};

test('check-explain: clean tree exits 0',()=>{const r=checkExplain(copyRepo());assert.equal(r.status,0,r.stderr);assert.equal(spawnSync(process.execPath,['scripts/check-explain.mjs']).status,0);});

test('check-explain: planted problems exit 1',()=>{
 const plants={
  'finding without explain entry':r=>edit(r,'packages/core/audit.mjs',"'ES-NOT-RUN-DEVICE'","'ES-NEW-FINDING'"),
  'new check without explain entry':r=>edit(r,'packages/core/compat.mjs',"add('os',","add('gpu','unknown','x');add('os',"),
  'unrecognised dynamic finding id':r=>edit(r,'packages/core/audit.mjs',"add('ES-SYNTHETIC-INPUT'","add(someId"),
  'duplicate error code':r=>edit(r,'packages/core/errors.mjs',"'ES-E1002'","'ES-E1001'"),
  'undocumented error code':r=>edit(r,'docs/CLI.md','ES-E3006','ES-XXXXX'),
  'used code missing from catalog':r=>edit(r,'packages/core/compat.mjs',"'ES-E2004'","'ES-E7777'"),
  'undocumented finding':r=>fs.writeFileSync(path.join(r,'docs/CLI.md'),fs.readFileSync(path.join(r,'docs/CLI.md'),'utf8').replaceAll('ES-SYNTHETIC-INPUT','ES-GONE')),
  'missing explain text':r=>edit(r,'packages/core/rules.mjs',"why:'Readers","why:'' && 'Readers"),
 };
 for(const [name,plant] of Object.entries(plants)){
  const root=copyRepo();plant(root);const r=checkExplain(root);assert.equal(r.status,1,`${name}: ${r.stdout}${r.stderr}`);}
});

test('CLI reference check: committed docs/CLI.md matches metadata (clean) and drift exits 1 (planted)',()=>{
 const gen=(...a)=>spawnSync(process.execPath,['scripts/gen-cli-docs.mjs',...a],{encoding:'utf8'});
 assert.equal(gen('--check').status,0);
 assert.equal(gen('--check','--out',file('stale.md','# old\n')).status,1);
 assert.equal(gen('--check','--out',tmp('missing.md')).status,1);
 const out=tmp('CLI.md');assert.equal(gen('--out',out).status,0);assert.equal(gen('--check','--out',out).status,0);
 for(const c of commands)assert.ok(referenceMarkdown().includes(`edgesutra ${c.name}`),c.name);
});

test('README, llms.txt and the Pages CLI page cover commands and exit codes',()=>{
 const readme=fs.readFileSync('README.md','utf8'),llms=fs.readFileSync('llms.txt','utf8'),page=fs.readFileSync('documents/html/15-cli-reference.html','utf8');
 for(const c of commands){assert.ok(readme.includes(`\`${c.name}`),`README ${c.name}`);assert.ok(page.includes(`edgesutra ${c.name}`),`page ${c.name}`);}
 for(const e of ERRORS)assert.ok(page.includes(e.code),e.code);
 assert.match(readme,/Exit codes/);assert.match(llms,/edgesutra explain/);
});
