// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {installSkills,updateSkills,listSkills,TARGETS} from '../../core/install.mjs';
import {EsError} from '../../core/errors.mjs';
import {EXIT_OK,opt} from '../shared.mjs';

const flag=(name,description)=>({name,type:'boolean',description});

export default {
 name:'install',
 summary:'Install, update or list the portable skills in a project; never overwrites other files',
 usage:'--ide <name> --project <directory> [--update [--force]] [--dry-run] | --list [--project <directory>]',
 options:[
  opt('ide',Object.keys(TARGETS).join('|'),'Which IDE layout to use (required unless --list)'),
  opt('project','directory','Existing project directory (required unless --list)'),
  flag('list','Show the shipped skills and, with --project, the state of each recorded install'),
  flag('update','Upgrade files this tool installed; refuses if any was edited'),
  flag('force','With --update, replace edited files that this tool installed'),
  flag('dry-run','Report what would change and write nothing'),
 ],
 examples:['edgesutra install --ide claude --project .','edgesutra install --ide cursor --project . --update --dry-run','edgesutra install --list --project .'],
 exitCodes:EXIT_OK,
 run({options:o}){
  if(o.list&&(o.update||o.force))throw new EsError('ES-E1007','--list cannot be combined with --update or --force');
  if(o.list)return {data:listSkills({project:o.project,ide:o.ide})};
  for(const name of ['ide','project'])if(o[name]===undefined)throw new EsError('ES-E1005',`Missing --${name}`);
  if(o.force&&!o.update)throw new EsError('ES-E1007','--force needs --update; a first install never overwrites');
  const settings={dryRun:Boolean(o['dry-run']),force:Boolean(o.force)};
  return {data:(o.update?updateSkills:installSkills)(o.ide,o.project,settings)};
 },
};
