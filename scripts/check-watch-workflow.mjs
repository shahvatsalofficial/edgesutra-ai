#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {checkWatchWorkflow} from '../packages/watch/workflow.mjs';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const file=arg('--file',path.join(import.meta.dirname,'../.github/workflows/edge-watch.yml'));
 const problems=checkWatchWorkflow(fs.readFileSync(file,'utf8'));
 if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
 else console.log('watch workflow check passed');
}
