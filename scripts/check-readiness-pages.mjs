#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Recompute audit-bundle hashes and enforce the readiness-page rules.
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {checkReadiness} from '../packages/watch/readiness.mjs';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=path.resolve(arg('--root',path.join(import.meta.dirname,'..')));
 const pagesDir=arg('--pages',path.join(root,'documents/html/readiness'));
 const problems=checkReadiness(root,{pagesDir});
 if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
 else console.log('readiness check passed');
}
