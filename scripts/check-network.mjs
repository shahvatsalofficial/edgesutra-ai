// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fail if a network-guard log recorded any outbound attempt.
import fs from 'node:fs';

const die=(msg,code=1)=>{console.error(msg);process.exit(code);};
const file=process.argv[2];
if(typeof file!=='string'||file.length<1||file.length>4096)die('Usage: node scripts/check-network.mjs <log>');
if(!fs.existsSync(file)||!fs.statSync(file).isFile())die(`Log not found: ${file}`);
const text=fs.readFileSync(file,'utf8');
const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
if(lines.length){
 console.error(`Network attempts recorded (${lines.length}):`);
 for(const line of lines.slice(0,20))console.error(line);
 process.exit(1);
}
console.log('zero connection attempts');
