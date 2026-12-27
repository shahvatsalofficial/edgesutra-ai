// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Build a Node SEA binary. esbuild and postject are build-only and must already be installed.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);
const die=(msg,code=1)=>{console.error(msg);process.exit(code);};

const args=process.argv.slice(2);
const outAt=args.indexOf('--out');
const outArg=outAt>=0?args[outAt+1]:(process.platform==='win32'?'dist/edgesutra-win-x64.exe':'dist/edgesutra-linux-x64');
if(typeof outArg!=='string'||outArg.length<1||outArg.length>4096)die('Usage: node scripts/build-sea.mjs [--out <binary>]');
const outfile=path.resolve(ROOT,outArg);
const dist=path.join(ROOT,'dist');
fs.mkdirSync(dist,{recursive:true});
fs.mkdirSync(path.dirname(outfile),{recursive:true});

function walk(rel,acc){
 const abs=path.join(ROOT,rel);
 if(!fs.existsSync(abs))return;
 const st=fs.statSync(abs);
 if(st.isFile()){acc[rel.replaceAll('\\','/')]=rel.replaceAll('\\','/');return;}
 if(!st.isDirectory())return;
 for(const name of fs.readdirSync(abs).sort())walk(path.join(rel,name),acc);
}

const assets={};
for(const rel of ['package.json','README.md','LICENSE','NOTICE','CHANGELOG.md','llms.txt','SECURITY.md','fixtures','schemas','rules','skills','docs','policies','workflows','templates','packages/core/legacy-skills.json','assets/brand/svg/logo-horizontal-light.svg','assets/brand/svg/favicon.svg'])
 walk(rel,assets);
const keys=Object.keys(assets).sort();
if(keys.length<20)die('Too few SEA assets collected');
const indexPath=path.join(dist,'sea-index.json');
fs.writeFileSync(indexPath,JSON.stringify(keys)+'\n');
assets['sea-index.json']='dist/sea-index.json';

let esbuild;
try{esbuild=require('esbuild');}
catch{die('esbuild is required to build the SEA binary. Run npm ci.');}
const bundle=path.join(dist,'sea-main.cjs');
await esbuild.build({
 entryPoints:[path.join(ROOT,'packages/cli/sea-entry.mjs')],
 bundle:true,
 platform:'node',
 format:'cjs',
 target:['node22'],
 outfile:bundle,
 logLevel:'error',
 legalComments:'none',
 banner:{js:'/* EdgeSutra AI SEA bundle. SPDX-License-Identifier: Apache-2.0. Copyright 2026 Vatsal Shah. */\nvar __edgesutraModuleUrl=require("url").pathToFileURL(__filename).href;'},
 define:{'import.meta.url':'__edgesutraModuleUrl'},
});

const configPath=path.join(dist,'sea-config.json');
const blob=path.join(dist,'sea-prep.blob');
fs.writeFileSync(configPath,JSON.stringify({
 main:'dist/sea-main.cjs',
 output:'dist/sea-prep.blob',
 disableExperimentalSEAWarning:true,
 useSnapshot:false,
 useCodeCache:false,
 execArgvExtension:'none',
 assets,
},null,2)+'\n');

const sea=spawnSync(process.execPath,['--experimental-sea-config',configPath],{cwd:ROOT,encoding:'utf8'});
if(sea.status!==0)die(sea.stderr||sea.stdout||'SEA blob generation failed');
if(sea.stderr)process.stderr.write(sea.stderr);

fs.copyFileSync(process.execPath,outfile);
if(process.platform==='win32')stripAuthenticode(outfile);
if(process.platform!=='win32')fs.chmodSync(outfile,0o755);

let postjectCli;
try{postjectCli=require.resolve('postject/dist/cli.js');}
catch{
 try{postjectCli=path.join(ROOT,'node_modules/postject/dist/cli.js');if(!fs.existsSync(postjectCli))throw new Error('missing');}
 catch{die('postject is required to build the SEA binary. Run npm ci.');}
}

const injected=spawnSync(process.execPath,[postjectCli,outfile,'NODE_SEA_BLOB',blob,'--sentinel-fuse','NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2'],{cwd:ROOT,encoding:'utf8'});
if(injected.status!==0)die((injected.stderr||injected.stdout||'postject failed')+(injected.error?String(injected.error):''));
const injectOut=`${injected.stdout||''}${injected.stderr||''}`;
if(/signature seems corrupted/i.test(injectOut))die('postject reported a corrupted signature after Authenticode strip');
if(injected.stdout)process.stdout.write(injected.stdout);
if(injected.stderr)process.stderr.write(injected.stderr);
console.log(`built ${outfile}`);

// Official Node SEA guidance: remove the Authenticode signature before injection.
// Windows SDK signtool is often absent, so clear the PE certificate table in-process.
function stripAuthenticode(file){
 const buf=fs.readFileSync(file);
 if(buf.length<0x40||buf.readUInt16LE(0)!==0x5a4d)die('Copied Node binary is not a PE file');
 const pe=buf.readUInt32LE(0x3c);
 if(pe+24>=buf.length||buf.readUInt32LE(pe)!==0x00004550)die('Copied Node binary has no PE header');
 const magic=buf.readUInt16LE(pe+24);
 const dd=magic===0x20b?pe+24+112:magic===0x10b?pe+24+96:0;
 if(!dd||dd+40>buf.length)die('Unsupported PE optional header');
 const certOff=buf.readUInt32LE(dd+32);
 const certSize=buf.readUInt32LE(dd+36);
 buf.writeUInt32LE(0,dd+32);
 buf.writeUInt32LE(0,dd+36);
 let out=buf;
 if(certOff>0&&certSize>0&&certOff+certSize===buf.length)out=buf.subarray(0,certOff);
 fs.writeFileSync(file,out);
}
