// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {profileHost} from '../../core/profile.mjs';
import {EXIT_OK,OUT,result} from '../shared.mjs';

export default {
 name:'profile',
 summary:'Describe this host (OS, CPU, RAM); GPU, NPU and storage are not probed',
 usage:'[--out file]',
 options:[OUT],
 examples:['edgesutra profile --out host.json'],
 exitCodes:EXIT_OK,
 run({options:o}){return result(o.out,profileHost());},
};
