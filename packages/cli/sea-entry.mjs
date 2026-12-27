// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// SEA entry: no top-level await, so the file can be bundled to CommonJS.
import {maybeInstallNetGuard} from '../core/netguard.mjs';
import {run} from './run.mjs';
maybeInstallNetGuard();
run(process.argv.slice(2)).then(code=>{process.exitCode=code;},err=>{console.error(err);process.exitCode=2;});
