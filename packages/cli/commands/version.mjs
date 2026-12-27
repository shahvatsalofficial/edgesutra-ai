// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {VERSION} from '../../core/version.mjs';
import {EXIT_OK} from '../shared.mjs';

export default {
 name:'version',
 aliases:['--version'],
 summary:'Print the version (also --version)',
 usage:'',
 options:[],
 examples:['edgesutra version'],
 exitCodes:EXIT_OK,
 run(){return {data:{version:VERSION},text:VERSION};},
};
