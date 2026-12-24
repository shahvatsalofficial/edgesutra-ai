// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Seeded property and fuzz tests with no dependencies. A failure prints the seed and case; set
// EDGESUTRA_FUZZ_SEED or EDGESUTRA_FUZZ_RUNS to explore further.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inspectOnnxBuffer} from '../packages/core/onnx.mjs';
import {checkCompatibility} from '../packages/core/compat.mjs';
import {sealed,validateHash,stable,pctl} from '../packages/core/util.mjs';
import {htmlReport} from '../packages/reporting/report.mjs';
import {runAudit} from '../packages/core/audit.mjs';

const bounded=(value,fallback,max)=>{const n=Number(value??fallback);return Number.isInteger(n)&&n>=1&&n<=max?n:fallback;};
const SEED=bounded(process.env.EDGESUTRA_FUZZ_SEED,1,2**31);
const RUNS=bounded(process.env.EDGESUTRA_FUZZ_RUNS,500,100000);

function property(name,check){
 test(name,()=>{
  let s=SEED>>>0;const next=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
  const int=n=>Math.floor(next()*n),pick=a=>a[int(a.length)],list=(n,f)=>Array.from({length:int(n)},f);
  for(let run=0;run<RUNS;run++){try{check({next,int,pick,list});}catch(e){e.message=`seed ${SEED}, case ${run}: ${e.message}`;throw e;}}
 });
}

const varint=n=>{const a=[];while(n>127){a.push((n&127)|128);n>>>=7;}a.push(n);return Buffer.from(a);};
const field=(num,value)=>{const b=Buffer.from(value);return Buffer.concat([varint(num*8+2),varint(b.length),b]);};
const word=g=>g.pick('ABCDEFGHIJ')+g.list(6,()=>g.pick('abcxyz019_é')).join('');
const json=(g,depth=0)=>g.pick(depth>3?[()=>null,()=>g.int(100),()=>word(g)]:[()=>null,()=>g.next()<.5,()=>g.int(1e6)-5e5,()=>word(g),()=>g.list(4,()=>json(g,depth+1)),()=>Object.fromEntries(g.list(4,()=>[word(g),json(g,depth+1)]))])();

property('random bytes never escape the ONNX reader as a non-Error',g=>{
 const bytes=Buffer.from(g.list(80,()=>g.int(256)));
 try{inspectOnnxBuffer(bytes);}catch(e){assert.equal(e.constructor,Error,`${bytes.toString('hex')}: ${e}`);}
});

property('a generated ONNX graph round-trips its operators and node count',g=>{
 const nodes=Array.from({length:1+g.int(8)},()=>({op:word(g),domain:g.next()<.3?word(g):''}));
 const graph=Buffer.concat(nodes.map(n=>field(1,Buffer.concat([field(4,n.op),field(7,n.domain)]))));
 const model=field(7,graph);
 const out=inspectOnnxBuffer(model);
 assert.equal(out.nodeCount,nodes.length);
 assert.deepEqual(out.operators,[...new Set(nodes.map(n=>n.domain?`${n.domain}::${n.op}`:n.op))].sort());
 assert.throws(()=>inspectOnnxBuffer(model.subarray(0,model.length-1-g.int(graph.length))),Error);
});

property('a sealed body verifies, ignores key order and detects any added field',g=>{
 const body=Object.fromEntries(g.list(6,()=>[word(g),json(g)]));
 const report=sealed(body);
 assert.ok(validateHash(JSON.parse(JSON.stringify(report))));
 assert.equal(stable(Object.fromEntries(Object.entries(body).reverse())),stable(body));
 assert.ok(!validateHash({...report,'~tampered':json(g)}));
});

property('compatibility never passes a missing operator and never claims device execution',g=>{
 const ops=['Add','Relu','Conv','MatMul'],some=()=>g.list(4,()=>g.pick(ops));
 const model={schemaVersion:1,id:'m',format:g.pick(['onnx','toy']),operators:some(),requiredMemoryMB:g.pick([undefined,0,64,4096])};
 const device={schemaVersion:1,id:'d',architecture:g.pick(['x64','arm64']),availableMemoryMB:g.int(512),installedRuntimes:g.pick([undefined,[],['r']])};
 const runtime={schemaVersion:1,id:'r',formats:['onnx'],operators:some(),precisions:['float32'],architectures:g.pick([undefined,['any'],['arm64']])};
 const out=checkCompatibility(model,device,runtime);
 const supported=model.operators.every(o=>runtime.operators.includes(o))&&model.format==='onnx';
 if(!supported)assert.equal(out.status,'INCOMPATIBLE');
 assert.equal(out.deviceExecution,'NOT_RUN');
 assert.ok(validateHash(out));
});

property('arbitrary JSON manifests are rejected with an Error, not a crash',g=>{
 const manifest=extra=>g.next()<.2?json(g):{schemaVersion:1,id:'x',...Object.fromEntries(extra.map(([k,v])=>[k,g.next()<.3?json(g):v]))};
 try{
  checkCompatibility(manifest([['format','onnx'],['operators',['Add']]]),manifest([['architecture','x64'],['availableMemoryMB',1],['installedRuntimes',[]]]),manifest([['formats',['onnx']],['operators',[]],['precisions',[]],['architectures',[]],['os',[]]]));
 }catch(e){assert.equal(e.constructor,Error,e.stack);}
});

property('percentiles stay within the sample range',g=>{
 const sorted=g.list(20,()=>g.int(1000)).sort((a,b)=>a-b),p=pctl(sorted,g.next());
 if(sorted.length)assert.ok(p>=sorted[0]&&p<=sorted.at(-1));else assert.equal(p,null);
});

test('installedRuntimes must be a list, so a string cannot match by substring',()=>{
 const out=checkCompatibility({schemaVersion:1,id:'m',format:'onnx',operators:[]},{schemaVersion:1,id:'d',architecture:'x64',availableMemoryMB:1,installedRuntimes:'not-r'},{schemaVersion:1,id:'r',formats:['onnx'],operators:[],precisions:['float32']});
 assert.equal(out.checks.find(c=>c.name==='runtime-present').result,'unknown');
});

test('hostile manifest text is escaped in the HTML report',async()=>{
 const {summary}=await runAudit({bench:{runs:2,iterations:1,inputs:2}});
 const hostile='<img src=x onerror=alert(1)>';
 const html=htmlReport(sealed({...summary,integrity:undefined,findings:[{id:hostile,severity:'review',title:hostile,detail:hostile}]}));
 assert.ok(!html.includes(hostile));
});
