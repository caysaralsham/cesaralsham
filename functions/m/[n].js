// رابط قصير لكل موديل: cesar-alcham.com/m/1039 — صفحة خفيفة بصورة العمل واسمه وزر واتساب،
// ومعها وسوم og حتى تظهر بطاقة بالصورة والاسم داخل محادثة واتساب. البيانات من data/search.json (يبنيه tools/build-seo.mjs).
import '../../js/wa-msg.js';
const SITE = 'https://cesar-alcham.com', WA = '213541737888';
const GAL = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/basel-7b29b\.firebasestorage\.app\/o\/gallery%2F([^?]+)\?alt=media/;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = u => u.startsWith('/') ? SITE + u : u;
// رابط الصورة على موقعنا (‎/s/…) بدل رابط التخزين الطويل
const short = u => { const m = u.match(GAL); if (!m) return abs(u); const n = decodeURIComponent(m[1]); return /^[\w.\-\/]+\.(jpe?g|png|webp)$/i.test(n) ? SITE + '/s/' + n : u; };
// واتساب يتجاهل صور البطاقة الكبيرة: الأصلية إن كانت خفيفة، وإلا المصغّرة
async function cardImg(w) {
  const src = w.p[0];
  if (src.startsWith('/')) return abs(src);
  try { const r = await fetch(src, { method: 'HEAD', signal: AbortSignal.timeout(2500) }); const n = Number(r.headers.get('content-length')); if (r.ok && n && n < 550e3) return short(src); } catch (e) {}
  return abs(w.t || src);
}

export async function onRequestGet({ params, request, env }) {
  const n = Number(params.n), url = new URL(request.url), fr = url.searchParams.get('l') === 'fr';
  if (!/^[0-9]{1,6}$/.test(String(params.n))) return Response.redirect(url.origin + '/works', 302);
  let d = null;
  try { const r = await env.ASSETS.fetch(new URL('/data/search.json', url)); if (r.ok) d = await r.json(); } catch (e) {}
  const w = d && d.w.find(x => x.n === n);
  // عمل جديد لم يدخل الفهرس بعد: صفحة الأعمال تقرأه مباشرة وتفتحه
  if (!w) return new Response(null, { status: 302, headers: { location: '/works?m=' + n, 'cache-control': 'no-store' } });
  const c = d.c[w.c] || {}, name = (fr ? w.f : w.a) || w.a || c.ar, cat = (fr ? c.fr : c.ar) || c.ar, catUrl = (fr ? '/fr/' : '/') + c.slug;
  const L = fr ? { ask: 'Demander le prix sur WhatsApp', call: 'Appeler', all: 'Voir toutes nos réalisations : ', brand: 'Cesar Al Cham — marbre et pierre', desc: 'Fabrication sur mesure et pose dans les 69 wilayas. Dely Ibrahim, Alger : 0541 73 78 88', ph: 'Photo ' }
    : { ask: 'اطلب السعر على واتساب', call: 'اتصل', all: 'كل أعمالنا في قسم ', brand: 'قيصر الشام للحجر والرخام', desc: 'تصنيع حسب الطلب وتركيب في 69 ولاية. دالي إبراهيم، الجزائر: 0541737888', ph: 'صورة ' };
  const self = SITE + '/m/' + n + (fr ? '?l=fr' : ''), og = await cardImg(w), wa = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(globalThis.waPriceMsg(name, '', fr));
  const html = `<!DOCTYPE html>
<html lang="${fr ? 'fr' : 'ar'}" dir="${fr ? 'ltr' : 'rtl'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)} | ${esc(L.brand)}</title><meta name="description" content="${esc(L.desc)}"><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}${catUrl}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(L.brand)}"><meta property="og:title" content="${esc(name)}"><meta property="og:description" content="${esc(L.desc)}"><meta property="og:url" content="${esc(self)}"><meta property="og:image" content="${esc(og)}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"><link rel="stylesheet" href="/fonts/cairo.css?v=1">
<style>*{box-sizing:border-box}body{margin:0;font-family:Cairo,Tahoma,Arial,sans-serif;background:#FBF6EE;color:#2E1C10;line-height:1.6}img{display:block;max-width:100%}
header{background:#3B2414}header a{display:flex;align-items:center;gap:12px;max-width:760px;margin:0 auto;padding:10px 16px;color:#D9B98C;font-weight:900;font-size:18px;text-decoration:none}header img{width:46px;height:46px;border-radius:50%;object-fit:cover;background:#fff}
main{max-width:760px;margin:0 auto;padding-bottom:32px}main>img{width:100%;height:auto;max-height:86vh;object-fit:contain;background:#EFE3CF;margin-bottom:6px}
.t{padding:16px 16px 18px}h1{margin:0 0 4px;font-size:22px;line-height:1.45;font-weight:900}.t p{margin:0 0 16px;color:#6F5642;font-size:14px}
.b{display:flex;gap:10px}.b a{display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:12px;font-weight:800;font-size:15.5px;text-decoration:none;padding:8px 16px}.wa{flex:1;background:#16774A;color:#fff}.ph{border:1.5px solid #9A6A3A;color:#6E4524}
.b a:focus-visible,.all:focus-visible{outline:3px solid #9A6A3A;outline-offset:2px}.all{display:block;padding:18px 16px;color:#6E4524;font-weight:800;text-align:center}</style></head>
<body><header><a href="${fr ? '/fr/' : '/'}"><img src="/img/site/243fa7c39e4b.jpg" alt="" width="46" height="46">${esc(L.brand)}</a></header>
<main><img src="${esc(w.p[0])}" alt="${esc(name)}" fetchpriority="high">
<div class="t"><h1>${esc(name)}</h1><p>${esc(L.desc)}</p><div class="b"><a class="wa" href="${esc(wa)}" target="_blank" rel="nofollow noopener">${L.ask}</a><a class="ph" href="tel:0541737888">${L.call}</a></div></div>
${w.p.slice(1).map((p, i) => `<img src="${esc(p)}" alt="${esc(name)} — ${L.ph}${i + 2}" loading="lazy">`).join('\n')}
<a class="all" href="${esc(catUrl)}">${esc(L.all + cat)}</a></main><script src="/js/wa-count.js" defer></script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' } });
}
