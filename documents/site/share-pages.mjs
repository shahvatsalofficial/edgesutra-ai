// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Bodies of the Try, Gallery and share-results pages. Every value from data files is escaped.
import {esc} from './diagrams.mjs';

export const CSP="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'";

export function tryBody(){
 return `<div class="crumbs"><a href="index.html">Home</a> / Try it</div><h1>Try it in your browser</h1>
<p>Drop a JSON report written by <code>edgesutra audit</code> or <code>edgesutra check</code>, or press the sample button. The file is read in this tab only: nothing is uploaded, and there are no trackers. The page works with the network off.</p>
<div class="try" id="drop"><label class="btn primary" for="file">Choose a report file</label><input id="file" type="file" accept=".json,application/json" aria-describedby="drop-help"><button class="btn" id="sample" type="button">Use the bundled sample</button><p id="drop-help">Or drop the file anywhere in this box. At most 2 MB.</p></div>
<section id="result" aria-live="polite" hidden><h2>Result</h2><div id="card"></div><dl class="facts" id="facts"></dl><p id="verdict"></p><div class="cta"><button class="btn primary" id="download" type="button">Download the card (SVG)</button><button class="btn" id="share" type="button">Share</button></div><label for="share-text">Share-safe text</label><textarea id="share-text" readonly rows="3"></textarea><p id="share-status" role="status"></p></section>
<p id="error" role="alert" hidden></p>
<h2 id="limits">What this page does and does not do</h2><ul><li>It checks the report's SHA-256 seal and shows the evidence tier. It does not run any model.</li><li>A <code>STATIC_MATCH</code> tier means the declared files agree. It is not proof that the model runs on the device.</li><li>Names that look like paths, hosts, secrets or claim words are replaced by "unnamed".</li><li>For a PNG card use <code>edgesutra card</code> on your computer.</li></ul>
<p><a href="../16-share-results.html">How sharing works</a> · <a href="../results/">Results gallery</a></p>
<noscript><p>This page needs JavaScript. The same result is available from the offline CLI: <code>npx edgesutra-ai card ./edge-audit</code>.</p></noscript>`;
}

export function galleryBody(gallery,repo){
 const rows=gallery.entries.map(e=>`<tr><td>${esc(e.model)}</td><td>${esc(e.device)}</td><td><code>${esc(e.tier)}</code></td><td><code>${esc(e.verdict)}</code></td><td>${esc(e.toolVersion)}</td><td>${esc(e.date)}</td><td><a href="https://github.com/${esc(e.contributor)}" rel="noopener">${esc(e.contributor)}</a>${e.link?` · <a href="${esc(e.link)}" rel="noopener nofollow">report</a>`:''}</td><td>${esc(e.notes??'')}</td></tr>`).join('');
 return `<div class="crumbs"><a href="../index.html">Home</a> / Gallery</div><h1>Results gallery</h1>
<p>Results that people ran with EdgeSutra AI, added by pull request. Each row states its evidence tier. A <code>STATIC_MATCH</code> row is a static check of declared files, not proof that the model runs on the device. Nothing is published automatically.</p>
${gallery.entries.length?`<div class="tw"><table><thead><tr>${['Model','Device','Evidence tier','Verdict','Tool','Date','Contributor','Notes'].map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="empty">No results yet. Yours can be the first.</p>'}
<h2 id="add">Add your result</h2><ol><li>Run <code>edgesutra audit --out ./edge-audit</code> and then <code>edgesutra card ./edge-audit</code>.</li><li>Copy <code>data/gallery.template.json</code> into the <code>entries</code> list of <code>data/gallery.json</code> and fill it in with the names and tier shown on your card.</li><li>Run <code>node scripts/check-gallery.mjs</code>. It rejects entries without an evidence tier, with paths, host names or secrets, or with claim words such as "passed".</li><li>Open a pull request in <a href="${esc(repo)}" rel="noopener">the repository</a>.</li></ol>
<p>Maintainer note: entries are claims by their contributors. The gallery shows them as reported and labels the tier; it does not re-run them.</p>`;
}
