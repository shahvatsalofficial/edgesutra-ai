// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {inspectOnnx} from '../../core/onnx.mjs';
import {EXIT_OK,OUT,req,result} from '../shared.mjs';

export default {
 name:'inspect',
 summary:'Read operators, opsets and SHA-256 from an ONNX file without executing it',
 usage:'--input <model.onnx> [--out file]',
 options:[req('input','file','ONNX file, at most 32 MiB'),OUT],
 examples:['edgesutra inspect --input model.onnx --out inspection.json'],
 exitCodes:EXIT_OK,
 async run({options:o}){return result(o.out,await inspectOnnx(o.input));},
};
