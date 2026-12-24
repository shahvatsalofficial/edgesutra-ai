// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Device gallery contract. Every check script has a clean run (exit 0) and planted-bad runs (exit 1).
// Dates are injected (--today); no test depends on the real clock or the network.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {trySymlink} from './helpers.mjs';
import {assertGallery,auditDevices,checkDevices,deviceFolders,fleetMatrix,isDate,listGallery,MINUS,monthsBefore,readDevice,snapshotAudit,TODAY,writeFleet} from '../packages/core/devices.mjs';
import {runAudit} from '../packages/core/audit.mjs';
import {EsError} from '../packages/core/errors.mjs';

const ROOT=path.resolve('.');
const FIXTURE_TODAY='2026-12-24';
const NAMES=['esp32-s3-tinyml','jetson-orin-nano','pixel-android','raspberry-pi-5','windows-copilot-plus-npu'];
let dir,seq=0;
const fresh=()=>{const d=path.join(dir,`p${++seq}`);fs.mkdirSync(d);return d;};
const script=(name,...args)=>spawnSync(process.execPath,[path.join('scripts',name),...args],{encoding:'utf8',timeout:120000});

// A private copy of devices/ that a test can break.
function copyDevices(){const d=path.join(fresh(),'devices');fs.cpSync('devices',d,{recursive:true});return d;}
const manifest=d=>path.join(d,'raspberry-pi-5','device.json');
function editDevice(d,fn){const f=manifest(d),j=JSON.parse(fs.readFileSync(f,'utf8'));fn(j);fs.writeFileSync(f,JSON.stringify(j,null,2));}
function editSnapshot(d,name,fn){const f=path.join(d,name,'verdict-snapshot.json'),j=JSON.parse(fs.readFileSync(f,'utf8'));fn(j);fs.writeFileSync(f,JSON.stringify(j,null,2));}

before(()=>{dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-devices-'));});
after(()=>fs.rmSync(dir,{recursive:true,force:true}));

// ---------- clean runs ----------
test('check-devices: the committed gallery is clean (exit 0) with the injected date',()=>{
 const r=script('check-devices.mjs','--today',FIXTURE_TODAY);
 assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/5 device folders valid/);
});
test('check-devices --write-snapshots rewrites matching snapshots (exit 0)',()=>{
 const d=copyDevices();
 const w=script('check-devices.mjs','--devices',d,'--write-snapshots','--today',FIXTURE_TODAY);
 assert.equal(w.status,0,w.stdout+w.stderr);
 const r=script('check-devices.mjs','--devices',d,'--today',FIXTURE_TODAY);assert.equal(r.status,0,r.stderr);
});
test('audit-devices: every reference bundle matches its committed verdict snapshot (exit 0)',()=>{
 const r=script('audit-devices.mjs');assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/5 of 5 .* match/);
});
test('gallery lists the five popular targets, all declared and never probed',()=>{
 assert.deepEqual(deviceFolders(),NAMES);
 for(const e of listGallery({today:FIXTURE_TODAY})){
  assert.equal(e.sourceTag,'declared');assert.equal(e.deviceExecution,'NOT_RUN');
  assert.match(e.specSheet.url,/^https:\/\//);assert.ok(isDate(e.specSheet.recordedOn));
  assert.equal(e.numbers.availableMemoryMB.label,'as declared by vendor');
  assert.equal(e.numbers.availableMemoryMB.source,e.specSheet.url);
 }
});
test('declared memory fits static checks only where the vendor number allows it',()=>{
 const by=Object.fromEntries(listGallery({today:FIXTURE_TODAY}).map(e=>[e.name,[e.compatibilityStatus,e.verdict]]));
 assert.deepEqual(by,{'esp32-s3-tinyml':['INCOMPATIBLE','BLOCKED'],'jetson-orin-nano':['REQUIRES_VERIFICATION','REVIEW_REQUIRED'],
  'pixel-android':['INCOMPATIBLE','BLOCKED'],'raspberry-pi-5':['REQUIRES_VERIFICATION','REVIEW_REQUIRED'],'windows-copilot-plus-npu':['REQUIRES_VERIFICATION','REVIEW_REQUIRED']});
});
test('fleet matrix marks unmeasured cells with a dash and never prints a made-up number',()=>{
 const out=path.join(fresh(),'fleet-matrix.json');
 const m=writeFleet(out,{today:FIXTURE_TODAY});
 assert.equal(m.kind,'fleet-matrix');assert.equal(m.demo,true);assert.equal(m.rows.length,5);
 for(const row of m.rows){
  assert.equal(row.sourceTag,'declared');
  for(const k of ['targetLatency','energyWh','peakMemoryBytes'])assert.equal(row[k],MINUS);
  assert.equal(row.deviceExecution,'NOT_RUN');
 }
 const text=JSON.stringify(m);
 assert.ok(!/MEASURED_ON_DEVICE|probed":true/.test(text));
 assert.deepEqual(JSON.parse(fs.readFileSync(out,'utf8')),m);
 assert.equal(m.rows.find(r=>r.name==='esp32-s3-tinyml').availableMemoryMB,0.5);
});

// ---------- planted-bad: check-devices must exit 1 ----------
const CHECK_PLANTS={
 'invented number with no source':d=>editDevice(d,j=>{j.availableMemoryMB=65536;j.gallery.numbers.availableMemoryMB.label='as declared by vendor';delete j.gallery.numbers.availableMemoryMB.source;}),
 'invented number whose source is not the cited spec sheet':d=>editDevice(d,j=>{j.gallery.numbers.availableMemoryMB.source='https://example.invalid/made-up';}),
 'number marked as measured although nothing was probed':d=>editDevice(d,j=>{j.gallery.numbers.availableMemoryMB.label='measured';}),
 'spec sheet URL missing':d=>editDevice(d,j=>{delete j.gallery.specSheet;}),
 'spec sheet URL is not https':d=>editDevice(d,j=>{j.gallery.specSheet.url='http://www.raspberrypi.com/';}),
 'source tag is neither declared nor probed':d=>editDevice(d,j=>{j.gallery.sourceTag='guessed';}),
 'probed tag without probe evidence':d=>editDevice(d,j=>{j.gallery.sourceTag='probed';}),
 'id does not match the folder':d=>editDevice(d,j=>{j.id='other-board';}),
 'README missing':d=>fs.rmSync(path.join(d,'raspberry-pi-5','README.md')),
 'README does not cite the spec sheet':d=>fs.writeFileSync(path.join(d,'raspberry-pi-5','README.md'),'# Pi\n'),
 'README claims a probed device':d=>fs.appendFileSync(path.join(d,'raspberry-pi-5','README.md'),'\nsource tag: probed\n'),
 'device folder missing':d=>fs.rmSync(path.join(d,'esp32-s3-tinyml'),{recursive:true}),
 'extra unexpected file':d=>fs.writeFileSync(path.join(d,'raspberry-pi-5','notes.txt'),'x'),
 'reference model missing':d=>fs.rmSync(path.join(d,'reference','model.json')),
 'unknown top-level manifest field':d=>editDevice(d,j=>{j.tops=99;}),
 'architecture missing':d=>editDevice(d,j=>{delete j.architecture;}),
 'recorded date older than 18 months and not marked stale':d=>editDevice(d,j=>{j.gallery.specSheet.recordedOn='2024-01-15';}),
 'recorded date in the future':d=>editDevice(d,j=>{j.gallery.specSheet.recordedOn='2027-06-01';}),
 'recorded date is not a real calendar day':d=>editDevice(d,j=>{j.gallery.specSheet.recordedOn='2026-02-30';}),
 'stale flag set but the record is still fresh':d=>editDevice(d,j=>{j.gallery.specSheet.stale=true;}),
 'verdict snapshot missing':d=>fs.rmSync(path.join(d,'raspberry-pi-5','verdict-snapshot.json')),
 'verdict snapshot edited by hand':d=>editSnapshot(d,'raspberry-pi-5',j=>{j.verdict='GO_CANDIDATE';}),
 'verdict snapshot claims the device ran':d=>editSnapshot(d,'raspberry-pi-5',j=>{j.deviceExecution='RAN';}),
};
for(const [name,plant] of Object.entries(CHECK_PLANTS)){
 test(`check-devices planted-bad: ${name} exits 1`,()=>{
  const d=copyDevices();plant(d);
  const r=script('check-devices.mjs','--devices',d,'--today',FIXTURE_TODAY);
  assert.equal(r.status,1,`${name}: ${r.stdout}${r.stderr}`);
  assert.match(r.stderr,/device check failed/i);
 });
}
test('check-devices: a record older than 18 months passes only when marked stale',()=>{
 const d=copyDevices();
 editDevice(d,j=>{j.gallery.specSheet.recordedOn='2024-01-15';j.gallery.specSheet.stale=true;});
 fs.writeFileSync(path.join(d,'raspberry-pi-5','README.md'),fs.readFileSync(path.join(d,'raspberry-pi-5','README.md'),'utf8')+'\n\nThis record is **stale**: the spec sheet was recorded on 2024-01-15.\n');
 const w=script('check-devices.mjs','--devices',d,'--today',FIXTURE_TODAY,'--write-snapshots');
 assert.equal(w.status,0,w.stdout+w.stderr);
 const r=script('check-devices.mjs','--devices',d,'--today',FIXTURE_TODAY);
 assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/stale/);
});
test('check-devices: exactly 18 months is still fresh; one day more is stale-or-fail',()=>{
 assert.equal(monthsBefore('2026-12-24',18),'2025-06-24');
 const ok=copyDevices();editDevice(ok,j=>{j.gallery.specSheet.recordedOn='2025-06-24';});
 assert.equal(script('check-devices.mjs','--devices',ok,'--today','2026-12-24','--write-snapshots').status,0);
 const bad=copyDevices();editDevice(bad,j=>{j.gallery.specSheet.recordedOn='2025-06-23';});
 assert.equal(script('check-devices.mjs','--devices',bad,'--today','2026-12-24').status,1);
});
test('check-devices: invalid --today and unknown flags exit 2',()=>{
 assert.equal(script('check-devices.mjs','--today','tomorrow').status,2);
 assert.equal(script('check-devices.mjs','--today','2026-13-01').status,2);
 assert.equal(script('check-devices.mjs','--bogus').status,2);
});
test('check-devices: a symlinked device folder is refused',t=>{
 const d=copyDevices();const link=path.join(d,'linked');
 if(!trySymlink(t,path.join(d,'raspberry-pi-5'),link,'dir'))return;
 const r=script('check-devices.mjs','--devices',d,'--today',FIXTURE_TODAY);
 assert.equal(r.status,1);assert.match(r.stderr,/symbolic link/i);
});

// ---------- planted-bad: audit-devices must exit 1 ----------
const AUDIT_PLANTS={
 'snapshot verdict changed':d=>editSnapshot(d,'jetson-orin-nano',j=>{j.verdict='BLOCKED';}),
 'snapshot compatibility changed':d=>editSnapshot(d,'pixel-android',j=>{j.compatibilityStatus='STATICALLY_COMPATIBLE';}),
 'snapshot check result flipped':d=>editSnapshot(d,'esp32-s3-tinyml',j=>{j.checks.find(c=>c.name==='memory-estimate').result='pass';}),
 'snapshot file missing':d=>fs.rmSync(path.join(d,'windows-copilot-plus-npu','verdict-snapshot.json')),
 'device memory changed so the audit result changes':d=>editDevice(d,j=>{j.availableMemoryMB=32;j.gallery.numbers.availableMemoryMB.value=32;}),
};
for(const [name,plant] of Object.entries(AUDIT_PLANTS)){
 test(`audit-devices planted-bad: ${name} exits 1`,()=>{
  const d=copyDevices();plant(d);
  const r=script('audit-devices.mjs','--devices',d);
  assert.equal(r.status,1,`${name}: ${r.stdout}${r.stderr}`);
 });
}
test('audit-devices: unknown flags exit 2; a missing devices folder exits 1',()=>{
 assert.equal(script('audit-devices.mjs','--bogus').status,2);
 assert.equal(script('audit-devices.mjs','--devices',path.join(dir,'no-such')).status,1);
});

// ---------- library branches ----------
test('TODAY is a real calendar date and isDate rejects non-dates',()=>{
 assert.ok(isDate(TODAY));assert.equal(isDate('2026-2-01'),false);assert.equal(isDate(20261224),false);assert.equal(isDate('2026-12-24T00:00:00Z'),false);assert.equal(isDate('2026-13-01'),false);
});
test('monthsBefore clamps the day and crosses year boundaries',()=>{
 assert.equal(monthsBefore('2026-03-31',1),'2026-02-28');
 assert.equal(monthsBefore('2024-03-31',1),'2024-02-29');
 assert.equal(monthsBefore('2026-01-15',18),'2024-07-15');
});
test('deviceFolders on a missing root is empty; listGallery then fails',()=>{
 assert.deepEqual(deviceFolders(path.join(dir,'absent')),[]);
 assert.throws(()=>listGallery({root:path.join(dir,'absent'),today:FIXTURE_TODAY}),EsError);
});
test('readDevice rejects oversized, non-object and unreadable manifests',()=>{
 const d=copyDevices();
 fs.writeFileSync(manifest(d),'"'+'x'.repeat(70_000)+'"');
 assert.throws(()=>readDevice('raspberry-pi-5',d),EsError);
 fs.writeFileSync(manifest(d),'[]');
 assert.throws(()=>readDevice('raspberry-pi-5',d),/JSON object/);
 fs.rmSync(manifest(d));
 assert.throws(()=>readDevice('raspberry-pi-5',d),EsError);
});
test('checkDevices reports every problem it finds, not only the first',()=>{
 const d=copyDevices();
 editDevice(d,j=>{delete j.gallery.specSheet;j.architecture='';});
 fs.rmSync(path.join(d,'pixel-android','README.md'));
 const r=checkDevices({root:d,today:FIXTURE_TODAY});
 assert.equal(r.ok,false);assert.ok(r.problems.length>=3);
 assert.ok(r.problems.some(p=>/specSheet/.test(p)));assert.ok(r.problems.some(p=>/README/.test(p)));
});
test('auditDevices snapshot omits host timings and records only static, labelled fields',async()=>{
 const device=readDevice('raspberry-pi-5');
 const model=JSON.parse(fs.readFileSync('devices/reference/model.json','utf8'));
 const runtime=JSON.parse(fs.readFileSync('devices/reference/runtime.json','utf8'));
 const {summary,artifacts}=await runAudit({model:path.resolve('devices/reference/model.json'),device:path.resolve('devices/raspberry-pi-5/device.json'),runtime:path.resolve('devices/reference/runtime.json'),bench:{runs:2,iterations:2,inputs:3}});
 const snap=snapshotAudit(summary,artifacts['compatibility.json']);
 assert.equal(snap.kind,'device-verdict-snapshot');
 assert.equal(snap.deviceId,device.id);assert.equal(snap.modelId,model.id);assert.equal(snap.runtimeId,runtime.id);
 assert.equal(snap.deviceExecution,'NOT_RUN');assert.equal(snap.memoryLabel,'as declared by vendor');
 assert.ok(!JSON.stringify(snap).includes('p50'));assert.ok(!('recordedAt' in snap));
 const again=await auditDevices();
 assert.equal(again.ok,true);assert.equal(again.results.length,5);
});
test('CLI devices lists the gallery and rejects a bad --today or unknown id',()=>{
 const ok=spawnSync(process.execPath,['packages/cli/index.mjs','devices','--json','--today',FIXTURE_TODAY],{encoding:'utf8'});
 assert.equal(ok.status,0,ok.stderr);const body=JSON.parse(ok.stdout);assert.equal(body.count,5);assert.equal(body.devices[0].sourceTag,'declared');
 assert.equal(spawnSync(process.execPath,['packages/cli/index.mjs','devices','--today','2026-13-01'],{encoding:'utf8'}).status,2);
 assert.equal(spawnSync(process.execPath,['packages/cli/index.mjs','devices','--id','raspberry-pi-5','--today',FIXTURE_TODAY],{encoding:'utf8'}).status,0);
 const out=path.join(fresh(),'one.json');
 assert.equal(spawnSync(process.execPath,['packages/cli/index.mjs','devices','--out',out],{encoding:'utf8'}).status,0);
 assert.equal(JSON.parse(fs.readFileSync(out,'utf8')).kind,'device-gallery');
});
test('fleetMatrix and writeFleet refuse a broken gallery',()=>{
 const d=copyDevices();fs.rmSync(path.join(d,'raspberry-pi-5','README.md'));
 assert.throws(()=>fleetMatrix({root:d,today:FIXTURE_TODAY}),/gallery is not valid/);
 assert.throws(()=>writeFleet(path.join(fresh(),'x.json'),{root:d,today:FIXTURE_TODAY}),EsError);
});
test('checkDevices rejects a gallery root that is not a directory',()=>{
 const f=path.join(fresh(),'not-a-dir');fs.writeFileSync(f,'x');
 const r=checkDevices({root:f,today:FIXTURE_TODAY});assert.equal(r.ok,false);
});
test('assertGallery returns the clean result and throws ES-E2010 on a broken gallery',()=>{
 const ok=assertGallery({today:FIXTURE_TODAY});assert.equal(ok.ok,true);assert.equal(ok.names.length,5);
 const d=copyDevices();fs.rmSync(path.join(d,'raspberry-pi-5','README.md'));
 assert.throws(()=>assertGallery({root:d,today:FIXTURE_TODAY}),err=>err instanceof EsError&&err.code==='ES-E2010');
 assert.equal(checkDevices({today:'nope'}).ok,false);
});
