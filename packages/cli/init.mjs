// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Guided project scaffold: answers or flags in, manifests + config + optional workflow out.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {EsError} from '../core/errors.mjs';
import {inspectOnnx} from '../core/onnx.mjs';
import {readJson} from '../core/util.mjs';
import {validateManifest} from '../core/compat.mjs';

export const DEVICE_CLASSES=Object.freeze(['low-end','sbc','phone','desktop']);
export const RUNTIMES=Object.freeze(['toy-js','onnx-cpu-declared']);
export const PRECISIONS=Object.freeze(['int8','float16','float32']);
export const CI_VALUES=Object.freeze(['yes','no']);

const DEVICES={
 'low-end':{schemaVersion:1,id:'declared-low-end',os:'linux',architecture:'arm64',availableMemoryMB:256,installedRuntimes:[],capabilitySource:'declared by edgesutra init from the low-end device class; not probed hardware'},
 sbc:{schemaVersion:1,id:'declared-sbc',os:'linux',architecture:'arm64',availableMemoryMB:1024,installedRuntimes:[],capabilitySource:'declared by edgesutra init from the sbc device class; not probed hardware'},
 phone:{schemaVersion:1,id:'declared-phone',os:'linux',architecture:'arm64',availableMemoryMB:2048,installedRuntimes:[],capabilitySource:'declared by edgesutra init from the phone device class; not probed hardware'},
 desktop:{schemaVersion:1,id:'declared-desktop',os:'linux',architecture:'x64',availableMemoryMB:8192,installedRuntimes:[],capabilitySource:'declared by edgesutra init from the desktop device class; not probed hardware'},
};
const RUNTIME_MANIFESTS={
 'toy-js':{schemaVersion:1,id:'toy-js',formats:['toy-json'],operators:['MatMul','Add','Relu'],precisions:['float32','int8','float16'],architectures:['any'],os:['linux','windows','darwin'],capabilitySource:'declared by edgesutra init; not a certified runtime'},
 'onnx-cpu-declared':{schemaVersion:1,id:'onnx-cpu-declared',formats:['onnx'],operators:['Add','Relu','MatMul','Conv','Gemm'],precisions:['float32','int8','float16'],architectures:['arm64','x64'],os:['linux','darwin','win32'],capabilitySource:'declared by edgesutra init; illustrative operator subset, not full ONNX Runtime'},
};

export const INIT_QUESTIONS=Object.freeze([
 {key:'model',ask:'Where is the model file (ONNX or JSON manifest)?',why:'The audit needs your model, not the bundled fictional fixtures.',fallback:''},
 {key:'deviceClass',ask:'Device class (low-end, sbc, phone, desktop)?',why:'Memory, architecture and OS change whether a static check can pass.',fallback:'low-end'},
 {key:'runtime',ask:'Runtime (toy-js, onnx-cpu-declared)?',why:'Format, operators and precision must match what the runtime declares.',fallback:'toy-js'},
 {key:'precision',ask:'Precision goal (int8, float16, float32)?',why:'The conversion plan and the precision check use this goal.',fallback:'int8'},
 {key:'budgets',ask:'Memory budget in MB?',why:'A model that does not fit the declared memory is blocked early.',fallback:'256'},
 {key:'ci',ask:'Add a CI workflow (yes or no)?',why:'A workflow file lets a pull request fail when a static check fails.',fallback:'no'},
]);

export function safeRel(rel){
 const s=String(rel??'');
 if(!s||s.includes('\0')||path.isAbsolute(s))throw new EsError('ES-E3010',`Unsafe path: ${rel}`);
 const parts=s.split(/[/\\]/).filter(p=>p&&p!=='.');
 if(parts.includes('..'))throw new EsError('ES-E3010',`Path traversal rejected: ${rel}`);
 if(!parts.length)throw new EsError('ES-E3010',`Unsafe path: ${rel}`);
 return parts.join('/');
}

function rejectDotDot(raw,label){
 const s=String(raw??'');
 if(!s||s.includes('\0'))throw new EsError('ES-E3010',`Unsafe ${label}`);
 if(s.split(/[/\\]/).includes('..'))throw new EsError('ES-E3010',`Path traversal rejected in ${label}`);
}

function choice(value,allowed,label){
 const v=String(value??'').trim().toLowerCase();
 if(!allowed.includes(v))throw new EsError('ES-E1006',`${label} must be one of: ${allowed.join(', ')}`);
 return v;
}

function memoryMB(value){
 const n=Number(value);
 if(!Number.isInteger(n)||n<1||n>1_000_000)throw new EsError('ES-E1006','Memory budget must be an integer from 1 to 1000000');
 return n;
}
function latencyMS(value){
 if(value===undefined||value==='')return null;
 const n=Number(value);
 if(!Number.isFinite(n)||n<=0||n>1_000_000)throw new EsError('ES-E1006','Latency budget must be a positive number of milliseconds');
 return n;
}

export async function askAnswers({stdin,stderr,defaults={}}){
 const rl=readline.createInterface({input:stdin,terminal:false});
 const lines=rl[Symbol.asyncIterator]();
 const out={};
 try{
  for(const q of INIT_QUESTIONS){
   stderr.write(`${q.why}\n${q.ask} `);
   const step=await lines.next();
   const typed=step.done?'':String(step.value??'').trim();
   out[q.key]=typed||defaults[q.key]||q.fallback;
  }
 }finally{rl.close();}
 if(!out.model)throw new EsError('ES-E1005','Missing --model');
 return out;
}

function destRoot(dirArg,positional){
 const raw=positional??dirArg??'.';
 rejectDotDot(raw,'--dir');
 const root=path.resolve(raw);
 if(fs.existsSync(root)){
  const st=fs.lstatSync(root);
  if(st.isSymbolicLink())throw new EsError('ES-E3010','Init refuses a symlinked directory');
  if(!st.isDirectory())throw new EsError('ES-E3010','--dir must be a directory');
 }
 return root;
}

function fileList(ci){
 const files=['model.json','device.json','runtime.json','edgesutra.config.json','EDGESUTRA.md'];
 if(ci==='yes')files.push('.github/workflows/edgesutra-audit.yml');
 return files;
}

function snippet(answers){
 return `# EdgeSutra in this project

Declared manifests were written by \`edgesutra init\`. They are claims, not measurements.

\`\`\`bash
npx edgesutra-ai audit --out ./edge-audit --model model.json --device device.json --runtime runtime.json
\`\`\`

- Device class: ${answers.deviceClass}
- Runtime: ${answers.runtime}
- Precision goal: ${answers.precision}
- Memory budget: ${answers.memoryMB} MB
- Device execution stays NOT_RUN until you measure on the hardware.
`;
}

function workflow(){
 return `name: EdgeSutra audit
on:
  push:
  pull_request:
permissions:
  contents: read
jobs:
  audit:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
      - run: npx --yes edgesutra-ai audit --out edge-audit --model model.json --device device.json --runtime runtime.json
`;
}

async function loadModel(modelPath,precision){
 if(!modelPath||String(modelPath).includes('\0'))throw new EsError('ES-E2001','Model path is missing or unsafe');
 if(!fs.existsSync(modelPath))throw new EsError('ES-E2001',`Model file not found: ${modelPath}`);
 const lower=modelPath.toLowerCase();
 if(lower.endsWith('.onnx')){
  const info=await inspectOnnx(modelPath);
  return {schemaVersion:1,id:path.basename(modelPath),format:'onnx',operators:info.operators,precision,source:'declared from ONNX metadata inspection; model was not executed'};
 }
 const body=readJson(modelPath);
 if(!body||typeof body!=='object')throw new EsError('ES-E2004','Model manifest must be a JSON object');
 return {...body,precision:body.precision||precision};
}

function writeFileExclusive(file,text,force){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const nofollow=fs.constants.O_NOFOLLOW??0;
 const refuseExisting=()=>{
  let st;
  try{st=fs.lstatSync(file);}catch{throw new EsError('ES-E3010',`Refusing to overwrite existing file: ${path.basename(file)}`);}
  if(st.isSymbolicLink()||!st.isFile())throw new EsError('ES-E3010',`Refusing to replace non-file: ${file}`);
  throw new EsError('ES-E3010',`Refusing to overwrite existing file: ${path.basename(file)}`);
 };
 if(!force){
  let fd;
  try{fd=fs.openSync(file,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|nofollow,0o600);}
  catch(e){
   if(e.code==='EEXIST'||e.code==='ELOOP')refuseExisting();
   throw e;
  }
  try{fs.writeFileSync(fd,text);}finally{fs.closeSync(fd);}
  return;
 }
 let named;
 try{named=fs.lstatSync(file);}catch(e){if(e.code!=='ENOENT')throw e;}
 if(named&&(named.isSymbolicLink()||!named.isFile()))throw new EsError('ES-E3010',`Refusing to replace non-file: ${file}`);
 const flags=named
  ?(fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_TRUNC|nofollow)
  :(fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|nofollow);
 let fd;
 try{fd=fs.openSync(file,flags,0o600);}
 catch(e){
  if(e.code==='EEXIST'||e.code==='ELOOP')throw new EsError('ES-E3010',`Refusing to replace non-file: ${file}`);
  throw e;
 }
 try{
  const opened=fs.fstatSync(fd);
  if(!opened.isFile())throw new EsError('ES-E3010',`Refusing to replace non-file: ${file}`);
  fs.writeFileSync(fd,text);
 }finally{fs.closeSync(fd);}
}

export async function runInit({options:o,args,stdin=process.stdin,stderr=process.stderr,interactive}){
 const canPrompt=interactive??(stdin!==process.stdin||Boolean(stdin?.isTTY));
 const root=destRoot(o.dir,args[0]);
 let answers;
 if(o.yes){
  if(!o.model)throw new EsError('ES-E1005','Missing --model');
  answers={model:o.model,deviceClass:o['device-class']||'low-end',runtime:o.runtime||'toy-js',precision:o.precision||'int8',budgets:o['budget-memory']||'256',ci:o.ci||'no'};
 }else if(o.model&&o['device-class']&&o.runtime&&o.precision&&o['budget-memory']&&o.ci){
  answers={model:o.model,deviceClass:o['device-class'],runtime:o.runtime,precision:o.precision,budgets:o['budget-memory'],ci:o.ci};
 }else{
  if(!canPrompt)throw new EsError('ES-E3010','Non-interactive init needs --yes and --model (or every answer flag)');
  answers=await askAnswers({stdin,stderr,defaults:{model:o.model,deviceClass:o['device-class'],runtime:o.runtime,precision:o.precision,budgets:o['budget-memory'],ci:o.ci}});
 }
 answers.deviceClass=choice(answers.deviceClass,DEVICE_CLASSES,'Device class');
 answers.runtime=choice(answers.runtime,RUNTIMES,'Runtime');
 answers.precision=choice(answers.precision,PRECISIONS,'Precision');
 answers.ci=choice(answers.ci,CI_VALUES,'CI');
 answers.memoryMB=memoryMB(answers.budgets);
 answers.latencyMs=latencyMS(o['budget-latency']);

 const model=await loadModel(answers.model,answers.precision);
 const device={...DEVICES[answers.deviceClass],availableMemoryMB:answers.memoryMB};
 const runtime={...RUNTIME_MANIFESTS[answers.runtime]};
 validateManifest(model,device,runtime);

 const config={schemaVersion:1,kind:'edgesutra-config',model:'model.json',device:'device.json',runtime:'runtime.json',precision:answers.precision,deviceClass:answers.deviceClass,runtimeId:runtime.id,budgets:{memoryMB:answers.memoryMB,latencyMs:answers.latencyMs},ci:answers.ci==='yes'};
 const rels=fileList(answers.ci);
 for(const rel of rels)safeRel(rel);
 const abs=rels.map(rel=>path.join(root,rel));
 const payload={
  'model.json':JSON.stringify(model,null,2)+'\n',
  'device.json':JSON.stringify(device,null,2)+'\n',
  'runtime.json':JSON.stringify(runtime,null,2)+'\n',
  'edgesutra.config.json':JSON.stringify(config,null,2)+'\n',
  'EDGESUTRA.md':snippet(answers),
 };
 if(answers.ci==='yes')payload['.github/workflows/edgesutra-audit.yml']=workflow();

 if(!o['dry-run']){
  if(!o.force){
   const hit=abs.filter(f=>fs.existsSync(f));
   if(hit.length)throw new EsError('ES-E3010',`Refusing to overwrite existing files: ${hit.map(f=>path.relative(root,f)||path.basename(f)).join(', ')}`);
  }
  if(!fs.existsSync(root))fs.mkdirSync(root,{recursive:true});
  try{
   for(const rel of rels)writeFileExclusive(path.join(root,rel),payload[rel],Boolean(o.force));
  }catch(err){
   if(err instanceof EsError)throw err;
   throw new EsError('ES-E2008',err.message);
  }
 }

 const files=abs;
 return {
  data:{ok:true,dryRun:Boolean(o['dry-run']),directory:root,files,config},
  text:o['dry-run']?[`Dry run; nothing written. Would write:`,...files.map(f=>`  ${f}`)].join('\n'):[`Wrote ${files.length} files in ${root}`,...files.map(f=>`  ${f}`),'Next: edgesutra audit --out ./edge-audit --model model.json --device device.json --runtime runtime.json'].join('\n'),
 };
}
