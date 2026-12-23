// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const pins=dir=>spawnSync(process.execPath,['scripts/check-action-pins.mjs',dir],{encoding:'utf8'});
const planted=body=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'edge-pins-'));fs.mkdirSync(path.join(d,'.github/workflows'),{recursive:true});fs.writeFileSync(path.join(d,'.github/workflows/x.yml'),body);return d;};
const SHA='a'.repeat(40);

test('every action in this repository is pinned to a commit SHA',()=>{const r=pins('.');assert.equal(r.status,0,r.stderr);});
test('pin check accepts SHA, digest and local references',()=>{const r=pins(planted(`steps:\n  - uses: actions/checkout@${SHA} # v1\n  - {uses: "a/b/c@${SHA}"}\n  - uses: ./local\n  - uses: docker://x@sha256:${'b'.repeat(64)}\n  # uses: a/b@v1\n`));assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/^4 action/);});
test('pin check rejects planted tag, branch, short SHA and image tag',()=>{for(const ref of ['actions/checkout@v4','a/b@main','a/b@abc1234','a/b','docker://alpine:3']){for(const line of [`  - uses: ${ref}`,`  - {name: x, uses: '${ref}'}`,`    uses: ${ref} # pinned, honest`]){const r=pins(planted(`steps:\n${line}\n`));assert.equal(r.status,1,line);assert.match(r.stderr,/not pinned/);}}});
test('pin check fails when it finds nothing to check',()=>assert.equal(pins(planted('name: empty\n')).status,1));

test('ruleset file names only checks that a workflow defines',()=>{const rules=JSON.parse(fs.readFileSync('.github/rulesets/main.json','utf8')).rules;const workflows=fs.readdirSync('.github/workflows').map(f=>fs.readFileSync(path.join('.github/workflows',f),'utf8')).join('\n');const checks=rules.find(r=>r.type==='required_status_checks').parameters.required_status_checks;assert.ok(checks.length>=14);for(const {context} of checks){assert.ok(!/macos/i.test(context),context);const id=context.match(/^(test|analyze) \(/)?.[1];assert.ok(id?new RegExp(`^  ${id}:$`,'m').test(workflows):workflows.includes(`name: ${context}`),context);}});

test('security.txt has a contact and an expiry date that has not passed',()=>{const t=fs.readFileSync('documents/security.txt','utf8');assert.match(t,/^Contact: https:\/\//m);const expires=Date.parse(t.match(/^Expires: (.+)$/m)?.[1]??'');assert.ok(expires>Date.now(),'renew documents/security.txt');});

const assets=(args,env={})=>spawnSync(process.execPath,['scripts/release-assets.mjs',...args],{encoding:'utf8',env:{...process.env,GITHUB_REF_TYPE:'',GITHUB_REF_NAME:'',...env}});
test('release assets refuse a tag that does not match the package version',()=>{const r=assets(['dist-test'],{GITHUB_REF_TYPE:'tag',GITHUB_REF_NAME:'v0.0.0'});assert.notEqual(r.status,0);assert.match(r.stderr,/does not match/);assert.ok(!fs.existsSync('dist-test'));});
test('release assets refuse an output path outside the repository',()=>assert.match(assets(['../x']).stderr,/plain directory name/));
test('release assets contain a tarball, a CycloneDX SBOM and matching checksums',async t=>{const name=`dist-test-${process.pid}`;t.after(()=>fs.rmSync(name,{recursive:true,force:true}));const r=assets([name]);assert.equal(r.status,0,r.stderr);const {sha256}=await import('../packages/core/util.mjs');const lines=fs.readFileSync(path.join(name,'SHA256SUMS'),'utf8').trim().split('\n');assert.equal(lines.length,2);for(const line of lines){const [hash,file]=line.split('  ');assert.equal(sha256(fs.readFileSync(path.join(name,file))),hash);}const sbom=JSON.parse(fs.readFileSync(path.join(name,'edgesutra-ai.cdx.json'),'utf8'));assert.equal(sbom.bomFormat,'CycloneDX');assert.equal(sbom.metadata.component.name,'edgesutra-ai');assert.deepEqual(sbom.components,[]);});
