// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Try page behaviour. Reads a local file with FileReader; no network request is ever made.
import {readReport,MAX_BYTES} from './try-core.mjs';
import {cardSvg,shareText} from '../packages/reporting/share.mjs';
import sample from './try-sample.mjs';

const $=id=>document.getElementById(id);
let current=null,svg='';

function show(summary){
 current=summary;svg=cardSvg(summary,{theme:document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light'});
 $('card').innerHTML=svg;
 const rows=[['Model',summary.model],['Target device',summary.device],['Evidence tier',summary.tier],['Verdict',summary.verdict],['Tool version',summary.version]];
 $('facts').replaceChildren(...rows.flatMap(([k,v])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;return [dt,dd];}));
 $('verdict').textContent=(summary.synthetic?'Bundled synthetic sample. ':'')+'The file never left this tab.';
 $('share-text').value=shareText(summary);
 $('share-status').textContent='';$('error').hidden=true;$('result').hidden=false;
}
function fail(message){$('error').textContent=message;$('error').hidden=false;$('result').hidden=true;current=null;}

async function load(file){
 if(!file)return;
 if(file.size>MAX_BYTES)return fail('The file is larger than 2 MB.');
 const text=await file.text();
 try{show(await readReport(text));}catch(e){fail(e.message);}
}

$('file').addEventListener('change',e=>load(e.target.files[0]));
$('sample').addEventListener('click',async()=>{
 try{show(await readReport(JSON.stringify(sample)));}catch(e){fail(e.message);}
});
const drop=$('drop');
for(const type of ['dragenter','dragover'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.add('over');});
for(const type of ['dragleave','drop'])drop.addEventListener(type,e=>{e.preventDefault();drop.classList.remove('over');});
drop.addEventListener('drop',e=>load(e.dataTransfer.files[0]));
$('download').addEventListener('click',()=>{
 if(!current)return;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));a.download='edgesutra-card.svg';a.click();URL.revokeObjectURL(a.href);
});
$('share').addEventListener('click',async()=>{
 if(!current)return;
 const text=shareText(current);
 try{
  if(navigator.share){await navigator.share({text});$('share-status').textContent='Shared.';}
  else{await navigator.clipboard.writeText(text);$('share-status').textContent='Copied to the clipboard.';}
 }catch{$('share-status').textContent='Sharing was cancelled. You can copy the text below.';}
});
$('theme-btn')?.addEventListener('click',()=>{if(current)show(current);});
