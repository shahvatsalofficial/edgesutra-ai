#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Run real audits of the pinned public ONNX fixtures and write data/readiness. Does not download models.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {hashFile,bundleHash,verifyBundle} from '../packages/watch/readiness.mjs';

const ROOT=path.resolve(import.meta.dirname,'..');
const PINNED={
 'fixtures/models/tiny.onnx':'49108b19ddaad752f02522d53655f5597c9f20ec7422c272a939f1559b354f73',
 'fixtures/models/unsupported.onnx':'2f4608a01ced069fd1505c519375554e7ed4063426d72272b75ddb4569b1d16b'
};

const PAGES=[
 {id:'tiny-onnx-fictional-arm64',modelFile:'fixtures/models/tiny.onnx',device:'fixtures/device-cpu.json',runtime:'fixtures/runtime-onnx-cpu.json',question:'Is fixtures/models/tiny.onnx edge-ready for the declared fictional-arm64-prototype device?',title:'Is tiny.onnx edge-ready for the declared fictional ARM64 device?'},
 {id:'unsupported-onnx-fictional-arm64',modelFile:'fixtures/models/unsupported.onnx',device:'fixtures/device-cpu.json',runtime:'fixtures/runtime-onnx-cpu.json',question:'Is fixtures/models/unsupported.onnx edge-ready for the declared fictional-arm64-prototype device?',title:'Is unsupported.onnx edge-ready for the declared fictional ARM64 device?'}
];

export function buildReadiness(root=ROOT){
 const outRoot=path.join(root,'data/readiness');
 fs.mkdirSync(outRoot,{recursive:true});
 const pages=[];
 for(const spec of PAGES){
  const model=path.join(root,spec.modelFile);
  const got=hashFile(model);
  if(got!==PINNED[spec.modelFile])throw new Error(`${spec.modelFile}: hash ${got} does not match the pinned value`);
  const bundleDir=path.join('data/readiness',spec.id);
  const abs=path.join(root,bundleDir);
  fs.rmSync(abs,{recursive:true,force:true});
  const r=spawnSync(process.execPath,[path.join(root,'packages/cli/index.mjs'),'audit','--out',abs,'--onnx',model,'--device',path.join(root,spec.device),'--runtime',path.join(root,spec.runtime),'--runs','3','--iterations','20','--inputs','8'],{cwd:root,encoding:'utf8'});
  if(r.status!==0&&r.status!==1)throw new Error(`audit failed for ${spec.id}: ${r.stderr||r.stdout}`);
  const bad=verifyBundle(abs);if(bad.length)throw new Error(bad.join('; '));
  const audit=JSON.parse(fs.readFileSync(path.join(abs,'audit-report.json'),'utf8'));
  pages.push({
   id:spec.id,
   title:spec.title,
   question:spec.question,
   modelFile:spec.modelFile,
   modelSha256:got,
   bundleDir:bundleDir.replaceAll('\\','/'),
   bundleSha256:bundleHash(abs),
   date:(audit.recordedAt??'').slice(0,10),
   toolVersion:audit.toolVersion,
   verdict:audit.verdict,
   tier:'METADATA_ONLY'
  });
 }
 const index={schemaVersion:1,pages};
 fs.writeFileSync(path.join(outRoot,'index.json'),JSON.stringify(index,null,2)+'\n');
 return index;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log(JSON.stringify(buildReadiness()));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
