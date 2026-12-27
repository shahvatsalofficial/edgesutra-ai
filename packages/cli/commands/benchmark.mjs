// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {benchmarkToy} from '../../core/benchmark.mjs';
import {BENCH,EXIT_OK,OUT,num,result} from '../shared.mjs';

export default {
 name:'benchmark',
 summary:'Time a toy FP32 and simulated INT8 model on THIS host CPU only',
 usage:'[--runs 7] [--iterations 80] [--inputs 16] [--out file]',
 options:[...BENCH,OUT],
 examples:['edgesutra benchmark --runs 7 --iterations 80 --out bench.json'],
 exitCodes:EXIT_OK,
 run({options:o}){return result(o.out,benchmarkToy({runs:num(o.runs,7),iterations:num(o.iterations,80),inputs:num(o.inputs,16)}));},
};
