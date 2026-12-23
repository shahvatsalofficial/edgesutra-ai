// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// "Did you mean": optimal string alignment distance, so a swapped pair (audti) counts as one edit.
function distance(a,b){
 const d=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
 for(let j=0;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
 }
 return d[a.length][b.length];
}

export function suggest(input,candidates){
 const word=String(input).toLowerCase();
 if(word.length>64)return undefined;
 let best,score=3;
 for(const c of candidates){
  const n=distance(word,c.toLowerCase());
  if(n<score&&n<Math.max(word.length,2)){best=c;score=n;}
 }
 return best;
}
