// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Test-only outbound network recorder. Installed only when EDGESUTRA_NET_LOG is set.
import fs from 'node:fs';
import net from 'node:net';
import dns from 'node:dns';
import dgram from 'node:dgram';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';

const note=(log,line)=>{try{fs.appendFileSync(log,`${line}\n`);}catch{/* log path is test-controlled */}};

export function installNetGuard(logPath){
 if(typeof logPath!=='string'||logPath.length<1||logPath.length>4096)throw new Error('EDGESUTRA_NET_LOG must be a non-empty path');
 const orig={
  connect:net.Socket.prototype.connect,
  createConnection:net.createConnection,
  lookup:dns.lookup,
  resolve:dns.resolve,
  requestHttp:http.request,
  requestHttps:https.request,
  tlsConnect:tls.connect,
  createSocket:dgram.createSocket,
  fetch:globalThis.fetch,
 };
 const wrap=(name,fn)=>function(...args){note(logPath,`${name} ${safe(args[0])}`);return fn.apply(this,args);};
 net.Socket.prototype.connect=wrap('connect',orig.connect);
 net.createConnection=wrap('createConnection',orig.createConnection);
 dns.lookup=wrap('dns.lookup',orig.lookup);
 dns.resolve=wrap('dns.resolve',orig.resolve);
 http.request=wrap('http.request',orig.requestHttp);
 https.request=wrap('https.request',orig.requestHttps);
 tls.connect=wrap('tls.connect',orig.tlsConnect);
 dgram.createSocket=wrap('dgram.createSocket',orig.createSocket);
 if(typeof orig.fetch==='function')globalThis.fetch=wrap('fetch',orig.fetch);
 return ()=>{
  net.Socket.prototype.connect=orig.connect;
  net.createConnection=orig.createConnection;
  dns.lookup=orig.lookup;
  dns.resolve=orig.resolve;
  http.request=orig.requestHttp;
  https.request=orig.requestHttps;
  tls.connect=orig.tlsConnect;
  dgram.createSocket=orig.createSocket;
  if(typeof orig.fetch==='function')globalThis.fetch=orig.fetch;
 };
}

function safe(v){
 if(v==null)return '';
 if(typeof v==='string'||typeof v==='number')return String(v).slice(0,200);
 if(typeof v==='object')return String(v.href||v.host||v.hostname||v.path||'').slice(0,200);
 return '';
}

export function maybeInstallNetGuard(env=process.env){
 const log=env.EDGESUTRA_NET_LOG;
 if(typeof log==='string'&&log.length>0)installNetGuard(log);
}
