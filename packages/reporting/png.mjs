// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// PNG result card with node:zlib only: small decoder for the brand logo, 5x7 bitmap font, RGB encoder.
import zlib from 'node:zlib';
import {THEMES,cardLines} from './share.mjs';

const MAGIC=Buffer.from('89504e470d0a1a0a','hex');
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc32=buf=>{let c=0xffffffff;for(const v of buf)c=CRC[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
const chunk=(type,data)=>{const body=Buffer.concat([Buffer.from(type),data]),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([len,body,crc]);};
const paeth=(a,b,c)=>{const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);return x<=y&&x<=z?a:y<=z?b:c;};

/** 8-bit, non-interlaced RGB or RGBA only, at most 4096x4096. */
export function decodePng(png){
 if(!png.subarray(0,8).equals(MAGIC))throw new Error('Not a PNG file');
 let ihdr;const idat=[];
 for(let o=8;o+8<=png.length;){const len=png.readUInt32BE(o),type=png.toString('latin1',o+4,o+8),data=png.subarray(o+8,o+8+len);if(type==='IHDR')ihdr=data;else if(type==='IDAT')idat.push(data);o+=12+len;}
 const width=ihdr?.readUInt32BE(0),height=ihdr?.readUInt32BE(4),channels={2:3,6:4}[ihdr?.[9]];
 if(!channels||ihdr[8]!==8||ihdr[12]||width>4096||height>4096)throw new Error('unsupported PNG layout');
 const row=width*channels,raw=zlib.inflateSync(Buffer.concat(idat),{maxOutputLength:(row+1)*height}),data=Buffer.alloc(row*height);
 for(let j=0;j<height;j++){const f=raw[j*(row+1)];for(let i=0;i<row;i++){
  const a=i>=channels?data[j*row+i-channels]:0,b=j?data[(j-1)*row+i]:0,c=j&&i>=channels?data[(j-1)*row+i-channels]:0;
  data[j*row+i]=(raw[j*(row+1)+1+i]+[0,a,b,(a+b)>>1,paeth(a,b,c)][f])&255;}}
 return {width,height,channels,data};
}

export function encodePng(width,height,rgb){
 if(rgb.length!==width*height*3)throw new Error('pixel buffer size does not match');
 const row=width*3,raw=Buffer.alloc((row+1)*height),ihdr=Buffer.alloc(13);
 for(let j=0;j<height;j++)rgb.copy(raw,j*(row+1)+1,j*row,(j+1)*row);
 ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([MAGIC,chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}

// 5x7 glyphs, drawn for this file. Each character is one row; its base-32 value is the 5-pixel bit mask.
const FONT={' ':'0000000','!':'4444404','"':'aa00000','#':'aavavaa','$':'4fke5u4','%':'op248j3','&':'cik8lid',"'":'4400000','(':'2488842',')':'8422248','*':'04lele0','+':'044v440',',':'0000c48','-':'000v000','.':'00000cc','/':'01248g0',
 0:'ehjlphe',1:'4c4444e',2:'eh1248v',3:'v2421he',4:'26aiv22',5:'vgu11he',6:'68guhhe',7:'v124888',8:'ehhehhe',9:'ehhf12c',':':'0cc0cc0',';':'0cc0c48','<':'248g842','=':'00v0v00','>':'8421248','?':'eh12404','@':'eh1dlle',
 A:'ehhhvhh',B:'uhhuhhu',C:'ehggghe',D:'sihhhis',E:'vgguggv',F:'vgguggg',G:'ehgnhhf',H:'hhhvhhh',I:'e44444e',J:'72222ic',K:'hikokih',L:'ggggggv',M:'hrllhhh',N:'hhpljhh',O:'ehhhhhe',P:'uhhuggg',Q:'ehhhlid',R:'uhhukih',S:'fgge11u',T:'v444444',U:'hhhhhhe',V:'hhhhha4',W:'hhhllla',X:'hha4ahh',Y:'hhha444',Z:'v1248gv',
 '[':'e88888e','\\':'0g84210',']':'e22222e','^':'4ah0000',_:'000000v','`':'8400000',
 a:'00e1fhf',b:'ggmphhu',c:'00egghe',d:'11djhhf',e:'00ehvge',f:'698s888',g:'0fhhf1e',h:'ggmphhh',i:'40c444e',j:'20622ic',k:'ggikoki',l:'c44444e',m:'00qllhh',n:'00mphhh',o:'00ehhhe',p:'00uhugg',q:'00djf11',r:'00mpggg',s:'00ege1u',t:'88s8896',u:'00hhhjd',v:'00hhha4',w:'00hhlla',x:'00ha4ah',y:'00hhf1e',z:'00v248v',
 '{':'2448442','|':'4444444','}':'8442448','~':'008l200'};

const rgbOf=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));

/** 1200x630 PNG with the same lines as the SVG card. logo is the brand lockup PNG (optional). */
export function cardPng(d,{theme='light',logo}={}){
 const c=THEMES[theme],W=1200,H=630,px=Buffer.alloc(W*H*3);
 const fill=(x,y,w,h,hex)=>{const color=Buffer.from(rgbOf(hex));for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++)color.copy(px,(j*W+i)*3);};
 fill(0,0,W,H,c.bg);fill(24,24,1152,582,c.line);fill(27,27,1146,576,c.card);fill(70,534,1060,3,c.line);
 if(logo){
  // Nearest-pixel downscale to 332x80 with alpha blending.
  const img=decodePng(logo);
  for(let j=0;j<80;j++)for(let i=0;i<332;i++){
   const s=(Math.floor(j*img.height/80)*img.width+Math.floor(i*img.width/332))*img.channels,a=img.channels===4?img.data[s+3]:255,o=((50+j)*W+70+i)*3;
   for(let k=0;k<3;k++)px[o+k]=Math.round((img.data[s+k]*a+px[o+k]*(255-a))/255);
  }
 }
 for(const line of cardLines(d)){
  const scale=Math.max(2,Math.floor(line.size/10)),top=line.y-7*scale;
  [...line.text].forEach((ch,n)=>{
   const glyph=FONT[ch]??FONT['?'];
   for(let row=0;row<7;row++){const bits=parseInt(glyph[row],32);for(let col=0;col<5;col++)if(bits&(16>>col))fill(line.x+(n*6+col)*scale,top+row*scale,line.bold?scale+1:scale,scale,c[line.color]);}
  });
 }
 return encodePng(W,H,px);
}
