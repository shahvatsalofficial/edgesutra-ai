#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {maybeInstallNetGuard} from '../core/netguard.mjs';
import {run} from './run.mjs';
maybeInstallNetGuard();
process.exitCode=await run(process.argv.slice(2));
