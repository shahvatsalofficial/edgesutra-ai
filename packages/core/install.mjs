import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assert} from './util.mjs';
import {assertAssetKey,bundledText,listBundled} from './bundled.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url));
export const SKILLS=path.resolve(HERE,'../../skills');
export const TARGETS={claude:'.claude/skills',cursor:'.cursor/skills',codex:'.agents/skills',gemini:'.gemini/skills',copilot:'.github/skills',opencode:'.opencode/skills',antigravity:'.agent/skills'};
function skillNames(){
 return listBundled('skills').filter(n=>Boolean(bundledText(`skills/${n}/SKILL.md`,{optional:true})));
}
function skillBody(name){
 assertAssetKey(`skills/${name}/SKILL.md`);
 return bundledText(`skills/${name}/SKILL.md`);
}
export function installSkills(ide,project){
 assert(Object.hasOwn(TARGETS,ide),`Unsupported IDE: ${ide}`,'ES-E3003');
 const root=fs.realpathSync(project);assert(fs.statSync(root).isDirectory(),'Project must be an existing directory','ES-E3004');
 const paths=skillNames();
 assert(paths.length>=10,'Source skills missing','ES-E9999');
 const sub=TARGETS[ide].split('/');let current=root;
 for(const part of sub){const next=path.join(current,part);if(fs.existsSync(next)){assert(!fs.lstatSync(next).isSymbolicLink(),'Refuse symlinked destination','ES-E3004');assert(fs.statSync(next).isDirectory(),'Destination must be a directory','ES-E3004');}current=next;}
 for(const name of paths){const dest=path.join(current,name);assert(!fs.existsSync(dest),`Existing skill would be overwritten: ${name}`,'ES-E3004');}
 fs.mkdirSync(current,{recursive:true});
 for(const name of paths){fs.mkdirSync(path.join(current,name));fs.writeFileSync(path.join(current,name,'SKILL.md'),skillBody(name));}
 return {ide,count:paths.length,path:current,projectScoped:true,nativeActivation:'NOT_TESTED'};
}
