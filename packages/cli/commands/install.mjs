// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {installSkills,TARGETS} from '../../core/install.mjs';
import {EXIT_OK,req} from '../shared.mjs';

export default {
 name:'install',
 summary:'Copy the portable skills into a project; never overwrites',
 usage:'--ide <name> --project <directory>',
 options:[req('ide',Object.keys(TARGETS).join('|'),'Which IDE layout to use'),req('project','directory','Existing project directory')],
 examples:['edgesutra install --ide claude --project .'],
 exitCodes:EXIT_OK,
 run({options:o}){return {data:installSkills(o.ide,o.project)};},
};
