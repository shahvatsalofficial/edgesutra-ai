#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Open or update a pull request for watch data. Never pushes to main. Tests pass --mock.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {WATCH_BRANCH,WATCH_PR_TITLE} from '../packages/watch/limits.mjs';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};
const has=name=>process.argv.includes(name);

export function planPr({changed,existingPr,mockLog}){
 if(!changed)return {action:'none',reason:'no changes'};
 if(existingPr)return {action:'update',reason:'pull request already open'};
 return {action:'create',reason:'watch data changed'};
}

// Repo policy may forbid Actions from opening PRs; the branch is already pushed, so a maintainer can open it.
export const prBlocked=message=>/not permitted to create or approve pull requests/.test(message);

const BLOCKED_TITLE='Edge AI Watch: open the update pull request';

// One open issue at a time, so a weekly run does not pile up copies.
export function openBlockedIssue(gh,link){
 const open=JSON.parse(gh(['issue','list','--state','open','--search',`"${BLOCKED_TITLE}" in:title`,'--json','title'])||'[]');
 if(open.some(i=>i.title===BLOCKED_TITLE))return 'exists';
 gh(['issue','create','--title',BLOCKED_TITLE,'--body',`New watch data is pushed, but Actions may not open pull requests here. Open it by hand: ${link}`]);
 return 'created';
}

function run(cmd,args,opts={}){
 const r=spawnSync(cmd,args,{encoding:'utf8',...opts});
 if(r.status!==0)throw new Error(`${cmd} ${args.join(' ')} failed: ${r.stderr||r.stdout}`);
 return r.stdout;
}

const BOT_EMAIL='41898282+github-actions[bot]@users.noreply.github.com';

// A fresh checkout does not know the watch branch, so a bare --force-with-lease is rejected. Read its tip
// and lease on that. A tip written by a person is left alone.
export function pushWatch(root,branch){
 const ref=`refs/heads/${branch}`;
 const tip=run('git',['ls-remote','origin',ref],{cwd:root}).split(/\s/)[0];
 if(tip){
  run('git',['fetch','--depth=1','origin',ref],{cwd:root});
  const author=run('git',['log','-1','--format=%ae',tip],{cwd:root}).trim();
  if(author!==BOT_EMAIL)throw new Error(`${branch} has a commit from ${author}; not overwriting it`);
 }
 run('git',['push',`--force-with-lease=${ref}:${tip}`,'origin',`HEAD:${ref}`],{cwd:root});
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=path.resolve(arg('--root',path.join(import.meta.dirname,'..')));
 const changed=has('--changed')||fs.existsSync(path.join(root,'.watch-changed'));
 const mock=arg('--mock');
 try{
  if(mock){
   let log={calls:[]};
   try{log=JSON.parse(fs.readFileSync(mock,'utf8'));}
   catch(e){if(e.code!=='ENOENT')throw e;}
   if(!Array.isArray(log.calls))log.calls=[];
   const plan=planPr({changed,existingPr:Boolean(log.existingPr)});
   log.calls.push(plan);
   fs.writeFileSync(mock,JSON.stringify(log,null,2)+'\n');
   console.log(JSON.stringify(plan));
   process.exit(0);
  }
  const plan=planPr({changed,existingPr:false});
  if(plan.action==='none'){console.log(JSON.stringify(plan));process.exit(0);}
  run('git',['checkout','-B',WATCH_BRANCH],{cwd:root});
  run('git',['add','data/watch.json','data/capability-packs.json'],{cwd:root});
  const st=spawnSync('git',['diff','--cached','--quiet'],{cwd:root});
  if(st.status===0){console.log(JSON.stringify({action:'none',reason:'no staged changes'}));process.exit(0);}
  run('git',['-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','commit','-s','-m',WATCH_PR_TITLE],{cwd:root});
  pushWatch(root,WATCH_BRANCH);
  const listed=spawnSync('gh',['pr','list','--head',WATCH_BRANCH,'--json','number','--jq','.[0].number'],{cwd:root,encoding:'utf8'});
  if(listed.stdout.trim()){
   console.log(JSON.stringify({action:'update',number:listed.stdout.trim()}));
  }else{
   try{run('gh',['pr','create','--base','main','--head',WATCH_BRANCH,'--title',WATCH_PR_TITLE,'--body','Automated Edge AI Watch update. Review the recorded feed data. This workflow never pushes to main.','--reviewer','vatsalshah-ai'],{cwd:root});
    console.log(JSON.stringify({action:'create'}));
   }catch(e){
    if(!prBlocked(e.message))throw e;
    const link=`https://github.com/${process.env.GITHUB_REPOSITORY}/compare/main...${WATCH_BRANCH}?expand=1`;
    console.log(`::warning::Actions may not open pull requests here. Open it by hand: ${link}`);
    console.log(JSON.stringify({action:'issue',result:openBlockedIssue(a=>run('gh',a,{cwd:root}),link)}));
   }
  }
 }catch(e){console.error(e.message);process.exitCode=1;}
}
