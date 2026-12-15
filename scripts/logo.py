"""Esnaf logosunu üretir: docs/logo/*.svg. Gerekli: pip install fonttools brotli; python3 scripts/logo.py"""
from math import sin, cos, pi, radians, sqrt
from itertools import product
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs/logo'
FONTS = ROOT / 'node_modules/@fontsource/barlow-condensed/files'
GOLD, GOLD_HI, GOLD_LO = '#f3c94b', '#ffe08a', '#c8942a'
TURF, TURF2, TURF_DK = '#2fa85a', '#279450', '#14582f'
CREAM, INK = '#fff8e6', '#0d130f'

AZ, EL = radians(40), radians(43)
L, W, R, T = 3.05, 2.3, .47, .09   # halı boyu, eni, rulo yarıçapı, kalınlık

def P(x, y, z=0):
    return (x*cos(AZ) - y*sin(AZ), (x*sin(AZ) + y*cos(AZ))*sin(EL) - z*cos(EL))
def d(pts, close=True):
    return 'M' + 'L'.join(f'{a*100:.1f} {b*100:.1f}' for a, b in pts) + ('Z' if close else '')
def fill(pts, c): return f'<path d="{d(pts)}" fill="{c}"/>'
def line(pts, c, w, close=False):
    return f'<path d="{d(pts, close)}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def hull(p):
    p = sorted(set(p))
    def half(q):
        h = []
        for a in q:
            while len(h) > 1 and (h[-1][0]-h[-2][0])*(a[1]-h[-2][1]) - (h[-1][1]-h[-2][1])*(a[0]-h[-2][0]) <= 0: h.pop()
            h.append(a)
        return h[:-1]
    return half(p) + half(p[::-1])

def ball(cx, cy, r):
    """Gerçek futbol topu deseni: kesik yirmiyüzlünün küreye izdüşümü."""
    f = (1+sqrt(5))/2
    V = [v for a, b in product((1, -1), (f, -f)) for v in ((0, a, b), (a, b, 0), (b, 0, a))]
    dot = lambda a, b: sum(i*j for i, j in zip(a, b))
    def unit(a): n = sqrt(dot(a, a)); return tuple(i/n for i in a)
    def rot(v):
        x, y, z = v
        a, b = radians(20), radians(-16)
        y, z = y*cos(a)-z*sin(a), y*sin(a)+z*cos(a)
        return (x*cos(b)+z*sin(b), y, -x*sin(b)+z*cos(b))
    def arc(a, b, n=8): return [unit(tuple(i+(j-i)*k/n for i, j in zip(a, b))) for k in range(n+1)]
    V = [rot(v) for v in V]
    pr = lambda q: (cx+q[0]*r, cy-q[1]*r)
    near = lambda v: [w for w in V if w != v and abs(dot(v, w)/dot(v, v) - 1/sqrt(5)) < .01]
    o = [f'<circle cx="{cx*100:.1f}" cy="{cy*100:.1f}" r="{r*100:.1f}" fill="{CREAM}"/>']
    for i, v in enumerate(V):
        for w in near(v):
            if V.index(w) > i:
                a = unit(tuple(p+(q-p)*.36 for p, q in zip(v, w))); b = unit(tuple(p+(q-p)*.64 for p, q in zip(v, w)))
                s = [q for q in arc(a, b) if q[2] > 0]
                if len(s) > 1: o.append(line([pr(q) for q in s], INK, 3.4))
    for v in V:
        c = unit(v); t = unit(tuple(i-j*dot(near(v)[0], c) for i, j in zip(near(v)[0], c)))
        u = (c[1]*t[2]-c[2]*t[1], c[2]*t[0]-c[0]*t[2], c[0]*t[1]-c[1]*t[0])
        co = [unit(tuple(p+.40*(cos(k*2*pi/5)*q+sin(k*2*pi/5)*s) for p, q, s in zip(c, t, u))) for k in range(5)]
        pts = [q for k in range(5) for q in arc(co[k], co[(k+1) % 5])]
        if max(q[2] for q in pts) <= .02: continue
        # görünmeyen köşeleri kürenin kenarına yapıştır
        pts = [q if q[2] >= 0 else (q[0]/sqrt(q[0]**2+q[1]**2), q[1]/sqrt(q[0]**2+q[1]**2), 0) for q in pts]
        o.append(fill([pr(q) for q in pts], INK))
    return ''.join(o)

def mark():
    o = []
    # püsküller
    n = 11
    for i in range(n):
        y = W*(i+.5)/n
        o.append(line([P(L, y, -T/2), P(L+.27, y, -T/2)], GOLD, 10.5))
    # halının kalınlığı
    o.append(fill([P(0, W), P(L, W), P(L, W, -T), P(0, W, -T)], GOLD_LO))
    o.append(fill([P(L, 0), P(L, W), P(L, W, -T), P(L, 0, -T)], GOLD))
    # çim ve biçme şeritleri
    o.append(fill([P(0, 0), P(L, 0), P(L, W), P(0, W)], TURF))
    k = 6
    for i in range(0, k, 2):
        a, b = L*i/k, L*(i+1)/k
        o.append(fill([P(a, 0), P(b, 0), P(b, W), P(a, W)], TURF2))
    # rulonun halıya düşen gölgesi
    o.append(fill([P(0, 0), P(.66, 0), P(.66, W), P(0, W)], TURF_DK))
    # saha çizgileri
    m, lw, cxx, cy = .17, 6.5, 1.5, W/2
    ln = lambda p: o.append(line([P(*q) for q in p], CREAM, lw))
    ln([(.5, m), (L-m, m), (L-m, W-m), (.5, W-m)])
    ln([(cxx, m), (cxx, W-m)])
    o.append(line([P(cxx+.5*cos(t*pi/40), cy+.5*sin(t*pi/40)) for t in range(80)], CREAM, lw, True))
    ln([(L-m-.48*sin(t*pi/30), cy-.62*cos(t*pi/30)) for t in range(31)])
    # rulo
    C = lambda y, a, r=R: P(-r*sin(a), y, R-r*cos(a))
    ang = [i*2*pi/120 for i in range(120)]
    o.append(fill(hull([C(0, a) for a in ang] + [C(W, a) for a in ang]), GOLD))
    band = lambda a, b, c: o.append(fill([C(0, radians(a+(b-a)*i/12)) for i in range(13)] + [C(W, radians(b-(b-a)*i/12)) for i in range(13)], c))
    band(266, 304.6, GOLD_LO)  # 304.6: silüet açısı, ötesi görünmez
    band(212, 236, GOLD_HI)
    o.append(fill([C(W, a) for a in ang], TURF_DK))
    turns, N = 1.9, 160
    sp = [C(W, 2*pi*turns*i/N, (R-.045)*(1-.86*i/N)) for i in range(N+1)]
    o.append(line([C(W, a, R-.045) for a in ang], GOLD_HI, 9, True))
    o.append(line(sp, GOLD_HI, 9))
    # top ve gölgesi
    br = .41
    o.append(fill([P(cxx+.06+.37*cos(a), cy+.37*sin(a)) for a in ang], TURF_DK))
    bx, by = P(cxx, cy, br)
    o.append(ball(bx, by, br))
    xs = [P(L+.3, 0)[0], P(-.2, W)[0]-.12]; ys = [P(0, 0, 2*R)[1]-.08, P(L+.3, W)[1]+.03]
    return ''.join(o), (min(xs)*100, ys[0]*100, max(xs)*100, ys[1]*100)

def mark_kale():
    """İkinci fikir: üst direği dükkân tentesi olan kale."""
    o, n = [], 7
    top, bot = (62, 418), (8, 472)          # tentenin üst ve alt kenarı (x)
    X = lambda e, i: e[0] + (e[1]-e[0])*i/n
    # kale içi ve file
    o.append(f'<path d="M48 90H432V372H48Z" fill="{TURF_DK}"/>')
    net = []
    for i in range(-8, 10):
        net.append(f'M{48+i*48} 90l282 282M{432-i*48} 90l-282 282')
    o.append('<clipPath id="kale"><path d="M48 90H432V372H48Z"/></clipPath>'
             f'<path clip-path="url(#kale)" d="{"".join(net)}" stroke="#7fb892" stroke-width="5" fill="none"/>')
    # çim
    o.append(f'<path d="M34 348H446L480 418Q482 430 470 430H10Q-2 430 0 418Z" fill="{TURF}"/>')
    for i in (1, 3, 5):
        a, b = 34+412*i/7, 34+412*(i+1)/7
        c, e = 480*i/7, 480*(i+1)/7
        o.append(f'<path d="M{a:.1f} 348H{b:.1f}L{e:.1f} 430H{c:.1f}Z" fill="{TURF2}"/>')
    # direkler
    for x in (38, 420):
        o.append(f'<rect x="{x}" y="100" width="22" height="266" rx="6" fill="{CREAM}"/>')
    # tentenin file ve direklere düşen gölgesi
    o.append(f'<path d="M60 130H420V176H60Z" fill="{INK}" opacity=".35"/>')
    # tente
    r = (bot[1]-bot[0])/n/2
    for i in range(n):
        c, lo = (GOLD, GOLD_LO) if i % 2 == 0 else (CREAM, '#dccfae')
        a, b, e, f = X(top, i), X(top, i+1), X(bot, i), X(bot, i+1)
        o.append(f'<path d="M{a:.1f} 14H{b:.1f}L{f:.1f} 116H{e:.1f}Z" fill="{c}"/>')
        o.append(f'<path d="M{e:.1f} 115H{f:.1f}V128A{r:.1f} {r:.1f} 0 0 1 {e:.1f} 128Z" fill="{lo}"/>')
    o.append(f'<rect x="54" y="4" width="372" height="20" rx="10" fill="{GOLD_HI}"/>')
    # top
    o.append(f'<ellipse cx="240" cy="397" rx="84" ry="17" fill="{TURF_DK}"/>')
    o.append(f'<g transform="translate(240 305) scale(.92)">{ball(0, 0, 1)}</g>')
    return ''.join(o), (0, 4, 480, 430)

def text(s, size, weight, track=0):
    """Yazıyı eğriye çevirir (font kurulu olmasa da aynı görünür)."""
    fs = [TTFont(FONTS / f'barlow-condensed-{k}-{weight}-normal.woff2') for k in ('latin', 'latin-ext')]
    sc, x, out = size/fs[0]['OS/2'].sCapHeight, 0, []
    for ch in s:
        f = next(f for f in fs if ord(ch) in f.getBestCmap())
        g, gs = f.getBestCmap()[ord(ch)], f.getGlyphSet()
        p = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); gs[g].draw(TransformPen(p, (sc, 0, 0, -sc, x, 0)))
        out.append(p.getCommands()); x += gs[g].width*sc + track
    return ''.join(out), x-track

def svg(w, h, body, title='Esnaf: Galeri & Halı Saha'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img"><title>{title.replace("&", "&amp;")}</title>{body}</svg>\n'

def place(M, B, cx, cy, w):
    s = w/(B[2]-B[0])
    return f'<g transform="translate({cx-s*(B[0]+B[2])/2:.2f} {cy-s*(B[1]+B[3])/2:.2f}) scale({s:.4f})">{M}</g>'

def bg(rx=0):
    return ('<defs><radialGradient id="isik" cx=".5" cy=".4" r=".62"><stop offset="0" stop-color="#2d5a3a"/>'
            '<stop offset=".55" stop-color="#1a3323"/><stop offset="1" stop-color="#0d130f"/></radialGradient></defs>'
            f'<rect width="512" height="512" rx="{rx}" fill="url(#isik)"/>')

def build(M, B, OUT):
    OUT.mkdir(parents=True, exist_ok=True)
    ar = (B[3]-B[1])/(B[2]-B[0])
    save = lambda n, s: (OUT/n).write_text(s)
    save('amblem.svg', svg(512, 512*ar+16, place(M, B, 256, 256*ar+8, 496)))
    save('ikon.svg', svg(512, 512, bg() + place(M, B, 256, 256, min(436, 364/ar))))
    save('ikon-maskable.svg', svg(512, 512, bg() + place(M, B, 256, 256, min(350, 290/ar))))
    for suf, c1, c2 in (('', CREAM, GOLD), ('-acik-zemin', '#14331f', '#8a5f0c')):
        if suf: M = M.replace(f'rx="6" fill="{CREAM}"', 'rx="6" fill="#cdbb8c"')  # krem direk açık zeminde kaybolmasın
        a, aw = text('ESNAF', 190, 900, 4)
        b, bw = text('GALERİ & HALI SAHA', 50, 800, 0)
        b, bw = text('GALERİ & HALI SAHA', 50, 800, (aw-bw)/17)
        words = lambda x, y: f'<path transform="translate({x:.1f} {y:.1f})" d="{a}" fill="{c1}"/><path transform="translate({x:.1f} {y+84:.1f})" d="{b}" fill="{c2}"/>'
        mw = 430; mh = mw*ar; H = mh+40
        save(f'logo-yatay{suf}.svg', svg(20+mw+36+aw+24, H, place(M, B, 20+mw/2, H/2, mw) + words(20+mw+36, H/2+53)))
        mw = 520; mh = mw*ar; Wd = max(mw, aw)+60
        save(f'logo-dikey{suf}.svg', svg(Wd, 20+mh+30+190+84+24, place(M, B, Wd/2, 20+mh/2, mw) + words((Wd-aw)/2, 20+mh+30+190)))

if __name__ == '__main__':
    build(*mark(), OUT)
    # seçilen logo: oyunun kullandığı kopyalar
    (ROOT / 'src/ui/assets').mkdir(exist_ok=True)
    for a, b in (('ikon.svg', 'public/icon.svg'), ('logo-yatay.svg', 'src/ui/assets/logo.svg'), ('logo-yatay-acik-zemin.svg', 'src/ui/assets/logo-acik.svg')):
        (ROOT / b).write_text((OUT / a).read_text())
    build(*mark_kale(), OUT / 'kale')
