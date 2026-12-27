#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Zero runtime dependencies. The only allowed packages are exact-pinned devDependencies
// that also appear in package-lock.json.
import fs from 'node:fs';
import path from 'node:path';
import {parseGateArgs} from './lib/args.mjs';

const ALLOWED=new Set(['typescript','@types/node','esbuild','postject']);
const {root}=parseGateArgs(process.argv.slice(2),[]);
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const problems=[];

for(const field of ['dependencies','optionalDependencies','peerDependencies']){
 for(const name of Object.keys(pkg[field]??{}))problems.push(`${field} must stay empty: ${name}`);
}
const dev=pkg.devDependencies??{};
for(const [name,version] of Object.entries(dev)){
 if(!ALLOWED.has(name))problems.push(`unexpected devDependency: ${name}`);
 else if(!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(String(version)))problems.push(`${name} must be an exact version, not ${version}`);
}

const lockPath=path.join(root,'package-lock.json');
if(!fs.existsSync(lockPath))problems.push('package-lock.json is missing');
else{
 const lock=JSON.parse(fs.readFileSync(lockPath,'utf8'));
 const locked=lock.packages?.['']?.devDependencies??{};
 for(const [name,version] of Object.entries(dev)){
  if(locked[name]!==version)problems.push(`${name} is not locked at ${version}`);
  const entry=lock.packages?.[`node_modules/${name}`];
  if(!entry||entry.version!==version)problems.push(`${name} lock entry does not match ${version}`);
 }
}

if(problems.length){console.error(problems.join('\n'));process.exit(1);}
console.log('Zero runtime dependencies; devDependencies are exact and locked');
