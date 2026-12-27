// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import {startServer} from '../../server/index.mjs';
import {EXIT_OK,num,opt,req} from '../shared.mjs';

export default {
 name:'serve',
 summary:'Read-only report server on 127.0.0.1 (EDGESUTRA_BEARER_TOKEN required)',
 usage:'--reports <directory> [--port 8847]',
 options:[req('reports','directory','Folder of reports to serve'),opt('port','n','TCP port, 0..65535 (default 8847)')],
 examples:['edgesutra serve --reports ./edge-audit --port 8847'],
 exitCodes:{...EXIT_OK,0:'Server started; runs until stopped'},
 async run({options:o,env}){
  const server=await startServer({reports:o.reports,token:env.EDGESUTRA_BEARER_TOKEN,port:num(o.port,8847)});
  return {data:{ok:true,host:server.host,port:server.port},text:`Local read-only report server on ${server.host}:${server.port}`};
 },
};
