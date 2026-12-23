// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Brand helpers for the docs site build: inline logo, contrast, deterministic zip, social card. Zero dependencies.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const KIT=path.resolve(import.meta.dirname,'../../assets/brand');
/** Kit cards whose artwork prints "MIT". This project is Apache-2.0, so they are never published as they are. */
export const WRONG_LICENCE=/(^|\/)(social-card|github-social-preview)[^/]*$/;

export const walk=(dir,base=dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()?walk(p,base):[path.relative(base,p).split(path.sep).join('/')];}).sort();

let uid=0;
/** The official light lockup as inline SVG with page-unique ids. CSS swaps the two wordmark fills in dark theme. */
export function inlineLogo(){
 const n=`es${++uid}`;
 return fs.readFileSync(path.join(KIT,'svg/logo-horizontal-light.svg'),'utf8').trim()
  .replace(/^<svg ([^>]*?)width="\d+" height="\d+" /,'<svg class="es-logo" role="img" aria-label="EdgeSutra AI" $1')
  .replace(/<title>[^<]*<\/title>/,'').replace(/id="/g,`id="${n}`).replace(/url\(#/g,`url(#${n}`);
}

const lum=h=>{const [r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);return 0.2126*r+0.7152*g+0.0722*b;};
/** WCAG 2.x contrast ratio of two #rrggbb colours. */
export function contrast(a,b){const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+0.05)/(y+0.05);}

const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export const crc32=buf=>{let c=0xffffffff;for(const v of buf)c=CRC[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0;};

/** Deterministic zip: stored (no compression), sorted names, fixed 1980-01-01 timestamp. entries: [[name,Buffer]] */
export function zip(entries){
 const local=[],central=[];let offset=0;
 for(const [name,data] of [...entries].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  const n=Buffer.from(name),h=Buffer.alloc(30),c=Buffer.alloc(46),crc=crc32(data);
  h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt16LE(0x21,12);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);h.copy(c,6,4,30);c.writeUInt32LE(offset,42);
  local.push(h,n,data);central.push(c,n);offset+=30+n.length+data.length;
 }
 const dir=Buffer.concat(central),end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,dir,end]);
}

const paeth=(a,b,c)=>{const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);return x<=y&&x<=z?a:y<=z?b:c;};
const chunk=(type,data)=>{const body=Buffer.concat([Buffer.from(type),data]),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([len,body,crc]);};
/** Paint a solid rectangle on an 8-bit, non-interlaced RGB or RGBA PNG. Used to erase text, never to draw artwork. */
export function eraseRect(png,{x,y,w,h},hex){
 let ihdr;const idat=[];
 for(let o=8;o<png.length;){const len=png.readUInt32BE(o),type=png.toString('latin1',o+4,o+8),data=png.subarray(o+8,o+8+len);if(type==='IHDR')ihdr=data;else if(type==='IDAT')idat.push(data);o+=12+len;}
 const W=ihdr.readUInt32BE(0),H=ihdr.readUInt32BE(4),bpp={2:3,6:4}[ihdr[9]];
 if(ihdr[8]!==8||!bpp||ihdr[12])throw new Error('unsupported PNG layout');
 if(x<0||y<0||x+w>W||y+h>H)throw new Error('rectangle outside image');
 const raw=zlib.inflateSync(Buffer.concat(idat)),row=W*bpp,px=Buffer.alloc(row*H);
 for(let j=0;j<H;j++){const f=raw[j*(row+1)];for(let i=0;i<row;i++){
  const a=i>=bpp?px[j*row+i-bpp]:0,b=j?px[(j-1)*row+i]:0,c=j&&i>=bpp?px[(j-1)*row+i-bpp]:0;
  px[j*row+i]=(raw[j*(row+1)+1+i]+[0,a,b,(a+b)>>1,paeth(a,b,c)][f])&255;}}
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)Buffer.from(bpp===4?[...rgb,255]:rgb).copy(px,j*row+i*bpp);
 const out=Buffer.alloc((row+1)*H);for(let j=0;j<H;j++)px.copy(out,j*(row+1)+1,j*row,(j+1)*row);
 return Buffer.concat([png.subarray(0,8),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(out,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}

/** The 1200x630 kit card with its wrong "| MIT" footer segment erased. No artwork is redrawn. */
export const socialCard=()=>eraseRect(fs.readFileSync(path.join(KIT,'png/social-card-1200x630.png')),{x:642,y:512,w:90,h:40},'#170B09');

/** Copy icons, manifest and social card to the site root. */
export function writeIcons(out){
 const cp=(from,to)=>fs.copyFileSync(path.join(KIT,from),path.join(out,to));
 cp('svg/favicon.svg','favicon.svg');cp('favicon.ico','favicon.ico');cp('png/apple-touch-icon-180.png','apple-touch-icon.png');
 cp('png/icon-192.png','icon-192.png');cp('png/icon-512-maskable.png','icon-512-maskable.png');cp('png/logo-mark-512.png','icon-512.png');
 fs.writeFileSync(path.join(out,'social-card.png'),socialCard());
 const icon=(src,size,purpose)=>({src,sizes:`${size}x${size}`,type:'image/png',purpose});
 fs.writeFileSync(path.join(out,'site.webmanifest'),JSON.stringify({name:'EdgeSutra AI',short_name:'EdgeSutra',start_url:'./',display:'standalone',background_color:'#FFF9F7',theme_color:'#FFF9F7',icons:[icon('icon-192.png',192,'any'),icon('icon-512.png',512,'any'),icon('icon-512-maskable.png',512,'maskable')]},null,2)+'\n');
}

const NAMES={edgeEmber:'Edge Ember',threadCoral:'Thread Coral',chipPeach:'Chip Peach',glow:'Glow',ink:'Ink',paper:'Paper',deep:'Deep',fog:'Fog'};
const PAIRS=[['ink','paper'],['edgeEmber','paper'],['white','edgeEmber'],['fog','deep'],['glow','deep'],['chipPeach','deep'],['white','threadCoral'],['edgeEmber','deep']];
const SINGLES=['svg/logo-horizontal-light.svg','svg/logo-horizontal-dark.svg','svg/logo-horizontal-white.svg','svg/logo-stacked-light.svg','svg/logo-stacked-dark.svg','svg/logo-mark.svg','svg/logo-mark-on-dark.svg','svg/logo-mark-white.svg','svg/logo-mark-black.svg','svg/logo-glyph-ember.svg','svg/favicon.svg','png/logo-horizontal-light-1200.png','png/logo-horizontal-dark-1200.png','png/logo-mark-1024.png','brand-tokens.css','brand-tokens.json','favicon.ico'];
const ON={'logo-horizontal-dark':'deep','logo-stacked-dark':'deep','logo-mark-on-dark':'deep','logo-horizontal-white':'edgeEmber','logo-mark-white':'edgeEmber'};

/** Write the downloads under <out>/brand/ and return the body of the brand page. */
export function writeBrand(out){
 const dir=path.join(out,'brand'),files=walk(KIT).filter(f=>!WRONG_LICENCE.test(f));
 for(const f of SINGLES){fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});fs.copyFileSync(path.join(KIT,f),path.join(dir,f));}
 const archive=zip(files.map(f=>[`edgesutra-ai-brand/${f}`,fs.readFileSync(path.join(KIT,f))]));
 fs.writeFileSync(path.join(dir,'edgesutra-ai-brand.zip'),archive);
 const colors=JSON.parse(fs.readFileSync(path.join(KIT,'brand-tokens.json'),'utf8')).colors,hex={...colors,white:'#FFFFFF'},label=k=>NAMES[k]??'White';
 const tiles=SINGLES.filter(f=>f.startsWith('svg/')).map(f=>{const n=path.basename(f,'.svg'),bg=hex[ON[n]??'white'];return `<figure class="tile"><span style="background:${bg}"><img src="${f}" alt="EdgeSutra AI ${n}" loading="lazy"></span><figcaption><a href="${f}" download>${n}.svg</a></figcaption></figure>`;}).join('');
 const others=SINGLES.filter(f=>!f.startsWith('svg/')).map(f=>`<li><a href="${f}" download>${f}</a></li>`).join('');
 const swatches=Object.entries(colors).map(([k,v])=>`<div class="sw"><i style="background:${v}"></i><b>${label(k)}</b><code>${v}</code></div>`).join('');
 const rows=PAIRS.map(([f,b])=>{const r=contrast(hex[f],hex[b]);return `<tr><td>${label(f)} on ${label(b)}</td><td>${r.toFixed(2)}:1</td><td>${r>=4.5?'AA for all text':r>=3?'Large text and graphics only':'Do not use for text or graphics'}</td></tr>`;}).join('');
 return `<div class="crumbs"><a href="../index.html">Home</a> / Brand</div><h1>Brand kit</h1><p>Logos, icons and colours for EdgeSutra AI. Use the files as they are. SVG is the source of truth and the text is outlined, so no font is needed.</p>
<p><a class="btn primary" href="edgesutra-ai-brand.zip" download>Download the full kit (zip, ${Math.round(archive.length/1024)} KB)</a></p>
<p>The kit's social card and GitHub preview images print "MIT". EdgeSutra AI is licensed under Apache-2.0, so those files are left out of the download.</p>
<h2 id="logos">Logos</h2><div class="tiles">${tiles}</div><h2 id="files">Other files</h2><ul>${others}</ul>
<h2 id="colours">Colours</h2><div class="swatches">${swatches}</div>
<h2 id="contrast">Contrast</h2><p>WCAG 2 ratios, computed when this page was built.</p><div class="tw"><table><thead><tr><th scope="col">Pair</th><th scope="col">Ratio</th><th scope="col">Use</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="rules">Usage rules</h2><ul><li>Clear space: one quarter of the mark height. Minimum size: mark 16 px, lockup 96 px wide.</li><li>Allowed backgrounds: Paper, white, Ink, Deep, and Ember with the white version.</li><li>Never put Ember text on Deep; use Glow. Thread Coral is for large graphics only.</li><li>Do not rotate, stretch, outline, shadow or recolour the logo, break the thread, move the chip, remove the seam (the favicon is the exception) or put text in the frame.</li><li>Write "EdgeSutra AI". Use that as alt text, or empty alt text when the name is written next to the logo.</li><li>Verdict and severity colours are separate and are never used for the logo.</li></ul>`;
}
