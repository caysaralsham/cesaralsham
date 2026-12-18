# بناء كتالوج الأعمال (PDF للتحميل + PDF للطباعة + صفحة /katalog/) من بيانات أداة «الكتالوج» بأدواتي.
# البيانات: Firestore ‏cesar_website/site_catalog (حقل json)، وإذا ما لقيناها منستعمل data/catalog-seed.json
# بيشتغل على GitHub Actions (catalog-build.yml). محلياً:  python3 tools/catalog/build_catalog.py --out /tmp/cat
import os, re, io, sys, json, html, random, hashlib, argparse, asyncio, urllib.request, datetime
from concurrent.futures import ThreadPoolExecutor
import numpy as np, cv2, segno
from PIL import Image, ImageOps, ImageEnhance, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = 'https://cesar-alcham.com'
PROJECT = 'basel-7b29b'

ap = argparse.ArgumentParser()
ap.add_argument('--out', default='/tmp/catalog-out')
ap.add_argument('--seed', action='store_true', help='استعمل data/catalog-seed.json بدل Firestore')
ap.add_argument('--no-pdf', action='store_true')
ap.add_argument('--local', action='store_true', help='تجربة بدون إنترنت: صور الموقع المصغّرة بدل الأصلية')
args = ap.parse_args()
OUT = args.out; os.makedirs(OUT, exist_ok=True)
CACHE = os.path.join(OUT, 'cache'); os.makedirs(CACHE, exist_ok=True)

# ---------- البيانات ----------
def fs_val(v):
    for k in ('stringValue', 'integerValue', 'doubleValue', 'booleanValue'):
        if k in v: return v[k]
    return None

def load_data():
    if not args.seed:
        key = (re.search(r'apiKey:\s*"([^"]+)"', open(os.path.join(ROOT, 'works.html'), encoding='utf-8').read()) or [None, ''])[1]
        u = f'https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/cesar_website/site_catalog?key={key}'
        try:
            with urllib.request.urlopen(u, timeout=30) as r:
                d = json.load(r)
            js = fs_val(d.get('fields', {}).get('json', {}))
            if js:
                print('البيانات من Firestore'); return json.loads(js)
        except Exception as e:
            print('ما قدرنا نقرأ Firestore، منستعمل البيانات الأولى:', e)
    print('البيانات من data/catalog-seed.json')
    return json.load(open(os.path.join(ROOT, 'data', 'catalog-seed.json'), encoding='utf-8'))

D = load_data()
# بيانات الشركة (بتتعدّل من أداة الكتالوج بأدواتي) وإعدادات الباركود
CO = {'name': 'قيصر الشام للحجر والرخام', 'address': '36 الطريق الوطني، دالي ابراهيم، الجزائر العاصمة', 'phone': '0541 73 78 88'}
CO.update({k: v for k, v in (D.get('company') or {}).items() if v})
PHONE_RAW = re.sub(r'\D', '', CO['phone']) or '0541737888'
QR_ON = D.get('qrOnPhotos', True) is not False
DL_TOP = D.get('dlTop', True) is not False
DL_BOTTOM = D.get('dlBottom', True) is not False
QR_SVG = os.path.join(OUT, 'qr-links.svg')
segno.make(SITE + '/links/', error='h').save(QR_SVG, scale=10, border=0, dark='#2E1C10', light=None)
os.makedirs(os.path.join(ROOT, 'katalog'), exist_ok=True)
import shutil; shutil.copyfile(QR_SVG, os.path.join(ROOT, 'katalog', 'qr.svg'))
SECTIONS = [s for s in D.get('sections', []) if not s.get('hidden') and s.get('photos')]

# ---------- الصور ----------
det = cv2.QRCodeDetector()
def remove_qr(im):
    """ملصق الباركود اللي بزاوية صور الموقع: منقصّه من الطرف (الكتالوج فيه باركود بآخره)"""
    w, h = im.size
    a = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    try: ok, pts = det.detect(a)
    except Exception: ok, pts = False, None
    if ok and pts is not None:
        ys, xs = pts[0][:, 1], pts[0][:, 0]
        if ys.min() > h * 0.5 and xs.max() < w * 0.45:
            if w > h * 1.1:
                return im.crop((min(int(xs.max() + w * 0.03), int(w * 0.3)), 0, w, h))
            return im.crop((0, 0, w, max(int(ys.min() - h * 0.03), int(h * 0.6))))
    # احتياط: الرمز ما انقرأ، بس في ملصق فاتح بالزاوية تحت يسار (مكانه الثابت بصور الموقع)
    reg = np.asarray(im)[int(h * 0.7):, :int(w * 0.3)]
    if reg.size and (reg.mean(axis=2) > 225).mean() > 0.12:
        return im.crop((int(w * 0.26), 0, w, h)) if w > h * 1.1 else im.crop((0, 0, w, int(h * 0.74)))
    return im

def enhance(im):
    a = np.asarray(im).astype(np.float32)
    m = a.reshape(-1, 3).mean(0); g = m.mean()
    a = a * (0.6 + 0.4 * (g / np.maximum(m, 1)))
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    im = ImageOps.autocontrast(im, cutoff=0.6)
    im = ImageEnhance.Color(im).enhance(1.08)
    im = ImageEnhance.Brightness(im).enhance(1.03)
    return im.filter(ImageFilter.UnsharpMask(radius=1.4, percent=70, threshold=2))

THUMB = {}
def fetch(url):
    if args.local and not url.startswith('/') and THUMB.get(url): url = THUMB[url]
    if url.startswith('/'):
        p = os.path.join(ROOT, url.lstrip('/').split('?')[0])
        return open(p, 'rb').read()
    req = urllib.request.Request(url, headers={'user-agent': 'cesar-alcham-catalog'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

PRINT_DIR = os.path.join(OUT, 'print'); LIGHT_DIR = os.path.join(OUT, 'light')
WEB_DIR = os.path.join(ROOT, 'katalog', 'img')
for d in (PRINT_DIR, LIGHT_DIR, WEB_DIR): os.makedirs(d, exist_ok=True)

def hkey(url, enh):
    return hashlib.sha1((url.split('?')[0] + ('|e' if enh else '')).encode()).hexdigest()[:16]

def prep(job):
    url, enh = job
    k = hkey(url, enh)
    pp, lp, wp = os.path.join(PRINT_DIR, k + '.jpg'), os.path.join(LIGHT_DIR, k + '.jpg'), os.path.join(WEB_DIR, k + '.webp')
    try:
        if not os.path.exists(pp):
            raw_p = os.path.join(CACHE, k + '.raw')
            if not os.path.exists(raw_p): open(raw_p, 'wb').write(fetch(url))
            im = ImageOps.exif_transpose(Image.open(raw_p)).convert('RGB')
            im = remove_qr(im)
            if enh: im = enhance(im)
            im.thumbnail((2400, 2400), Image.LANCZOS); im.save(pp, quality=90)
            l = im.copy(); l.thumbnail((950, 950), Image.LANCZOS); l.save(lp, quality=70, optimize=True, progressive=True)
            w_ = im.copy(); w_.thumbnail((900, 900), Image.LANCZOS); w_.save(wp, quality=74)
        w, h = Image.open(pp).size
        return url, {'key': k, 'w': w, 'h': h}
    except Exception as e:
        print('صورة فشلت:', url[:90], e); return url, None

jobs = set()
for s in D.get('sections', []) + D.get('colors', []):
    for p in s.get('photos', []):
        if p.get('thumb'): THUMB[p['url']] = p['thumb']
for s in SECTIONS:
    for p in s['photos']: jobs.add((p['url'], bool(s.get('enhance'))))
if D.get('showColors', True):
    for c in D.get('colors', []):
        for p in c.get('photos', []): jobs.add((p['url'], False))
for extra in ('cover', 'about'):
    if D.get(extra, {}).get('url'): jobs.add((D[extra]['url'], False))
with ThreadPoolExecutor(8) as ex:
    IMG = {}
    for (url, enh), (u2, info) in zip(sorted(jobs), ex.map(prep, sorted(jobs))):
        IMG[(url, enh)] = info
print('صور جاهزة:', sum(1 for v in IMG.values() if v), 'من', len(IMG))
# مصغّرات الصفحة اللي ما عاد إلها استعمال بتنحذف
want = {v['key'] + '.webp' for v in IMG.values() if v}
for f in os.listdir(WEB_DIR):
    if f.endswith('.webp') and f not in want: os.remove(os.path.join(WEB_DIR, f))

def photos_of(lst, enh):
    out = []
    for p in lst:
        info = IMG.get((p['url'], bool(enh)))
        if info: out.append(dict(info))
    return out

# ---------- تصميم الصفحات ----------
def e(s): return html.escape(str(s or ''), quote=True)

def justify(items, W, H, gap=3.0, tries=400):
    n = len(items); best = None
    orders = [list(range(n))]; rnd = random.Random(5)
    for _ in range(tries if n > 2 else 0):
        o = list(range(n)); rnd.shuffle(o); orders.append(o)
    for order in orders:
        ars = [items[i]['w'] / items[i]['h'] for i in order]
        for mask in range(1 << max(0, n - 1)):
            rows = [[0]]
            for k in range(1, n):
                if mask >> (k - 1) & 1: rows.append([k])
                else: rows[-1].append(k)
            if (n > 2 and len(rows) < 2) or len(rows) > 5 or any(len(r) > 4 for r in rows): continue
            hs = [(W - gap * (len(r) - 1)) / sum(ars[k] for k in r) for r in rows]
            T = sum(hs) + gap * (len(rows) - 1)
            pen = abs(T - H) / H + sum(max(0, 28 - h) / 28 + max(0, h - 115) / 115 for h in hs) * 0.8
            if best is None or pen < best[0]: best = (pen, order, rows, hs, T)
    _, order, rows, hs, T = best
    sc = min(1.0, H / T); Wb = W * sc; boxes = [None] * n; y = 0; x0 = (W - Wb) / 2
    for r, h in zip(rows, hs):
        h *= sc; x = x0
        for k in r:
            i = order[k]; w = h * items[i]['w'] / items[i]['h']
            boxes[i] = (x, y, w, h); x += w + gap * sc
        y += h + gap * sc
    return boxes, y - gap * sc

def arch_mask(w, h, bg, stroke=None):
    """زوايا القوس منرسمها فوق الصورة بلون الخلفية بدل ما نقصّ الصورة (القص بيكبّر ملف الـ PDF كتير)"""
    r = min(w / 2, h)
    d = f'M0 0H{w:.2f}V{r:.2f}A{r:.2f} {r:.2f} 0 0 0 0 {r:.2f}Z' if r == w / 2 else f'M0 0H{w:.2f}V0Z'
    line = (f'<path d="M0 {h:.2f}V{r:.2f}A{r:.2f} {r:.2f} 0 0 1 {w:.2f} {r:.2f}V{h:.2f}" fill="none" stroke="{stroke}" stroke-width=".6"/>' if stroke else '')
    return f'<svg class="amask" viewBox="0 0 {w:.2f} {h:.2f}" preserveAspectRatio="none"><path d="{d}" fill="{bg}"/>{line}</svg>'

def qrstamp(w, h):
    """ختم باركود (QR + رقم الهاتف) بزاوية كل صورة، نفس شكل ختم صور الموقع"""
    if not QR_ON: return ''
    S = min(w, h); side = max(8.0, min(S * 0.17, 21.0)); pad = side * 0.1; fs = max(1.9, side * 0.13)
    return f'<span class="qrm" style="--q:{side:.2f}mm;--p:{pad:.2f}mm;--f:{fs:.2f}mm"><img src="file://{QR_SVG}" alt=""><b>{PHONE_RAW}</b></span>'

def box(src, x, y, w, h, cls='ph'):
    extra = arch_mask(w, h, '#2E1C10') if cls == 'arch' else ''
    return f'<div class="{cls} abs" style="right:{x:.2f}mm;top:{y:.2f}mm;width:{w:.2f}mm;height:{h:.2f}mm"><img src="{src}" alt="">{extra}{qrstamp(w, h)}</div>'

def fit_file(info, folder, ar, yfocus=0.4):
    """نسخة من الصورة مقصوصة مسبقاً على نسبة الإطار (حتى ما يقصّها المتصفح)"""
    p = os.path.join(folder, info['key'] + '.jpg'); q = os.path.join(folder, f"{info['key']}_{ar:.3f}.jpg")
    if not os.path.exists(q):
        im = Image.open(p); w, h = im.size
        if w / h > ar: nw = int(h * ar); x0 = (w - nw) // 2; im = im.crop((x0, 0, x0 + nw, h))
        else: nh = int(w / ar); y0 = int((h - nh) * yfocus); im = im.crop((0, y0, w, y0 + nh))
        im.save(q, quality=88)
    return 'file://' + q

def opener_media(src, hero, a=None, b=None, W=170.0, H=163.0, gap=5.0):
    ar = hero['w'] / hero['h']
    if a is None:   # صورة وحدة بس
        hh = min(H, W / ar); hw = hh * ar
        return box(src(hero), (W - hw) / 2, H - hh, hw, hh, 'arch' if ar <= 1.3 else 'ph hero-r')
    if b is None: b = a
    if ar > 1.3:
        hh = min(W / ar, H * 0.72); hw = hh * ar
        ra, rb = a['w'] / a['h'], b['w'] / b['h']
        th = min(H - hh - gap, (W - gap) / (ra + rb)); tw = th * (ra + rb) + gap
        x0 = (W - tw) / 2; top = H - hh - gap - th
        return (box(src(a), x0, top, th * ra, th) + box(src(b), x0 + th * ra + gap, top, th * rb, th)
                + box(src(hero), (W - hw) / 2, H - hh, hw, hh, 'ph hero-r'))
    ra, rb = a['h'] / a['w'], b['h'] / b['w']; best = None
    for hw in [x / 2 for x in range(140, 260)]:
        hh = min(H, hw / ar); hw2 = hh * ar; sw = W - gap - hw2
        if sw < 35: continue
        sh = sw * (ra + rb) + gap
        if sh > H: sw = (H - gap) / (ra + rb); sh = H
        sc = abs(sh - hh) + abs(hh - H) * 0.6
        if best is None or sc < best[0]: best = (sc, hw2, hh, sw)
    _, hw, hh, sw = best; ha, hb = sw * ra, sw * rb; tb = H - (ha + hb + gap)
    return (box(src(hero), 0, H - hh, hw, hh, 'arch') + box(src(a), hw + gap, tb, sw, ha) + box(src(b), hw + gap, tb + ha + gap, sw, hb))

ICON = {
 'whatsapp': '<path d="M5 19l1.3-3.6A7.5 7.5 0 1 1 9 18.2z"/><path d="M9.4 9.2c.3 1.7 1.9 3.6 3.9 4.3l1.1-1.1 1.6.8"/>',
 'site': '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17"/>',
 'map': '<path d="M12 21s-6.5-6.3-6.5-11a6.5 6.5 0 0 1 13 0c0 4.7-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
 'instagram': '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.8"/><circle cx="16.8" cy="7.2" r=".6"/>',
 'facebook': '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.5" cy="8.5" r="2.4"/><path d="M15.5 13.4c2.4-.4 4.5 1.2 5 4.1"/>',
 'tiktok': '<path d="M9 18.5a2.5 2.5 0 1 1 0-5"/><path d="M11.5 16V4.5c.6 2.4 2.4 4 5 4.2"/>',
 'review': '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
}
def icon(k): return f'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">{ICON[k]}</svg>'
CARD_ICONS = [('facebook', 'فيسبوك', 'https://www.facebook.com/baselalakash'), ('instagram', 'إنستغرام', 'https://www.instagram.com/cesar_du_sham2/'),
              ('tiktok', 'تيك توك', 'https://www.tiktok.com/@cesaralcham'), ('map', 'الخريطة', 'https://www.google.com/maps?cid=9304963512715322872'),
              ('whatsapp', 'واتساب', 'https://wa.me/213541737888'), ('site', 'الموقع', SITE)]

def folio(n, label, dark=False):
    return f'<div class="folio{" dk" if dark else ""}"><span class="fn">{n:02d}</span><span class="fl">{e(label)}</span><span class="fs">cesar-alcham.com</span></div>'

def veins():
    rnd = random.Random(11); out = []
    def vein(x0, y0, x1, y1, w, o):
        pts = [(x0, y0)] + [(x0 + (x1 - x0) * i / 7 + rnd.uniform(-9, 9), y0 + (y1 - y0) * i / 7 + rnd.uniform(-7, 7)) for i in range(1, 7)] + [(x1, y1)]
        d = f'M{pts[0][0]:.1f},{pts[0][1]:.1f} ' + ' '.join(f'Q{(a[0]+b[0])/2+rnd.uniform(-4,4):.1f},{(a[1]+b[1])/2+rnd.uniform(-4,4):.1f} {b[0]:.1f},{b[1]:.1f}' for a, b in zip(pts, pts[1:]))
        return f'<path d="{d}" stroke="#C9A06A" stroke-width="{w}" fill="none" opacity="{o}"/>'
    for v in [(-10,40,120,-5,.35,.35),(-5,120,215,60,.25,.28),(30,300,215,180,.4,.3),(-10,230,90,300,.25,.25),(140,0,215,110,.3,.3),(60,90,150,140,.18,.22),(-10,170,70,210,.2,.22),(120,250,215,280,.2,.25)]:
        out.append(vein(*v))
    return ''.join(out)

def build_html(kind):
    folder = PRINT_DIR if kind == 'print' else LIGHT_DIR
    src = lambda info: 'file://' + os.path.join(folder, info['key'] + '.jpg')
    one = lambda url, ar, yf=0.4: (lambda i: fit_file(i, folder, ar, yf) if i else '')(IMG.get((url, False)))
    pages_sec = []; toc = []; pno = 4
    for i, s in enumerate(SECTIONS, 1):
        ph = photos_of(s['photos'], s.get('enhance'))
        if not ph: continue
        toc.append((i, s.get('ar'), s.get('fr'), pno))
        hero, a, b, rest = ph[0], (ph[1] if len(ph) > 1 else None), (ph[2] if len(ph) > 2 else None), ph[3:]
        pages_sec.append(f'''
<section class="page opener"><div class="frame"></div>
  <div class="op-head"><div class="op-num">{i:02d}</div><h2 class="op-ar">{e(s.get('ar'))}</h2><div class="op-fr">{e(s.get('fr'))}</div><p class="op-intro">{e(s.get('intro'))}</p></div>
  <div class="op-media">{opener_media(src, hero, a, b)}</div>{folio(pno, s.get('ar'), True)}</section>''')
        pno += 1
        if rest:
            n = len(rest); per = -(-n // -(-n // 9))  # صفحات بالتساوي، 9 صور بالكتير بكل صفحة
            for c in range(0, n, per):
                chunk = rest[c:c + per]
                boxes, bh = justify(chunk, 178.0, 222.0)
                cells = ''.join(box(src(it), *bx) for it, bx in zip(chunk, boxes))
                link = s.get('link') or ''
                more = f'<div class="g-more">المزيد من الصور على الموقع: <bdi dir="ltr">cesar-alcham.com{e(link)}</bdi></div>' if link else ''
                pages_sec.append(f'''
<section class="page gallery"><div class="g-head"><span class="g-ar">{e(s.get('ar'))}</span><span class="g-fr">{e(s.get('fr'))}</span></div>
  <div class="jwrap"><div class="jgrid" style="height:{bh:.2f}mm">{cells}</div></div>{more}{folio(pno, s.get('ar'))}</section>''')
                pno += 1
    extra_toc = []; colors_page = ''
    if D.get('showColors', True) and D.get('colors'):
        extra_toc.append(('ألوان الحجر والرخام', 'Couleurs de pierre', pno)); rows = ''
        for c in D['colors']:
            its = photos_of(c.get('photos', []), False)
            if not its: continue
            CW = 174 - 52 - 7; g = 3.0; hh = min(66.0, (CW - g * (len(its) - 1)) / sum(x['w'] / x['h'] for x in its)); x = 0; cells = ''
            for it in its:
                w_ = hh * it['w'] / it['h']; cells += box(src(it), x, 0, w_, hh); x += w_ + g
            rows += f'<div class="crow"><div class="ctext"><h3>{e(c.get("ar"))}</h3><div class="cfr">{e(c.get("fr"))}</div><p>{e(c.get("text"))}</p></div><div class="cimgs" style="height:{hh:.2f}mm">{cells}</div></div>'
        colors_page = f'''<section class="page plain"><div class="p-head"><h2>ألوان الحجر والرخام</h2><div class="p-fr">Nos couleurs de pierre et de marbre</div>
  <p class="p-lead">نشتغل بثلاثة ألوان رئيسية. كل لون له طابعه، ونساعدك تختار الأنسب لمكانك وللإضاءة فيه.</p></div>{rows}{folio(pno, 'ألوان الحجر والرخام')}</section>'''
        pno += 1
    extra_toc.append(('كيف نشتغل', 'Notre méthode', pno))
    STEPS = [('المعاينة', 'ترسل لنا صور المكان والقياسات على واتساب، أو نأتي للمعاينة.'),
             ('السعر التقريبي', 'نرسل لك سعراً تقريبياً حسب الصور والقياسات.'),
             ('التصميم', 'نجهّز رسماً بالقياسات قبل التنفيذ لتوافق عليه، ثم عرض سعر رسمي (Devis) بكل التفاصيل.'),
             ('القص والنحت', 'يُقصّ الحجر ويُنحت في معملنا حسب الرسم، بآلات القص والنحت CNC.'),
             ('التركيب والتسليم', 'فريقنا يركّب العمل في الموقع ويسلّمه جاهزاً، في كل ولايات الجزائر.')]
    steps = ''.join(f'<li><span class="sn">{k}</span><div><h4>{e(t)}</h4><p>{e(d)}</p></div></li>' for k, (t, d) in enumerate(STEPS, 1))
    process = f'''<section class="page dark process"><div class="frame"></div><div class="p-head lt"><h2>كيف نشتغل</h2><div class="p-fr">Notre méthode, de la mesure à la pose</div></div>
  <ol class="steps">{steps}</ol><div class="facts">
  <div><h5>ما الذي يحدد السعر؟</h5><p>نوع الحجر ولونه، والقياسات والسماكة، وكمية النحت والتفاصيل. لذلك نعطي سعراً لكل عمل بعد رؤية الصور والقياسات.</p></div>
  <div><h5>طرق الدفع</h5><p>نقداً، أو عبر البريد، أو بتحويل بنكي. ونوضّح في عرض السعر هل يشمل النقل والتركيب.</p></div></div>{folio(pno, 'كيف نشتغل', True)}</section>'''
    qr_path = os.path.join(OUT, 'qr-links.svg')
    segno.make(SITE + '/links/', error='h').save(qr_path, scale=10, border=0, dark='#2E1C10', light=None)
    icons_row = ''.join(f'<a class="ci" href="{u}"><span class="cc">{icon(k)}</span><span class="cl">{e(n)}</span></a>' for k, n, u in CARD_ICONS)
    logo = 'file://' + os.path.join(ROOT, 'img', 'katalog', 'logo-cream.jpg')
    back = f'''<section class="page back"><div class="frame"></div><div class="bk-top">
    <div class="logo-tile"><img src="{logo}" alt=""></div><h2>تواصل معنا</h2><div class="bk-fr">Contactez-nous</div>
    <a class="phone" href="tel:+213541737888"><bdi dir="ltr">0541 73 78 88</bdi></a>
    <div class="addr">36 الطريق الوطني، دالي ابراهيم، الجزائر العاصمة<br><span dir="ltr">36 Route Nationale, Dely Ibrahim, Alger</span></div>
    <div class="hours">من السبت إلى الخميس 9:00 – 17:00، الجمعة مغلق</div></div>
  <div class="one-qr"><a class="qbig" href="{SITE}/links/"><img src="file://{qr_path}" alt=""></a><div class="scan">امسح الرمز</div><div class="scan-fr">Scannez-moi</div>
    <div class="icons-row">{icons_row}</div>
    <a class="rev" href="https://g.page/r/CfglXtcD3yGBEBM/review">{icon("review")}<span>قيّم تجربتك معنا على Google</span></a></div>
  <div class="bk-foot">نصنع ونركّب في جميع ولايات الجزائر</div></section>'''
    toc_rows = ''.join(f'<li><span class="tn">{n:02d}</span><span class="ta">{e(a)}</span><span class="tf">{e(f)}</span><span class="tp">{p:02d}</span></li>' for n, a, f, p in toc)
    toc_rows += ''.join(f'<li class="x"><span class="tn"></span><span class="ta">{e(a)}</span><span class="tf">{e(f)}</span><span class="tp">{p:02d}</span></li>' for a, f, p in extra_toc)
    index = f'<section class="page plain index"><div class="p-head"><h2>المحتوى</h2><div class="p-fr">Sommaire</div></div><ol class="toc">{toc_rows}</ol>{folio(3, "المحتوى")}</section>'
    about_img = one(D.get('about', {}).get('url', '/img/katalog/showroom.jpg'), 80 / 182, 0.3)
    about = f'''<section class="page plain about"><div class="ab-grid"><div class="ab-text"><div class="p-fr">À propos</div>
  <h2>حجر طبيعي يُنحت ويُركَّب بأيدينا</h2>
  <p>قيصر الشام للحجر والرخام شركة جزائرية متخصصة في أعمال الحجر والرخام الطبيعي: تغليف الواجهات، والشمينه، والنوافير والسبالات، والأعمدة والدرابزين، والتابلوهات الأرضية، والجدران واللوحات المنحوتة بالـ CNC.</p>
  <p>نصمّم كل قطعة على قياس مكانها، ونقصّها وننحتها في معملنا، ثم يركّبها فريقنا في الموقع. هذا الكتالوج مختارات من أعمالنا المنفّذة، وفي موقعنا صور أكثر لكل قسم.</p>
  <ul class="ab-facts"><li><b>العنوان</b><span>36 الطريق الوطني، دالي ابراهيم، الجزائر العاصمة</span></li><li><b>الأوقات</b><span>من السبت إلى الخميس، 9:00 – 17:00</span></li>
  <li><b>التصنيع</b><span>في معملنا، بآلات القص والنحت CNC</span></li><li><b>التركيب</b><span>في جميع ولايات الجزائر</span></li></ul></div>
  <div class="ab-img"><div class="arch tall"><img src="{about_img}" alt="">{arch_mask(80, 182, '#FBF6EE', '#B8864E')}</div></div></div>{folio(2, 'من نحن')}</section>'''
    cover_img = one(D.get('cover', {}).get('url', '/img/katalog/cover-arch.jpg'), 104 / 132, 0.18)
    year = D.get('year') or datetime.date.today().year
    cover = f'''<section class="page cover2"><svg class="marble" viewBox="0 0 210 297" preserveAspectRatio="none"><rect width="210" height="297" fill="#FBF6EE"/>{veins()}</svg>
  <div class="rules top"></div><div class="rules bottom"></div><div class="cv2"><div class="cv2-id"><img class="cv2-logo" src="{logo}" alt="">
  <div class="cv2-info"><b>{e(CO['name'])}</b><span>{e(CO['address'])}</span><bdi dir="ltr">{e(CO['phone'])}</bdi></div>
  <div class="cv2-qr"><img src="file://{QR_SVG}" alt=""><i>امسح الرمز</i></div></div>
  <div class="cv2-arch"><img src="{cover_img}" alt="">{arch_mask(104, 132, '#FBF6EE', '#B8864E')}</div><div class="cv2-cat">{e(D.get('title') or 'كتالوج الأعمال')}</div>
  <div class="cv2-fr">Catalogue des réalisations {year}</div><div class="cv2-list">واجهات، شمينه، نوافير وسبالات، أعمدة ودرابزين، نحت CNC</div></div>
  <div class="cv2-foot"><bdi dir="ltr">0541 73 78 88</bdi><span class="sep"></span><bdi dir="ltr">cesar-alcham.com</bdi><span class="sep"></span><span>دالي ابراهيم، الجزائر</span></div></section>'''
    css = open(os.path.join(HERE, 'style.css'), encoding='utf-8').read().replace('FONTDIR', 'file://' + os.path.join(ROOT, 'fonts'))
    doc = f'<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>{css}</style></head><body>{cover}{about}{index}{"".join(pages_sec)}{colors_page}{process}{back}</body></html>'
    p = os.path.join(OUT, f'catalog-{kind}.html'); open(p, 'w', encoding='utf-8').write(doc)
    return p, pno + 1

async def render(pairs):
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--allow-file-access-from-files'])
        for html_path, pdf_path in pairs:
            pg = await b.new_page()
            await pg.goto('file://' + html_path, wait_until='networkidle', timeout=180000)
            await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(800)
            await pg.pdf(path=pdf_path, width='210mm', height='297mm', print_background=True, prefer_css_page_size=True)
            await pg.close()
        await b.close()

h_print, npages = build_html('print'); h_light, _ = build_html('light')
pdf_light, pdf_print = os.path.join(OUT, 'catalogue.pdf'), os.path.join(OUT, 'catalogue-print.pdf')
if not args.no_pdf:
    exe = os.environ.get('CHROME_PATH')
    asyncio.run(render([(h_light, pdf_light), (h_print, pdf_print)]))
    print('PDF:', os.path.getsize(pdf_light) // 1024, 'KB /', os.path.getsize(pdf_print) // 1024, 'KB')

# ---------- صفحة /katalog/ على الموقع ----------
def web_page():
    WEB_QR = f'<span class="qrm"><img src="/katalog/qr.svg" alt="" width="64" height="64" loading="lazy"><b>{PHONE_RAW}</b></span>' if QR_ON else ''
    secs = ''
    for i, s in enumerate(SECTIONS, 1):
        ph = photos_of(s['photos'], s.get('enhance'))
        if not ph: continue
        figs = ''.join(f'<figure><img src="/katalog/img/{p["key"]}.webp" width="{p["w"]}" height="{p["h"]}" loading="lazy" decoding="async" alt="{e(s.get("ar"))} — قيصر الشام للحجر والرخام">{WEB_QR}</figure>' for p in ph)
        more = f'<a class="more" href="{e(s.get("link"))}">كل صور القسم</a>' if s.get('link') else ''
        secs += f'<section class="ks" id="{e(s.get("id"))}"><header><span class="n">{i:02d}</span><h2>{e(s.get("ar"))}</h2><span class="fr" lang="fr">{e(s.get("fr"))}</span></header><p>{e(s.get("intro"))}</p><div class="kg">{figs}</div>{more}</section>'
    nav = ''.join(f'<a href="#{e(s.get("id"))}">{e(s.get("ar"))}</a>' for s in SECTIONS)
    size = round(os.path.getsize(pdf_light) / 1048576, 1) if os.path.exists(pdf_light) else ''
    return f'''<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>كتالوج الأعمال | قيصر الشام للحجر والرخام</title>
<meta name="description" content="كتالوج أعمال قيصر الشام للحجر والرخام: واجهات حجر، شمينه رخام، نوافير وسبالات، أعمدة ودرابزين ونحت CNC. تصفّح الصور أو حمّل الكتالوج PDF. دالي ابراهيم، الجزائر — 0541737888">
<link rel="canonical" href="{SITE}/katalog/"><meta property="og:title" content="كتالوج الأعمال — قيصر الشام للحجر والرخام"><meta property="og:image" content="{SITE}/img/katalog/cover-arch.jpg"><meta property="og:url" content="{SITE}/katalog/">
<link rel="icon" href="/favicon-32x32.png"><link rel="stylesheet" href="/fonts/cairo.css">
<style>
:root{{--stone:#2E1C10;--ink:#3B2414;--bronze:#B8864E;--bronze-lt:#D9B98C;--cream:#FBF6EE;--sand:#F5ECDD;--line:#E6D6BC}}
*{{box-sizing:border-box}}body{{margin:0;font-family:Cairo,Tahoma,sans-serif;background:var(--cream);color:var(--ink)}}
.top{{background:var(--stone);color:var(--cream);padding:14px 18px;display:flex;align-items:center;gap:12px}}.top a{{color:var(--bronze-lt);text-decoration:none;font-weight:700}}
.top img{{width:44px;height:44px;border-radius:6px}}.top .sp{{flex:1}}
.hero{{max-width:1000px;margin:0 auto;padding:34px 18px 10px;text-align:center}}
.hero h1{{font-size:34px;margin:0;color:var(--stone)}}.hero .fr{{color:var(--bronze);letter-spacing:.5px}}
.hero p{{max-width:640px;margin:12px auto 18px;line-height:1.9;color:#5b4330}}
.dl{{display:inline-flex;gap:10px;align-items:center;background:var(--bronze);color:#fff;text-decoration:none;font-weight:800;padding:12px 22px;border-radius:999px;font-size:17px}}
.dl small{{font-weight:500;opacity:.85}}
.toc{{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:1000px;margin:18px auto 6px;padding:0 18px}}
.toc a{{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 12px;text-decoration:none;color:var(--ink);font-size:14px}}
.ks{{max-width:1100px;margin:0 auto;padding:30px 18px 10px;border-top:1px solid var(--line)}}
.ks header{{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}}.ks .n{{color:var(--bronze);font-weight:300;font-size:26px}}
.ks h2{{margin:0;font-size:24px;color:var(--stone)}}.ks .fr{{color:var(--bronze);font-size:13px}}.ks p{{line-height:1.9;color:#5b4330;max-width:720px}}
.kg{{columns:3 260px;column-gap:10px}}.kg figure{{margin:0 0 10px;break-inside:avoid}}.kg img{{width:100%;height:auto;display:block;background:var(--sand)}}
.more{{display:inline-block;margin:6px 0 10px;color:var(--bronze);font-weight:700}}
.end{{text-align:center;padding:30px 18px 50px}}
.top{{position:sticky;top:0;z-index:20}}.top .lg{{width:52px;height:52px;border-radius:50%;background:#fff;padding:4px;border:1px solid var(--bronze-lt)}}
.top .co{{display:flex;flex-direction:column;line-height:1.35;min-width:0}}.top .co b{{font-size:16px;color:var(--bronze-lt)}}.top .co span{{font-size:12px;opacity:.85}}.top .co .ph{{font-size:13px;font-weight:800;color:#fff}}
.top .qr img{{display:block;background:#FFFDF8;padding:3px;border-radius:6px;border:1px solid var(--bronze-lt)}}
.top .dl-top{{padding:9px 18px;font-size:14px;white-space:nowrap;background:linear-gradient(180deg,#D9A867,#B8864E);color:#2E1C10!important;font-weight:800;opacity:1}}
.dlbar{{position:sticky;bottom:0;z-index:20;text-align:center;padding:10px;background:rgba(46,28,16,.94)}}.dlbar .dl{{padding:9px 20px;font-size:15px}}
.kg figure{{position:relative}}.qrm{{position:absolute;left:3%;bottom:3%;width:17%;min-width:44px;max-width:84px;display:flex;flex-direction:column;align-items:center;background:#FFFDF8;border:1px solid #D4AF37;border-radius:7px;padding:4px;direction:ltr}}
.qrm img{{width:100%;height:auto;aspect-ratio:1;display:block;background:none}}.qrm b{{font:800 9px/1.2 Cairo,Tahoma,sans-serif;color:#8A5A1E;margin-top:2px}}
@media (max-width:640px){{.top .co span{{display:none}}.top .qr{{display:none}}.dl-top{{padding:7px 12px}}}}
</style></head><body>
<div class="top"><a href="/"><img class="lg" src="/img/katalog/logo.jpg" alt="قيصر الشام"></a><div class="co"><b>{e(CO['name'])}</b><span>{e(CO['address'])}</span><a class="ph" href="tel:+{PHONE_RAW.lstrip('0') and '213' + PHONE_RAW.lstrip('0')}" dir="ltr">{e(CO['phone'])}</a></div><span class="sp"></span><a class="qr" href="/links/"><img src="/katalog/qr.svg" alt="امسح الرمز" width="52" height="52"></a>{'<a class="dl dl-top" href="/catalogue.pdf" download>⬇ حمّل الكتالوج</a>' if DL_TOP else ''}</div>
<div class="hero"><h1>كتالوج الأعمال</h1><div class="fr" lang="fr">Catalogue des réalisations</div>
<p>مختارات من أعمالنا المنفّذة في الحجر والرخام الطبيعي، من الواجهات إلى الشمينه والنوافير والسبالات والنحت بالـ CNC. تصفّح الصور هنا أو حمّل الكتالوج كاملاً.</p>
<a class="dl" href="/catalogue.pdf" download>⬇ حمّل الكتالوج PDF{f" <small>{size} ميغا</small>" if size else ""}</a></div>
<nav class="toc">{nav}</nav>{secs}
{'<div class="end"><a class="dl" href="/catalogue.pdf" download>⬇ حمّل الكتالوج PDF</a></div><div class="dlbar"><a class="dl" href="/catalogue.pdf" download>⬇ حمّل الكتالوج PDF</a></div>' if DL_BOTTOM else ''}
</body></html>'''

os.makedirs(os.path.join(ROOT, 'katalog'), exist_ok=True)
open(os.path.join(ROOT, 'katalog', 'index.html'), 'w', encoding='utf-8').write(web_page())
meta = {'publishedAt': datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None).replace(microsecond=0).isoformat() + 'Z', 'pages': npages,
        'photos': sum(len(photos_of(s['photos'], s.get('enhance'))) for s in SECTIONS),
        'sizeLight': os.path.getsize(pdf_light) if os.path.exists(pdf_light) else 0,
        'sizePrint': os.path.getsize(pdf_print) if os.path.exists(pdf_print) else 0,
        'failed': [u for (u, _), v in IMG.items() if not v]}
json.dump(meta, open(os.path.join(ROOT, 'data', 'catalog-meta.json'), 'w'), ensure_ascii=False, indent=1)
print('تم:', meta)
