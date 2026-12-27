// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {checkReadiness,bundleHash,verifyBundle,isThin,uniqueWords,hashFile} from '../packages/watch/readiness.mjs';
import {readinessPageBody,readinessIndexBody,robotsMeta} from '../packages/watch/pages.mjs';

const ROOT=path.resolve(import.meta.dirname,'..');
const NOW='2026-12-24';
const temp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'es-ready-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;};

test('pinned fixture model hashes match the recorded values',()=>{
 assert.equal(hashFile(path.join(ROOT,'fixtures/models/tiny.onnx')),'49108b19ddaad752f02522d53655f5597c9f20ec7422c272a939f1559b354f73');
 assert.equal(hashFile(path.join(ROOT,'fixtures/models/unsupported.onnx')),'2f4608a01ced069fd1505c519375554e7ed4063426d72272b75ddb4569b1d16b');
});

test('thin pages are detected and long unique text is not thin',()=>{
 assert.equal(isThin('<p>short page</p>'),true);
 const words=Array.from({length:260},(_,i)=>'word'+i).join(' ');
 assert.equal(isThin(`<p>${words}</p>`),false);
 assert.ok(uniqueWords('<p>Alpha alpha beta</p>')>=2);
 assert.equal(uniqueWords('<script>hiddenword</script\t\n bar><p>visibleword</p>'),1);
 assert.match(robotsMeta('<p>thin</p>'),/noindex/);
 assert.equal(robotsMeta(`<p>${words}</p>`),'');
});

test('planted bundle hash mismatch fails and a matching bundle passes',t=>{
 const d=temp(t);
 const bundle=path.join(d,'data/readiness/demo');
 fs.mkdirSync(bundle,{recursive:true});
 fs.mkdirSync(path.join(d,'data/readiness'),{recursive:true});
 fs.copyFileSync(path.join(ROOT,'fixtures/models/tiny.onnx'),path.join(d,'model.onnx'));
 const audit={kind:'audit-report',verdict:'REVIEW_REQUIRED',toolVersion:'0.2.2',recordedAt:'2026-12-24T00:00:00.000Z',subject:{modelId:'tiny.onnx',deviceId:'fictional-arm64-prototype',runtimeId:'onnx-cpu-declared',inputs:'user-supplied'},findings:[],evidence:[],notTested:['Physical device'],compatibilityStatus:'REQUIRES_VERIFICATION'};
 fs.writeFileSync(path.join(bundle,'audit-report.json'),JSON.stringify(audit));
 const hash=hashFile(path.join(bundle,'audit-report.json'));
 fs.writeFileSync(path.join(bundle,'SHA256SUMS.txt'),`${hash}  audit-report.json\n`);
 const page={id:'demo',title:'Demo',question:'Demo?',modelFile:'model.onnx',modelSha256:hashFile(path.join(d,'model.onnx')),bundleDir:'data/readiness/demo',bundleSha256:bundleHash(bundle),date:'2026-12-24',toolVersion:'0.2.2',verdict:'REVIEW_REQUIRED',tier:'METADATA_ONLY'};
 fs.writeFileSync(path.join(d,'data/readiness/index.json'),JSON.stringify({schemaVersion:1,pages:[page]}));
 const pagesDir=path.join(d,'pages');fs.mkdirSync(pagesDir);
 const html=readinessPageBody({page,audit,now:NOW,bundleHref:'../data/readiness/demo/audit-report.json'});
 fs.writeFileSync(path.join(pagesDir,'demo.html'),robotsMeta(html)+html);
 assert.deepEqual(verifyBundle(bundle),[]);
 assert.deepEqual(checkReadiness(d,{pagesDir}),[]);
 page.bundleSha256='0'.repeat(64);
 fs.writeFileSync(path.join(d,'data/readiness/index.json'),JSON.stringify({schemaVersion:1,pages:[page]}));
 assert.ok(checkReadiness(d,{pagesDir}).some(p=>p.includes('bundle hash mismatch')));
 fs.writeFileSync(path.join(bundle,'audit-report.json'),'{"tampered":true}');
 assert.ok(verifyBundle(bundle).some(p=>p.includes('hash mismatch')));
 const r=spawnSync(process.execPath,[path.join(ROOT,'scripts/check-readiness-pages.mjs'),'--root',d,'--pages',pagesDir],{encoding:'utf8'});
 assert.equal(r.status,1);
 assert.match(readinessIndexBody({pages:[page],now:NOW}),/edge-ready/);
});

test('more than 30 readiness pages is rejected',t=>{
 const d=temp(t);
 fs.mkdirSync(path.join(d,'data/readiness'),{recursive:true});
 const pages=Array.from({length:31},(_,i)=>({id:'p'+i,modelFile:'x',modelSha256:'a'.repeat(64),bundleDir:'missing',bundleSha256:'b'.repeat(64)}));
 fs.writeFileSync(path.join(d,'data/readiness/index.json'),JSON.stringify({schemaVersion:1,pages}));
 assert.ok(checkReadiness(d).some(p=>p.includes('more than 30')));
});
