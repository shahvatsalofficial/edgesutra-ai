// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {compareBenchmarks} from '../../core/benchmark.mjs';
import {readJson} from '../../core/util.mjs';
import {EXIT_OK,OUT,req,result} from '../shared.mjs';

export default {
 name:'compare',
 summary:'Compare two toy benchmark reports, refusing unlike workloads',
 usage:'--baseline <file> --candidate <file> [--out file]',
 options:[req('baseline','file','Earlier benchmark JSON'),req('candidate','file','Later benchmark JSON'),OUT],
 examples:['edgesutra compare --baseline old.json --candidate new.json'],
 // No regression threshold exists yet, so compare never exits 1.
 exitCodes:EXIT_OK,
 run({options:o}){return result(o.out,compareBenchmarks(readJson(o.baseline),readJson(o.candidate)));},
};
