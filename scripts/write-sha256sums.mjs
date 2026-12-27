// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Write SHA256SUMS for every regular file in a directory except SHA256SUMS itself.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const die=(msg,code=1)=>{console.error(msg);process.exit(code);};
const dir=process.argv[2];
if(typeof dir!=='string'||dir.length<1||dir.length>4096)die('Usage: node scripts/write-sha256sums.mjs <directory>');
const resolved=path.resolve(dir);
if(!fs.existsSync(resolved)||!fs.statSync(resolved).isDirectory())die(`Not a directory: ${resolved}`);
const names=fs.readdirSync(resolved).filter(n=>n!=='SHA256SUMS'&&fs.statSync(path.join(resolved,n)).isFile()).sort();
if(!names.length)die('No files to hash');
const lines=names.map(n=>{
 const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(resolved,n))).digest('hex');
 return `${hash}  ${n}`;
});
fs.writeFileSync(path.join(resolved,'SHA256SUMS'),lines.join('\n')+'\n');
console.log(`wrote SHA256SUMS (${names.length} files)`);
