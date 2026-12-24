import fs from 'node:fs';
// Small strict XML well-formedness check: balanced tags, quoted attributes, known entities, one root.
export function wellFormed(xml){
 const stack=[];let roots=0,last=0;
 const textOk=t=>!/</.test(t)&&!/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(t);
 for(const m of xml.matchAll(/<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+="[^"<]*")*)\s*(\/?)>/g)){
  const between=xml.slice(last,m.index);last=m.index+m[0].length;
  if(!textOk(between)||!textOk(m[3].replace(/="([^"]*)"/g,'$1'))||(!stack.length&&between.trim()))return false;
  if(m[1]){if(stack.pop()!==m[2])return false;continue;}
  if(!stack.length)roots++;
  if(!m[4])stack.push(m[2]);
 }
 return !stack.length&&roots===1&&!xml.slice(last).trim();
}
// Windows without Developer Mode / admin cannot create symlinks (EPERM). Skip, never fake a pass.
export function trySymlink(t,target,link,type){
 try{fs.symlinkSync(target,link,type);return true;}
 catch(e){if(['EPERM','EACCES','ENOSYS'].includes(e.code)){t.skip(`symlink creation not permitted here (${e.code})`);return false;}throw e;}
}
