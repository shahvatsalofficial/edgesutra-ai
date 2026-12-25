#!/usr/bin/env python3
"""EdgeSutra AI brand kit builder. Source of truth. Run: python3 build.py"""
import os, json, subprocess, base64, shutil
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from PIL import Image

OUT = os.path.dirname(os.path.abspath(__file__)) + '/kit'
for d in ('svg', 'png', 'jpeg'):
    shutil.rmtree(f'{OUT}/{d}', ignore_errors=True)
    os.makedirs(f'{OUT}/{d}')

C = dict(ember='#A8281C', coral='#E2553F', peach='#FFD9CC', glow='#FF8A70',
         ink='#1F0F0C', paper='#FFF9F7', deep='#170B09', fog='#FBEDE9',
         white='#FFFFFF', black='#000000')

def lum(h):
    h = h.lstrip('#'); r, g, b = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    f = lambda c: c/12.92 if c <= 0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la+0.05)/(lb+0.05)
CONTRAST = {
 'white_on_ember': cr(C['white'], C['ember']), 'ember_on_paper': cr(C['ember'], C['paper']),
 'white_on_coral': cr(C['white'], C['coral']), 'peach_on_deep': cr(C['peach'], C['deep']),
 'glow_on_deep': cr(C['glow'], C['deep']), 'ink_on_paper': cr(C['ink'], C['paper']),
 'fog_on_deep': cr(C['fog'], C['deep']), 'ember_on_deep': cr(C['ember'], C['deep'])}
print({k: round(v, 2) for k, v in CONTRAST.items()})

FD = '/usr/share/fonts/opentype/inter/'
FONTS = {w: TTFont(FD + f'Inter-{w}.otf') for w in ('Bold', 'Regular', 'SemiBold')}
def text_path(s, weight, size, x, y, track=-0.6):
    f = FONTS[weight]; gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    sc = size/upm; d = []; cx = x
    for ch in s:
        gn = cmap[ord(ch)]; pen = SVGPathPen(gs)
        gs[gn].draw(TransformPen(pen, (sc, 0, 0, -sc, cx, y)))
        d.append(pen.getCommands()); cx += f['hmtx'][gn][0]*sc + track
    return ' '.join(d), cx - x
CAP = 0.727

def glyph(main, thread, chip, tick, small=False):
    if small:
        return (f'<path d="M36 17H20V47H36M20 32H32" fill="none" stroke="{main}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<rect x="40" y="26" width="14" height="12" rx="3" fill="{chip}"/>')
    return (f'<path d="M27 16H15V48H27M15 32H25" fill="none" stroke="{main}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="M29 32H33.4" fill="none" stroke="{thread}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1.2 2.6"/>'
            f'<rect x="35" y="24" width="16" height="16" rx="3" fill="none" stroke="{chip}" stroke-width="2.8" stroke-linejoin="round"/>'
            f'<path d="M39 19.5V24M47 19.5V24M39 40V44.5M47 40V44.5" fill="none" stroke="{chip}" stroke-width="2.4" stroke-linecap="round"/>'
            f'<path d="M39.6 32.4L42.6 35.4L47.6 28.6" fill="none" stroke="{tick}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>')
def seam(color, op=.5):
    return (f'<rect x="4.5" y="4.5" width="55" height="55" rx="11" fill="none" stroke="{color}" stroke-opacity="{op}" '
            f'stroke-width="1.2" stroke-linecap="round" stroke-dasharray="2.6 3.4"/>')

def mark_inner(variant, pid, small=False, full_bleed=False):
    """returns (defs, body) in 64 grid"""
    r = 0 if full_bleed else 15
    if variant == 'color':
        defs = f'<linearGradient id="{pid}g" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{C["ember"]}"/><stop offset="1" stop-color="{C["coral"]}"/></linearGradient>'
        body = f'<rect width="64" height="64" rx="{r}" fill="url(#{pid}g)"/>' + ('' if small else seam(C['peach'])) + glyph(C['white'], C['peach'], C['peach'], C['peach'], small)
    elif variant == 'ondark':
        defs = f'<linearGradient id="{pid}g" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{C["peach"]}"/><stop offset="1" stop-color="{C["glow"]}"/></linearGradient>'
        body = f'<rect width="64" height="64" rx="{r}" fill="url(#{pid}g)"/>' + ('' if small else seam(C['deep'])) + glyph(C['deep'], C['ember'], C['ember'], C['ember'], small)
    elif variant == 'white':
        defs = ''
        body = f'<rect x="1" y="1" width="62" height="62" rx="14" fill="none" stroke="#fff" stroke-width="2"/>' + seam('#fff') + glyph('#fff', '#fff', '#fff', '#fff')
    elif variant == 'mono':
        defs = f'<mask id="{pid}m" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><g>{glyph("#000","#000","#000","#000")}</g></mask>'
        body = f'<rect width="64" height="64" rx="15" fill="currentColor" mask="url(#{pid}m)"/>'
    return defs, body

def svg(w, h, vb, defs, body, extra=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}" {extra}>'
            f'<title>EdgeSutra AI</title><defs>{defs}</defs>{body}</svg>\n')
def W(path, s): open(f'{OUT}/{path}', 'w').write(s)

# ---------- marks
for name, var in (('logo-mark', 'color'), ('logo-mark-on-dark', 'ondark'), ('logo-mark-white', 'white'), ('logo-mark-mono', 'mono')):
    d, b = mark_inner(var, 'a'); W(f'svg/{name}.svg', svg(256, 256, '0 0 64 64', d, b, 'color="#1F0F0C"' if var == 'mono' else ''))
W('svg/logo-mark-black.svg', svg(256, 256, '0 0 64 64', *mark_inner('mono', 'a'), 'color="#000000"'))
# ---------- glyphs
GV = '10.5 13 44 38'
for name, cols in (('ember', (C['ember'], C['coral'])), ('white', ('#fff', '#fff')), ('black', ('#000', '#000')), ('on-dark', (C['glow'], C['peach']))):
    W(f'svg/logo-glyph-{name}.svg', svg(440, 380, GV, '', glyph(cols[0], cols[1], cols[1], cols[1])))
# ---------- lockups
def wordmark(colors, size=34, x0=80, base=44):
    p1, w1 = text_path('Edge', 'Bold', size, x0, base)
    p2, w2 = text_path('Sutra', 'Regular', size, x0+w1, base)
    asz = 15; ab = base - CAP*size + CAP*asz
    p3, w3 = text_path('AI', 'SemiBold', asz, x0+w1+w2+5, ab)
    body = f'<path d="{p1}" fill="{colors[0]}"/><path d="{p2}" fill="{colors[1]}"/><path d="{p3}" fill="{colors[1]}"/>'
    return body, x0+w1+w2+5+w3+4
def lockup(theme):
    var = {'light': 'color', 'dark': 'color', 'white': 'white'}[theme]
    cols = {'light': (C['ink'], C['ember']), 'dark': (C['fog'], C['glow']), 'white': ('#fff', '#fff')}[theme]
    d, b = mark_inner(var, 'a'); wm, wd = wordmark(cols)
    return svg(round(wd), 64, f'0 0 {round(wd, 2)} 64', d, b + wm), wd
LW = {}
for t in ('light', 'dark', 'white'):
    s, wd = lockup(t); W(f'svg/logo-horizontal-{t}.svg', s); LW[t] = wd
def stacked(theme):
    cols = {'light': (C['ink'], C['ember']), 'dark': (C['fog'], C['glow'])}[theme]
    size = 34
    p1, w1 = text_path('Edge', 'Bold', size, 0, 0); p2, w2 = text_path('Sutra', 'Regular', size, w1, 0)
    asz = 15; p3, w3 = text_path('AI', 'SemiBold', asz, w1+w2+5, -CAP*size+CAP*asz)
    tw = w1+w2+5+w3+4; Wd = max(tw, 64)+0; x = (Wd-tw)/2
    d, b = mark_inner('color', 'a')
    body = f'<g transform="translate({(Wd-64)/2:.2f},0)">{b}</g><g transform="translate({x:.2f},108)"><path d="{p1}" fill="{cols[0]}"/><path d="{p2}" fill="{cols[1]}"/><path d="{p3}" fill="{cols[1]}"/></g>'
    return svg(round(Wd), 120, f'0 0 {round(Wd, 2)} 120', d, body)
for t in ('light', 'dark'): W(f'svg/logo-stacked-{t}.svg', stacked(t))
# ---------- small / app icons
d, b = mark_inner('color', 'a', small=True); W('svg/favicon.svg', svg(64, 64, '0 0 64 64', d, b))
def scaled(variant, pct, full=True):
    d, b = mark_inner(variant, 'a', full_bleed=full); s = pct
    return d, b
def app_icon(pct):
    d = f'<linearGradient id="ag" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{C["ember"]}"/><stop offset="1" stop-color="{C["coral"]}"/></linearGradient>'
    t = (1-pct)/2*64
    body = (f'<rect width="64" height="64" fill="url(#ag)"/><g transform="translate({t:.2f},{t:.2f}) scale({pct})">{seam(C["peach"])}{glyph("#fff", C["peach"], C["peach"], C["peach"])}</g>')
    return svg(512, 512, '0 0 64 64', d, body)
W('svg/icon-maskable.svg', app_icon(.80)); W('svg/apple-touch-icon.svg', app_icon(.86))

# ---------- social cards
TAG = 'Check if an AI model fits the device. Offline.'
def card(w, h, name):
    d, b = mark_inner('color', 'a'); m = 220 if w == 1200 else 230
    sc = m/64; mx, my = 90, (h-m)/2 - 40
    p1, w1 = text_path('Edge', 'Bold', 96, 0, 0); p2, w2 = text_path('Sutra', 'Regular', 96, w1, 0)
    p3, w3 = text_path('AI', 'SemiBold', 42, w1+w2+14, -CAP*96+CAP*42)
    pt, _ = text_path(TAG, 'Regular', 34, 0, 0, track=-0.2)
    pf, _ = text_path('Open source  |  Node 22+  |  zero dependencies  |  MIT', 'Regular', 24, 0, 0, track=0)
    tx = mx + m + 50
    body = (f'<rect width="{w}" height="{h}" fill="{C["deep"]}"/>'
            f'<g transform="translate({mx},{my:.1f}) scale({sc:.4f})">{b}</g>'
            f'<g transform="translate({tx},{my+m*0.62:.1f})"><path d="{p1}" fill="{C["fog"]}"/><path d="{p2}" fill="{C["glow"]}"/><path d="{p3}" fill="{C["glow"]}"/></g>'
            f'<g transform="translate({mx},{h-150})"><path d="{pt}" fill="{C["fog"]}"/></g>'
            f'<g transform="translate({mx},{h-90})"><path d="{pf}" fill="{C["glow"]}"/></g>')
    W(f'svg/{name}.svg', svg(w, h, f'0 0 {w} {h}', d, body))
card(1200, 630, 'social-card'); card(1280, 640, 'github-social-preview')

# ---------- raster
def rsvg(src, out, w=None, h=None, bg=None, color=None):
    s = open(f'{OUT}/svg/{src}.svg').read()
    if color: s = s.replace('color="#1F0F0C"', f'color="{color}"').replace('color="#000000"', f'color="{color}"')
    tmp = f'{OUT}/_t.svg'; open(tmp, 'w').write(s)
    cmd = ['rsvg-convert', tmp, '-o', out]
    if w: cmd += ['-w', str(w)]
    if h: cmd += ['-h', str(h)]
    if bg: cmd += ['-b', bg]
    subprocess.run(cmd, check=True)
P = lambda n: f'{OUT}/png/{n}.png'
for sz in (256, 512, 1024): rsvg('logo-mark', P(f'logo-mark-{sz}'), sz)
for sz in (512, 1024):
    rsvg('logo-mark-on-dark', P(f'logo-mark-on-dark-{sz}'), sz); rsvg('logo-mark-white', P(f'logo-mark-white-{sz}'), sz)
rsvg('logo-mark-black', P('logo-mark-black-512'), 512)
for n in ('ember', 'white', 'black', 'on-dark'): rsvg(f'logo-glyph-{n}', P(f'logo-glyph-{n}-1024'), 1024)
for t in ('light', 'dark', 'white'):
    for wd in (600, 1200): rsvg(f'logo-horizontal-{t}', P(f'logo-horizontal-{t}-{wd}'), wd)
for t in ('light', 'dark'): rsvg(f'logo-stacked-{t}', P(f'logo-stacked-{t}-600'), 600)
for sz in (16, 32, 48, 64): rsvg('favicon', P(f'favicon-{sz}'), sz)
rsvg('apple-touch-icon', P('apple-touch-icon-180'), 180)
rsvg('icon-maskable', P('icon-192'), 192); rsvg('icon-maskable', P('icon-512-maskable'), 512)
rsvg('social-card', P('social-card-1200x630'), 1200); rsvg('github-social-preview', P('github-social-preview-1280x640'), 1280)
for nm, bg in (('white', '#FFFFFF'), ('paper', C['paper']), ('deep', C['deep']), ('ember', C['ember'])):
    src = 'logo-mark-white' if nm == 'ember' else ('logo-mark-on-dark' if nm == 'deep' else 'logo-mark')
    rsvg(src, P(f'logo-mark-on-{nm}-1024'), 1024, bg=bg)
# favicon.ico
ims = [Image.open(P(f'favicon-{s}')).convert('RGBA') for s in (16, 32, 48)]
ims[2].save(f'{OUT}/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[:2])
# jpeg (no transparency)
J = lambda n: f'{OUT}/jpeg/{n}.jpg'
def jp(srcpng, out, bg, pad=0):
    im = Image.open(srcpng).convert('RGBA'); base = Image.new('RGB', im.size, bg)
    base.paste(im, mask=im.split()[3]); base.save(J(out), quality=95, subsampling=0)
for nm, bg in (('white', '#FFFFFF'), ('paper', C['paper']), ('deep', C['deep']), ('ember', C['ember'])):
    src = P('logo-mark-white-1024') if nm == 'ember' else (P('logo-mark-on-dark-1024') if nm == 'deep' else P('logo-mark-1024'))
    jp(src, f'logo-mark-on-{nm}-1024', bg)
jp(P('logo-horizontal-light-1200'), 'logo-horizontal-on-white-1200', '#FFFFFF')
jp(P('logo-horizontal-light-1200'), 'logo-horizontal-on-paper-1200', C['paper'])
jp(P('logo-horizontal-dark-1200'), 'logo-horizontal-on-deep-1200', C['deep'])
jp(P('logo-horizontal-white-1200'), 'logo-horizontal-white-on-ember-1200', C['ember'])
jp(P('logo-stacked-light-600'), 'logo-stacked-on-white-600', '#FFFFFF')
jp(P('logo-stacked-dark-600'), 'logo-stacked-on-deep-600', C['deep'])
jp(P('social-card-1200x630'), 'social-card-1200x630', C['deep']); jp(P('github-social-preview-1280x640'), 'github-social-preview-1280x640', C['deep'])
os.remove(f'{OUT}/_t.svg')

# ---------- tokens
TOK = {'name': 'EdgeSutra AI', 'version': '1.0', 'colors': {
    'edgeEmber': C['ember'], 'threadCoral': C['coral'], 'chipPeach': C['peach'], 'glow': C['glow'],
    'ink': C['ink'], 'paper': C['paper'], 'deep': C['deep'], 'fog': C['fog']},
    'contrast': {k: round(v, 2) for k, v in CONTRAST.items()}}
W('brand-tokens.json', json.dumps(TOK, indent=2) + '\n')
W('brand-tokens.css', f"""/* EdgeSutra AI brand tokens v1.0. data-theme = auto | light | dark | mix */
:root{{--es-ember:{C['ember']};--es-coral:{C['coral']};--es-peach:{C['peach']};--es-glow:{C['glow']};--es-ink:{C['ink']};--es-paper:{C['paper']};--es-deep:{C['deep']};--es-fog:{C['fog']};
--es-bg:var(--es-paper);--es-fg:var(--es-ink);--es-accent:var(--es-ember);--es-panel:#fff;--es-border:#F0D9D2;--es-head-bg:var(--es-paper);--es-head-fg:var(--es-ink);--es-btn-fg:#fff}}
:root[data-theme=dark]{{--es-bg:var(--es-deep);--es-fg:var(--es-fog);--es-accent:var(--es-glow);--es-panel:#241310;--es-border:#3B2420;--es-head-bg:var(--es-deep);--es-head-fg:var(--es-fog);--es-btn-fg:var(--es-deep)}}
:root[data-theme=mix]{{--es-head-bg:var(--es-deep);--es-head-fg:var(--es-fog)}}
@media(prefers-color-scheme:dark){{:root[data-theme=auto],:root:not([data-theme]){{--es-bg:var(--es-deep);--es-fg:var(--es-fog);--es-accent:var(--es-glow);--es-panel:#241310;--es-border:#3B2420;--es-head-bg:var(--es-deep);--es-head-fg:var(--es-fog);--es-btn-fg:var(--es-deep)}}}}
""")

# ---------- brand-kit.html (single file, <img> data URIs, fixed colours so any viewer shows it)
def uri(path, mime): return f'data:{mime};base64,' + base64.b64encode(open(f'{OUT}/{path}', 'rb').read()).decode()
def img(n, cls=''): return f'<img class="{cls}" alt="EdgeSutra AI {n}" src="{uri("svg/"+n+".svg", "image/svg+xml")}">'
sw = ''.join(f'<div class="sw"><i style="background:{v}"></i><b>{k}</b><code>{v}</code></div>' for k, v in
             (('Edge Ember', C['ember']), ('Thread Coral', C['coral']), ('Chip Peach', C['peach']), ('Glow', C['glow']), ('Ink', C['ink']), ('Paper', C['paper']), ('Deep', C['deep']), ('Fog', C['fog'])))
crt = ''.join(f'<tr><td>{k.replace("_", " ")}</td><td>{v:.2f}:1</td></tr>' for k, v in CONTRAST.items())
tiles = ''.join(f'<figure class="{bg}">{img(n)}<figcaption>{n}.svg</figcaption></figure>' for n, bg in (
    ('logo-mark', 'l'), ('logo-mark-on-dark', 'd'), ('logo-mark-white', 'e'), ('logo-glyph-ember', 'l'), ('logo-glyph-on-dark', 'd'),
    ('logo-horizontal-light', 'l'), ('logo-horizontal-dark', 'd'), ('logo-horizontal-white', 'e'), ('logo-stacked-light', 'l'), ('logo-stacked-dark', 'd'), ('favicon', 'l')))
html = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>EdgeSutra AI brand kit v1.0</title><style>
:root{{--bg:{C['paper']};--fg:{C['ink']};--ac:{C['ember']};--pn:#fff;--bd:#F0D9D2;--hd:{C['paper']};--hf:{C['ink']}}}
[data-theme=dark]{{--bg:{C['deep']};--fg:{C['fog']};--ac:{C['glow']};--pn:#241310;--bd:#3B2420;--hd:{C['deep']};--hf:{C['fog']}}}
[data-theme=mix]{{--hd:{C['deep']};--hf:{C['fog']}}}
@media(prefers-color-scheme:dark){{[data-theme=auto]{{--bg:{C['deep']};--fg:{C['fog']};--ac:{C['glow']};--pn:#241310;--bd:#3B2420;--hd:{C['deep']};--hf:{C['fog']}}}}}
*{{box-sizing:border-box}}body{{margin:0;font:16px/1.55 system-ui,Segoe UI,Inter,sans-serif;background:var(--bg);color:var(--fg)}}
header{{background:var(--hd);color:var(--hf);padding:20px 16px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}}
header img{{height:44px}}main{{max-width:1040px;margin:0 auto;padding:16px}}h2{{margin:32px 0 8px;color:var(--ac)}}
.themes button{{font:inherit;padding:8px 12px;margin:2px;border-radius:8px;border:1px solid var(--bd);background:var(--pn);color:var(--fg);cursor:pointer;min-height:44px}}
.themes button[aria-pressed=true]{{outline:2px solid var(--ac)}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}}
figure{{margin:0;padding:16px;border-radius:12px;border:1px solid var(--bd);text-align:center}}figure img{{max-width:100%;max-height:120px}}
figure.l{{background:#fff;color:{C['ink']}}}figure.d{{background:{C['deep']};color:{C['fog']}}}figure.e{{background:{C['ember']};color:#fff}}figcaption{{font-size:12px;margin-top:8px;opacity:.8}}
.sw{{background:var(--pn);border:1px solid var(--bd);border-radius:12px;padding:8px}}.sw i{{display:block;height:56px;border-radius:8px;border:1px solid var(--bd)}}code{{font-size:13px}}
table{{border-collapse:collapse;width:100%}}td{{border-bottom:1px solid var(--bd);padding:6px 8px}}
.big{{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-end}}.big img{{image-rendering:auto}}
</style></head><body>
<header><div>{img('logo-horizontal-dark')}</div><div class="themes" role="group" aria-label="Theme">
<button data-t="auto">Auto</button><button data-t="light">Light</button><button data-t="dark">Dark</button><button data-t="mix">Mix</button></div></header>
<main>
<h1>EdgeSutra AI brand kit v1.0</h1>
<p>Proposal for owner approval. Same family as the other Sutra marks: rounded square, stitched seam, a dotted thread. Own colour family: <b>vermilion</b>. Honest note: vermilion is close to the rust and rose families; the chip glyph and wordmark keep it distinct.</p>
<h2>Idea</h2><p>An <b>E</b> drawn as one line (Edge). A dotted <b>thread</b> (the sutra) leaves the middle arm and joins a small <b>chip with a tick</b>: the model is checked against the device before it ships. The thread is joined on purpose: in EdgeSutra nothing is a claim without evidence. Avoids robot, circuit-board, lightning and cloud clichés. Reads at 16 px (favicon: E plus a solid chip block).</p>
<h2>Marks and lockups</h2><div class="grid">{tiles}</div>
<h2>Size ladder</h2><div class="big">{''.join(img('logo-mark').replace('<img class=""', f'<img width="{s}" height="{s}" class=""') for s in (16, 32, 64, 128, 256))}{img('favicon').replace('<img class=""', '<img width="32" height="32" class=""')}</div>
<h2>Colours</h2><div class="grid">{sw}</div>
<h2>Contrast (WCAG, computed by script)</h2><table>{crt}</table>
<p>Never use Ember text on Deep (use Glow). Thread Coral is for large graphics only. Severity and verdict colours (BLOCKED, REVIEW_REQUIRED) are separate and never used for the logo.</p>
<h2>Geometry (64 grid)</h2><pre style="overflow:auto;background:var(--pn);border:1px solid var(--bd);padding:12px;border-radius:8px">Frame 64x64 radius 15, gradient 135deg {C['ember']} to {C['coral']}
Seam inset 4.5, 55x55, rx 11, stroke 1.2, dash 2.6/3.4, Peach 50%
E  M27 16H15V48H27 M15 32H25  stroke 5 round white
Thread M29 32H33.4 stroke 2.4 dash 1.2/2.6 Peach
Chip rect x35 y24 16x16 rx3 stroke 2.8 Peach; pins x39,47 (19.5-24, 40-44.5) stroke 2.4
Tick M39.6 32.4 L42.6 35.4 L47.6 28.6 stroke 2.6
Favicon (&lt;24px): E M36 17H20V47H36 M20 32H32 stroke 7 + solid chip rect x40 y26 14x12 rx3
Glyph only viewBox {GV}. Maskable art 80%, Apple touch 86%.
Wordmark: Inter Bold "Edge" + Regular "Sutra" + SemiBold "AI" (15px, top at cap height), tracking -0.6 at 34px, text outlined.</pre>
<h2>Rules</h2><ul><li>Clear space: one quarter of the mark height. Minimum: mark 16 px, lockup 96 px wide.</li><li>Allowed backgrounds: Paper, white, Ink, Deep, Ember (white version).</li><li>Do not rotate, stretch, outline, add shadows, recolour, break the thread, move the chip, remove the seam (except favicon), or put text in the frame.</li><li>Write "EdgeSutra AI", never "Edgesutra" or "EDGESUTRA". Alt text "EdgeSutra AI"; empty alt when the name is written next to it.</li></ul>
<h2>Themes</h2><p>Auto follows the device. Light = Paper, Ink, Ember. Dark = Deep, Fog, Glow. Mix = Deep header and code panels over a light Paper reading area. Use the light lockup on Light and Mix content, the dark lockup on Dark and on the Mix header. Tokens: brand-tokens.css.</p>
</main><script>
(function(){{var r=document.documentElement,t='auto';try{{t=localStorage.getItem('es-theme')||'auto'}}catch(e){{}}
function s(v){{r.setAttribute('data-theme',v);document.querySelectorAll('[data-t]').forEach(function(b){{b.setAttribute('aria-pressed',b.dataset.t===v)}});try{{localStorage.setItem('es-theme',v)}}catch(e){{}}}}
document.querySelectorAll('[data-t]').forEach(function(b){{b.onclick=function(){{s(b.dataset.t)}}}});s(t)}})();
</script></body></html>"""
W('brand-kit.html', html)
W('README.md', """# EdgeSutra AI brand kit v1.0 (proposal, needs owner approval)
Open brand-kit.html first. svg/ is the source of truth, png/ is transparent unless named on-white/paper/deep/ember, jpeg/ has no transparency.
Rebuild: python3 build.py (needs Python 3, fontTools, Pillow, rsvg-convert, Inter fonts). Text is outlined, so no font is needed to use the files.
""")
shutil.copy(__file__, f'{OUT}/build.py')
for d in ('svg', 'png', 'jpeg'): print(d, len(os.listdir(f'{OUT}/{d}')))
