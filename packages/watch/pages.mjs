// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// HTML fragments for /whats-new and /readiness. All feed text is escaped.

import {THIN_WORDS} from './limits.mjs';
import {isStale} from './sanitize.mjs';
import {isThin,uniqueWords} from './readiness.mjs';

export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

export function staleBanner(date,now){
 if(!isStale(date,now))return '';
 return `<p class="watch-banner" role="status">This page may be out of date. The recorded date is ${esc(date)}, more than 60 days before ${esc(now)}.</p>`;
}

export function whatsNewBody({watch,changelog,now,pages=[]}){
 const entries=watch?.entries??[];
 const kinds=[...new Set(entries.map(e=>e.kind))];
 const chips=['all',...kinds].map(k=>`<button type="button" class="chip watch-chip" data-kind="${esc(k)}" aria-pressed="${k==='all'?'true':'false'}">${esc(k)}</button>`).join('');
 const rows=entries.map(e=>`<tr data-kind="${esc(e.kind)}" data-watch-id="${esc(e.id)}"><td>${esc(e.date)}</td><td>${esc(e.name)}</td><td><code>${esc(e.version)}</code></td><td>${esc(e.summary)}</td><td><a href="${esc(e.url)}" rel="noopener">${esc(e.url)}</a></td></tr>`).join('');
 const list=entries.map(e=>`<li data-kind="${esc(e.kind)}" data-watch-id="${esc(e.id)}"><time datetime="${esc(e.date)}">${esc(e.date)}</time> <strong>${esc(e.name)}</strong> <code>${esc(e.version)}</code><p>${esc(e.summary)}</p><a href="${esc(e.url)}" rel="noopener">Release notes</a></li>`).join('');
 const stale=pages.filter(p=>isStale(p.date,now));
 const staleList=stale.length?`<h2 id="stale">Pages that may be out of date</h2><ul>${stale.map(p=>`<li><a href="${esc(p.href)}">${esc(p.title)}</a> (${esc(p.date)})</li>`).join('')}</ul>`:'';
 const log=(changelog??[]).map(e=>`<li data-watch-id="${esc(e.id)}"><time datetime="${esc(e.date)}">${esc(e.date)}</time> <strong>${esc(e.title)}</strong><p>${esc(e.summary)}</p></li>`).join('');
 return `<div class="crumbs"><a href="../index.html">Home</a> / What is new</div>
<h1>What is new</h1>
<p>Edge AI Watch records public GitHub releases. Each line is the release title, version, date and URL from the feed. Nothing here is a compatibility claim.</p>
<p><a href="../feed.xml">Atom feed</a> · recorded ${esc(watch?.generatedAt??'')}</p>
${staleBanner(watch?.generatedAt,now)}
<div class="watch-filters" role="toolbar" aria-label="Filter releases">${chips}</div>
<ol class="watch-list">${list}</ol>
<div class="tw watch-table"><table><thead><tr><th>Date</th><th>Project</th><th>Version</th><th>Title</th><th>URL</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="changelog">EdgeSutra AI changelog</h2>
<ul class="watch-list">${log}</ul>
${staleList}
<p>Readiness pages, built only from real audit bundles: <a href="../readiness/">Is this model edge-ready?</a></p>`;
}

export function readinessIndexBody({pages,now}){
 const items=(pages??[]).map(p=>`<li><a href="${esc(p.id)}.html">${esc(p.title)}</a> · ${esc(p.verdict)} · ${esc(p.date)}${isStale(p.date,now)?' · may be out of date':''}</li>`).join('');
 return `<div class="crumbs"><a href="../index.html">Home</a> / Readiness</div>
<h1>Is this model edge-ready?</h1>
<p>Each page is generated only from a real EdgeSutra audit bundle of a public model file with a pinned SHA-256. Device execution is <code>NOT_RUN</code>. A page is not a claim that the model runs on a device.</p>
${staleBanner(pages?.[0]?.date,now)}
<ul>${items||'<li>No readiness pages have been recorded.</li>'}</ul>`;
}

export function readinessPageBody({page,audit,now,bundleHref}){
 const findings=(audit.findings??[]).map(f=>`<li><code>${esc(f.id)}</code> ${esc(f.severity)}: ${esc(f.title)}. ${esc(f.detail)}</li>`).join('');
 const evidence=(audit.evidence??[]).map(e=>`<tr><td>${esc(e.artifact)}</td><td>${esc(e.tier)}</td><td>${esc(e.proves)}</td><td>${esc(e.doesNotProve)}</td></tr>`).join('');
 const not=(audit.notTested??[]).map(x=>`<li>${esc(x)}</li>`).join('');
 const checks=(audit.compatibilityStatus?`<p>Static compatibility status from the audit: <code>${esc(audit.compatibilityStatus)}</code>.</p>`:'');
 return `<div class="crumbs"><a href="../index.html">Home</a> / <a href="index.html">Readiness</a></div>
<h1>${esc(page.title)}</h1>
${staleBanner(page.date,now)}
<p>This page answers only what the audit recorded. It does not say the model is ready for a device.</p>
<dl class="watch-dl">
<dt>Question</dt><dd>${esc(page.question)}</dd>
<dt>Evidence tier</dt><dd>${esc(page.tier)}</dd>
<dt>Audit date</dt><dd>${esc(page.date)}</dd>
<dt>Tool version</dt><dd>${esc(page.toolVersion)}</dd>
<dt>Verdict</dt><dd><code>${esc(audit.verdict)}</code></dd>
<dt>Model file</dt><dd><code>${esc(page.modelFile)}</code></dd>
<dt>Model SHA-256</dt><dd><code>${esc(page.modelSha256)}</code></dd>
<dt>Audit bundle</dt><dd><a href="${esc(bundleHref)}">${esc(page.bundleDir)}</a></dd>
<dt>Bundle SHA-256</dt><dd><code>${esc(page.bundleSha256)}</code></dd>
</dl>
${checks}
<h2>What the audit recorded</h2>
<p>Model id <code>${esc(audit.subject?.modelId)}</code>, device id <code>${esc(audit.subject?.deviceId)}</code>, runtime id <code>${esc(audit.subject?.runtimeId)}</code>. Inputs: ${esc(audit.subject?.inputs)}.</p>
<h2>Findings</h2>
<ul>${findings}</ul>
<h2>Evidence tiers</h2>
<div class="tw"><table><thead><tr><th>Artifact</th><th>Tier</th><th>Proves</th><th>Does not prove</th></tr></thead><tbody>${evidence}</tbody></table></div>
<h2>What was NOT checked</h2>
<ul>${not}</ul>
<p>SHA-256 detects change. It is not a signature and does not prove origin. Human approval is required before any deployment. Recompute the bundle hash with <code>node scripts/check-readiness-pages.mjs</code>.</p>
<p>The audit report files are the source of every statement on this page. If a field is absent from the bundle, this page does not invent it.</p>`;
}

export function robotsMeta(html){
 return isThin(html,THIN_WORDS)?'<meta name="robots" content="noindex,follow">':'';
}

export {uniqueWords,isThin};
