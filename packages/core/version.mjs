// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// @ts-nocheck
import {bundledJson,diskRoot} from './bundled.mjs';
const pkg=bundledJson('package.json');
export const VERSION=pkg.version;
export const TOOL='EdgeSutra AI';
export const ROOT=diskRoot();
