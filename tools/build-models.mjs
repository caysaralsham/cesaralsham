// صفحة مستقلة لكل موديل (ألبوم) — تجربة أولى محدودة. تُستدعى من build-seo.mjs ولا تلمس الصفحات الأخرى.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PILOT_MAX = 30;      // سقف التجربة
const MIN_PICS = 3;        // أقل عدد صور للموديل
const PILOT_CATS = /شمين|مدفأ|جرن|جرون/;

export function buildModels(c) {
  const {ROOT, SITE, WA, PHONE, esc, abs, th, imgUrl, albums, byCat, cats, slugs, splitName, altOf, wr, live} = c;
  const file = 'tools/model-slugs.json';
  const fp = path.join(ROOT, file);
  const saved = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : {};
  const keyOf = it => (it.grp || it.id) + '|' + String(it.category || '').trim();
  const out = [];
  const taken = new Set(Object.keys(saved));

  // موديلات مؤهلة: ألبوم فيه عدد صور كافٍ، من أقسام التجربة
  const eligible = [];
  for (const cat of cats) {
    if (!PILOT_CATS.test(splitName(cat).ar)) continue;
    for (const e of albums(byCat.get(cat))) {
      const pics = e.pics.map(it => ({it, src: imgUrl(it)})).filter(x => x.src);
      if (pics.length >= MIN_PICS) eligible.push({cat, key: keyOf(e.it), pics, cover: e.it});
    }
  }
  // الموديلات المحفوظة أولاً (ثبات الروابط)، ثم الأحدث حتى السقف
  const chosen = eligible.filter(m => taken.has(m.key));
  for (const m of eligible) if (chosen.length < PILOT_MAX && !taken.has(m.key)) chosen.push(m);

  for (const m of chosen) {
    const catSlug = slugs[m.cat].replace(/^a3mal-/, '');
    if (!saved[m.key]) saved[m.key] = `${catSlug}/${catSlug}-${crypto.createHash('sha1').update(m.key).digest('hex').slice(0, 6)}`;
    const rel = saved[m.key], url = `/a3mal/${rel}`, {ar} = splitName(m.cat);
    const it = m.cover;
    const name = (it.title && splitName(it.title).ar) || ar;
    const pics = m.pics, n = pics.length;
    const specs = [['القسم', ar], ['المقاس', it.size], ['اللون', it.color], ['النوع', it.type]].filter(([, v]) => v);
    const title = `${name} | ${ar} في الجزائر | قيصر الشام`.slice(0, 70);
    const desc = `${name}: ${n} صور حقيقية لعمل منجز من ${ar}${it.size ? '، المقاس ' + it.size : ''}. تصميم حسب الطلب وتركيب في 69 ولاية، معرض دالي إبراهيم: 0541737888`;
    const waLink = `https://wa.me/${WA}?text=${encodeURIComponent('السلام عليكم، أريد معرفة سعر هذا العمل: ' + name + '\n' + SITE + url)}`;
    const catUrl = `${SITE}/${slugs[m.cat]}`;
    const related = byCat.get(m.cat).filter(x => keyOf(x) !== m.key);
    const rel4 = albums(related).slice(0, 4).map(e => ({e, src: imgUrl(e.it)})).filter(x => x.src);
    const schema = [{
      '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url: SITE + url, inLanguage: 'ar',
      isPartOf: {'@type': 'WebSite', name: 'قيصر الشام للحجر والرخام', url: SITE},
      mainEntity: {'@type': 'ImageGallery', name, image: pics.map(p => ({'@type': 'ImageObject', contentUrl: abs(p.src), name}))}
    }, {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        {'@type': 'ListItem', position: 1, name: 'الرئيسية', item: SITE + '/'},
        {'@type': 'ListItem', position: 2, name: 'أعمالنا', item: SITE + '/works'},
        {'@type': 'ListItem', position: 3, name: ar, item: catUrl},
        {'@type': 'ListItem', position: 4, name, item: SITE + url}]
    }];
    const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${url}"><meta property="og:image" content="${esc(abs(pics[0].src))}"><meta property="og:locale" content="ar_DZ">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"><link rel="shortcut icon" href="/favicon.ico">
<link rel="preload" href="/fonts/cairo-arabic.woff2?v=1" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/fonts/cairo.css?v=1">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
<style>
:root{--cream:#FBF6EE;--ink:#3B2414;--gold:#9A6A3A;--gold-deep:#6E4524;--line:#E6D6BC;--dim:#5b4636}
*{box-sizing:border-box}body{margin:0;font-family:'Cairo',Tahoma,sans-serif;color:var(--ink);background:var(--cream);line-height:1.8}
a{color:var(--gold-deep);text-decoration:none}img{max-width:100%;display:block}
header{background:var(--ink)}.hi{max-width:1200px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.hi a{color:#fff;font-weight:700;font-size:14px}.hi .b{font-weight:900;font-size:20px;color:#D9B98C}.hi nav{display:flex;gap:18px;flex-wrap:wrap}
.wrap{max-width:1200px;margin:0 auto;padding:0 20px}.crumbs{font-size:14px;color:var(--dim);padding:18px 0 0}
.main{display:flex;flex-wrap:wrap;gap:44px;padding:22px 0 48px;align-items:flex-start}
.gal{flex:1 1 560px;min-width:0}.big{background:#EFE3CF;border:1px solid var(--line);aspect-ratio:4/3;overflow:hidden}.big img{width:100%;height:100%;object-fit:cover}
.th{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:10px;margin-top:12px}.th button{padding:0;border:0;background:#EFE3CF;aspect-ratio:1;cursor:pointer;overflow:hidden;opacity:.72}.th button[aria-current=true]{opacity:1;outline:3px solid var(--gold-deep);outline-offset:2px}.th img{width:100%;height:100%;object-fit:cover}
.info{flex:1 1 380px;min-width:0}h1{font-size:clamp(26px,4vw,36px);font-weight:900;line-height:1.4;margin:0 0 12px}
.info p{margin:0 0 18px;max-width:62ch;font-size:16.5px}
dl{margin:0 0 22px;border-top:2px solid var(--ink)}dl div{display:flex;justify-content:space-between;gap:16px;padding:11px 0;border-bottom:1px solid var(--line)}dt{font-weight:600;color:var(--gold-deep)}dd{margin:0}
.btns{display:flex;gap:12px;flex-wrap:wrap}.btns a{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;font-weight:800}.wa{background:var(--gold-deep);color:#FBF6EE}.ph{border:1.5px solid var(--gold-deep)}
.rel{border-top:1px solid var(--line);padding:6px 0 40px}.rel h2{font-size:24px;margin:26px 0 18px}.rg{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:22px}
.rg a{color:var(--ink);font-weight:700}.rg .im{aspect-ratio:4/3;background:#EFE3CF;overflow:hidden;margin-bottom:8px}.rg img{width:100%;height:100%;object-fit:cover}
footer{background:var(--ink);color:#C9B08F;text-align:center;padding:22px;font-size:14px}
a:focus-visible,button:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
</style>
</head>
<body>
<header><div class="hi"><a class="b" href="/">قيصر الشام للحجر والرخام</a><nav><a href="/">الرئيسية</a><a href="/works">أعمالنا</a><a href="/taghlif-wajihat-hajar">تغليف الواجهات</a><a href="/katalog/">الكتالوج</a><a href="/#contact">تواصل معنا</a></nav></div></header>
<main class="wrap">
<div class="crumbs"><a href="/">الرئيسية</a> › <a href="/works">أعمالنا</a> › <a href="/${slugs[m.cat]}">${esc(ar)}</a> › <span>${esc(name)}</span></div>
<div class="main">
<section class="gal" aria-label="صور الموديل">
<div class="big"><img id="big" src="${esc(pics[0].src)}" alt="${esc(altOf(pics[0].it, m.cat))}" width="1200" height="900" fetchpriority="high"></div>
<div class="th">${pics.map((p, i) => `<button type="button" data-i="${i}" aria-label="عرض الصورة ${i + 1}"${i === 0 ? ' aria-current="true"' : ''}><img src="${esc(th(p.src))}" alt="" loading="lazy" width="200" height="200"></button>`).join('')}</div>
</section>
<section class="info">
<h1>${esc(name)}</h1>
<p>عمل منجز من ${esc(ar)} في قيصر الشام للحجر والرخام، نعرضه هنا بـ${n} صور حقيقية. نصنع مثله حسب مقاسك وتصميمك، ونركّبه في جميع ولايات الجزائر.</p>
<dl>${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}<div><dt>التنفيذ</dt><dd>تصنيع وتركيب حسب الطلب</dd></div></dl>
<div class="btns"><a class="wa" href="${esc(waLink)}" rel="nofollow noopener" target="_blank">اطلب سعر هذا الموديل على واتساب</a><a class="ph" href="tel:${PHONE}">اتصل: <bdi dir="ltr">0541 73 78 88</bdi></a></div>
<p style="font-size:14px;color:var(--dim);margin-top:14px">معرضنا في دالي إبراهيم يعمل من السبت إلى الخميس، من 9:00 إلى 17:00.</p>
</section>
</div>
${rel4.length ? `<section class="rel"><h2>موديلات أخرى من ${esc(ar)}</h2><div class="rg">${rel4.map(({e, src}) => { const nm = (e.it.title && splitName(e.it.title).ar) || ar; const k = keyOf(e.it); const r = saved[k]; const href = r ? `/a3mal/${r}` : `/${slugs[m.cat]}`; return `<a href="${href}"><div class="im"><img src="${esc(th(src))}" alt="${esc(altOf(e.it, m.cat))}" loading="lazy" width="600" height="450"></div>${esc(nm)}</a>`; }).join('')}</div></section>` : ''}
</main>
<footer>قيصر الشام للحجر والرخام — دالي إبراهيم، الجزائر العاصمة</footer>
<script>(function(){var P=${JSON.stringify(pics.map(p => [p.src, altOf(p.it, m.cat)]))},b=document.getElementById('big'),bs=document.querySelectorAll('.th button');bs.forEach(function(x){x.addEventListener('click',function(){var i=+x.dataset.i;b.src=P[i][0];b.alt=P[i][1];bs.forEach(function(y){y.removeAttribute('aria-current')});x.setAttribute('aria-current','true')})})})();</script>
</body>
</html>
`;
    wr(`a3mal/${rel}.html`, html);
    live.add(`a3mal/${rel}.html`);
    out.push({url: SITE + url, imgs: pics.slice(0, 20).map(p => ({src: p.src, title: name})), last: Math.max(0, ...pics.map(p => p.it.createdAt || 0))});
  }
  fs.writeFileSync(fp, JSON.stringify(saved, null, 1) + '\n');
  return out;
}
