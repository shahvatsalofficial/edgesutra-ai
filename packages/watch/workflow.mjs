// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Static checks on the Edge AI Watch workflow: least privilege, no push to main, PR only.

export function checkWatchWorkflow(yaml){
 const problems=[];
 const text=String(yaml??'');
 if(!/^name:\s*Edge AI Watch\s*$/m.test(text))problems.push('workflow name missing');
 if(!/schedule:/.test(text)||!/workflow_dispatch:/.test(text))problems.push('workflow must be scheduled and manually dispatchable');
 if(/pull_request:/.test(text)||/^\s*push:/m.test(text))problems.push('watch workflow must not run on pull_request or push');
 if(/git push[^\n]*\bmain\b/.test(text)||/push.*refs\/heads\/main/.test(text))problems.push('workflow must never push to main');
 if(/macos-latest/.test(text))problems.push('macos-latest is not allowed');
 const jobs=text.split(/^  [a-z0-9-]+:/m);
 const writeJobs=[];
 const blocks=text.split(/\n  (?=[a-zA-Z])/);
 // permissions: contents write / pull-requests write must appear only in the open-pr job
 const pr=text.split(/\n  open-pr:/)[1]??'';
 const before=text.split(/\n  open-pr:/)[0]??text;
 if(/contents:\s*write/.test(before)||/pull-requests:\s*write/.test(before))problems.push('write permissions appear outside the PR job');
 if(!/contents:\s*write/.test(pr)||!/pull-requests:\s*write/.test(pr))problems.push('PR job must request contents write and pull-requests write');
 if(/permissions:\s*\n\s+contents:\s*write/.test(text.split('jobs:')[0]??''))problems.push('top-level permissions must not grant write');
 if(!/permissions:\s*\n\s+contents:\s*read/.test(text.split('jobs:')[0]??''))problems.push('top-level permissions must be contents: read');
 if(/uses:\s*[^@\s]+@(v?\d|main|master)\b/.test(text))problems.push('actions must be pinned by commit SHA');
 if(/peter-evans\/create-pull-request|repo-sync\/pull-request/.test(text))problems.push('do not use a third-party action to open PRs');
 if(!/\bgh pr create\b/.test(text)&&!/watch-open-pr\.mjs/.test(text))problems.push('PR must be opened with gh');
 if(!/contents:\s*read/.test(before))problems.push('collect job must keep contents: read');
 return problems;
}

export function shouldOpenPr({changed,existing}){
 return Boolean(changed)&&!existing;
}
