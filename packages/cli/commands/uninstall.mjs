// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {uninstallSkills,TARGETS} from '../../core/install.mjs';
import {EXIT_OK,req} from '../shared.mjs';

export default {
 name:'uninstall',
 summary:'Remove only the skill files this tool installed; edited files are kept',
 usage:'--ide <name> --project <directory> [--force] [--dry-run]',
 options:[
  req('ide',Object.keys(TARGETS).join('|'),'Which IDE layout to remove'),
  req('project','directory','Existing project directory'),
  {name:'force',type:'boolean',description:'Also remove installed files that were edited'},
  {name:'dry-run',type:'boolean',description:'Report what would be removed and delete nothing'},
 ],
 examples:['edgesutra uninstall --ide claude --project . --dry-run','edgesutra uninstall --ide claude --project .'],
 exitCodes:EXIT_OK,
 run({options:o}){return {data:uninstallSkills(o.ide,o.project,{dryRun:Boolean(o['dry-run']),force:Boolean(o.force)})};},
};
