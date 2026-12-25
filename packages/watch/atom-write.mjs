// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Write a stable Atom feed from watch.json and CHANGELOG headings. Ids never change for the same entry.

import {FEED_URL,SITE,WHATS_NEW_URL} from './limits.mjs';
import {escapeXml} from './xml.mjs';
import {clip} from './sanitize.mjs';

export function changelogEntries(md,{now}={}){
 const text=String(md??'');
 const blocks=text.split(/^## /m).slice(1);
 const out=[];
 for(const block of blocks){
  const nl=block.indexOf('\n');
  const head=(nl<0?block:block.slice(0,nl)).trim();
  const body=nl<0?'':block.slice(nl+1);
  const dated=head.match(/^(\d+\.\d+\.\d+)\s+[—-]\s+(\d{4}-\d{2}-\d{2})/);
  const unreleased=/^Unreleased\b/i.test(head);
  if(!dated&&!unreleased)continue;
  const version=unreleased?'unreleased':dated[1];
  const date=unreleased?(now??null):dated[2];
  if(!date)continue;
  const bullets=[...body.matchAll(/^- (.+)$/gm)].map(m=>clip(m[1].replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*`]/g,''))).filter(Boolean);
  const summary=clip(bullets[0]??(unreleased?'Unreleased EdgeSutra AI changes':'EdgeSutra AI '+version));
  out.push({
   id:`edgesutra:changelog:${version}`,
   source:'edgesutra-ai',
   kind:'runtime',
   name:'EdgeSutra AI',
   version,
   date,
   url:unreleased?WHATS_NEW_URL:`https://github.com/shahvatsalofficial/edgesutra-ai/releases/tag/v${version}`,
   title:unreleased?'EdgeSutra AI Unreleased':`EdgeSutra AI ${version}`,
   summary,
   changelog:true
  });
 }
 return out;
}

export function feedEntries(watch,changelog){
 const seen=new Set();
 const rows=[];
 for(const e of [...(watch?.entries??[]),...(changelog??[])]){
  if(seen.has(e.id))continue;
  seen.add(e.id);
  rows.push(e);
 }
 rows.sort((a,b)=>a.date===b.date?(a.id<b.id?-1:1):(a.date<b.date?1:-1));
 return rows;
}

export function atomFeed({watch,changelog,updated}){
 const entries=feedEntries(watch,changelog);
 const stamp=(updated??watch?.generatedAt??'1970-01-01')+'T00:00:00Z';
 const items=entries.map(e=>{
  const id=escapeXml(`tag:edgesutra-ai,2026:${e.id}`);
  const title=escapeXml(e.title??e.summary);
  const summary=escapeXml(e.summary);
  const href=escapeXml(e.url);
  const when=escapeXml((e.date??watch.generatedAt)+'T00:00:00Z');
  return `  <entry>\n    <id>${id}</id>\n    <title>${title}</title>\n    <updated>${when}</updated>\n    <link rel="alternate" type="text/html" href="${href}"/>\n    <summary>${summary}</summary>\n  </entry>`;
 }).join('\n');
 return `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n  <id>${escapeXml(FEED_URL)}</id>\n  <title>EdgeSutra AI: Edge AI Watch</title>\n  <updated>${escapeXml(stamp)}</updated>\n  <link rel="self" type="application/atom+xml" href="${escapeXml(FEED_URL)}"/>\n  <link rel="alternate" type="text/html" href="${escapeXml(WHATS_NEW_URL)}"/>\n  <author><name>Vatsal Shah</name></author>\n${items}\n</feed>\n`;
}

export function atomIds(xml){
 return [...String(xml).matchAll(/<entry>\s*<id>([^<]+)<\/id>/g)].map(m=>m[1]);
}
