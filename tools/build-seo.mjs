// يبني صفحات ثابتة لكل قسم من أعمالنا + يحدّث works.html و index.html و sitemap.xml
// بيشتغل كل يوم من GitHub Actions، وبيقرأ الأعمال من Firestore (قراءة عامة).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {areaServed, HOURS} from './wilayas.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://cesar-alcham.com';
const PROJECT = 'basel-7b29b';
const COL = 'cesar_website';
const PHONE = '0541737888', WA = '213541737888';
const MOCK = process.env.SEO_MOCK;
const PROJECTS_BASE = 700; // عدد المشاريع قبل ما يبلّش العدّ التلقائي من ميراكوس // ملف تجربة محلي بدل Firestore

const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wr = (f, s) => { if (typeof s === 'string') s = s.replace(/مدفأة/g, 'شمينه'); if (typeof s === 'string' && s.includes('class="brand"') && !s.includes('brand-lux.css') && s.includes('</head>')) s = s.replace('</head>', '<link rel="stylesheet" href="/css/brand-lux.css?v=1">\n</head>'); const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), {recursive:true}); if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== s) { fs.writeFileSync(p, s); console.log('wrote', f); } };
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

// ---------- Firestore ----------
function val(v){
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)]));
  return null;
}
async function loadDocs(){
  if (MOCK) return JSON.parse(fs.readFileSync(MOCK, 'utf8'));
  const key = (rd('works.html').match(/apiKey:\s*"([^"]+)"/) || [])[1];
  const docs = {}; let token = '';
  do {
    const u = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COL}?pageSize=50${key ? '&key=' + key : ''}${token ? '&pageToken=' + token : ''}`;
    const r = await fetch(u); if (!r.ok) throw new Error('Firestore ' + r.status + ' ' + await r.text());
    const j = await r.json();
    for (const d of j.documents || []) docs[d.name.split('/').pop()] = Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, val(x)]));
    token = j.nextPageToken || '';
  } while (token);
  return docs;
}

// ---------- helpers ----------
const TR = {'ا':'a','أ':'a','إ':'i','آ':'a','ب':'b','ت':'t','ث':'th','ج':'j','ح':'h','خ':'kh','د':'d','ذ':'dh','ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','ة':'a','و':'w','ي':'y','ى':'a','ئ':'e','ؤ':'o','ء':''};
const WORDS = [['شمين','cheminee'],['مدفأ','cheminee'],['جرن','vasque'],['جرون','vasque'],['مغسل','lavabo'],['نافور','fontaine'],['نوافير','fontaine'],['شلال','cascade'],['واجه','facade'],['تابلو','tableau'],['عمود','colonne'],['أعمد','colonne'],['سبال','sabala'],['درج','escalier'],['نافذ','fenetre'],['شباك','fenetre'],['مدخل','entree'],['باب','porte'],['كورنيش','corniche'],['حمام','hammam'],['أرض','sol'],['حائط','mural'],['حيط','mural'],['نحت','sculpture'],['منحوت','sculpte'],['رخام','marbre'],['حجر','pierre'],['طاول','table'],['مطبخ','cuisine'],['موزاييك','mosaique']];
function slugify(name){
  const [ar, fr] = String(name).split('|').map(x => x.trim());
  let base = fr || '';
  if (!base && ar) { const hits = []; for (const w of ar.split(/\s+/)) { const m = WORDS.find(([k]) => w.includes(k)); if (m && !hits.includes(m[1])) hits.push(m[1]); } base = hits.join('-'); }
  base = base || ar || 'works';
  base = base.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  base = [...base].map(c => TR[c] ?? c).join('');
  base = base.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
  return base || 'works';
}
// أسماء أقسام تحتاج اسم عرض أوضح لغوغل (القسم نفسه ورابطه ما بيتغيروا)
const NAME_FIX = {'منوع': {ar: 'أعمال رخام وحجر متنوعة', fr: 'Réalisations diverses en marbre et pierre'}};
const splitName = c => { const raw = String(c).replace(/\*\*/g, '').trim(); if (NAME_FIX[raw]) return {...NAME_FIX[raw]}; const [ar, fr] = raw.split('|').map(x => x.trim()); return {ar: ar || raw, fr: fr ? fr.charAt(0).toUpperCase() + fr.slice(1) : ''}; };

// قسم «قطع جاهزة للتسليم» بالصفحة الرئيسية الفرنسية (الصفحة الكاملة: fr/pret.html)
const READY_FR = "<style>\n.rd{--rd-ink:#3B2414;--rd-bronze:#B8864E;--rd-bronze-lt:#D9B98C;--rd-cream:#FBF6EE;--rd-sand:#F5ECDD;--rd-wa:#1F8F55;font-family:'Cairo','Tajawal',sans-serif;color:var(--rd-ink)}\n.rd-head{max-width:760px;margin:0 auto;padding:28px 18px 8px;text-align:center}\n.rd-head h1,.rd-head h2{font-size:clamp(24px,3.6vw,36px);font-weight:900;line-height:1.35;margin:0 0 10px;color:var(--rd-ink)}\n.rd-head p{margin:0 auto;max-width:62ch;color:#5b4636;font-size:16px;line-height:1.9}\n.rd-note{display:inline-flex;align-items:center;gap:8px;margin-top:14px;padding:8px 16px;border:1px solid var(--rd-bronze-lt);border-radius:999px;background:var(--rd-sand);font-weight:700;font-size:14px;color:#6E4524}\n.rd-note svg{width:18px;height:18px;flex-shrink:0;color:var(--rd-wa)}\n.rd-grid{list-style:none;margin:22px auto 0;padding:0 16px;max-width:1200px;display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:22px}\n.rd-item{background:#fff;border:1px solid #EADCC6;border-radius:14px;overflow:hidden;display:flex;flex-direction:column}\n.rd-ph{display:block;aspect-ratio:4/5;background:var(--rd-sand);overflow:hidden}\n.rd-ph img{width:100%;height:100%;object-fit:cover;display:block}\n.rd-bd{padding:14px 16px 16px;display:flex;flex-direction:column;gap:4px;flex:1}\n.rd-bd h3{margin:0;font-size:16.5px;font-weight:800;line-height:1.5}\n.rd-bd p{margin:0 0 10px;font-size:13.5px;color:#7a6452}\n.rd-btn{margin-top:auto;display:flex;align-items:center;justify-content:center;gap:8px;background:var(--rd-wa);color:#fff!important;font-weight:800;font-size:14.5px;padding:11px 14px;border-radius:10px;text-decoration:none}\n.rd-btn svg{width:18px;height:18px;flex-shrink:0}.rd-btn{white-space:nowrap}.rd-note b{white-space:nowrap;direction:ltr;unicode-bidi:isolate}\n.rd-btn:hover{background:#18764A}\n.rd-btn:focus-visible,.rd-ph:focus-visible,.rd-more:focus-visible{outline:3px solid var(--rd-bronze);outline-offset:3px}\n.rd-foot{max-width:760px;margin:26px auto 36px;padding:0 18px;text-align:center;font-size:15px;line-height:1.9;color:#5b4636}\n.rd-more{display:inline-block;margin-top:18px;padding:13px 26px;border-radius:12px;background:var(--rd-ink);color:#fff!important;font-weight:800;text-decoration:none}\n.rd-more:hover{background:#2A190D}\n.rd-video{max-width:860px;margin:26px auto 0;padding:0 16px}\n.rd-video iframe{width:100%;aspect-ratio:16/9;border:0;border-radius:14px;background:#000}\n@media (max-width:560px){.rd-grid{grid-template-columns:1fr 1fr;gap:12px;padding:0 12px}.rd-bd{padding:10px 10px 12px}.rd-bd h3{font-size:14px}.rd-bd p{font-size:12px}.rd-btn{font-size:12.5px;padding:9px 6px;gap:5px}.rd-btn svg{width:15px;height:15px}}\n</style><section class=\"sec rd\" id=\"pret\" style=\"text-align:center\"><style>#pret .rd-grid{max-width:1040px}</style><div class=\"rd-head\"><h2>Pièces disponibles immédiatement</h2><p>Cheminées, fontaines et fontaines murales en marbre naturel, prêtes à livrer sans délai de fabrication.</p></div><ul class=\"rd-grid\"><li class=\"rd-item\"><a class=\"rd-ph\" href=\"/img/ads/2026-11-pret/pret-01.jpg\" target=\"_blank\" rel=\"noopener\" aria-label=\"Cheminée en marbre blanc sculptée de roses\"><img src=\"/img/ads/2026-11-pret/pret-01-720.webp\" alt=\"Cheminée en marbre blanc sculptée de roses - Cesar Al Cham, Dely Ibrahim\" width=\"720\" height=\"900\" loading=\"lazy\" decoding=\"async\"></a><div class=\"rd-bd\"><h3>Cheminée en marbre blanc sculptée de roses</h3><p>Marbre blanc naturel, sculpture CNC</p><a class=\"rd-btn\" href=\"https://wa.me/213541737888?text=Bonjour%2C%20je%20souhaite%20le%20prix%20et%20les%20dimensions%20de%20cette%20pi%C3%A8ce%20disponible%20%3A%20Chemin%C3%A9e%20en%20marbre%20blanc%20sculpt%C3%A9e%20de%20roses%0Ahttps%3A//cesar-alcham.com/img/ads/2026-11-pret/pret-01.jpg\" target=\"_blank\" rel=\"noopener\"><svg viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.42 13.98c-.23.64-1.33 1.23-1.84 1.3-.47.07-1.06.1-1.71-.11-.39-.12-.9-.29-1.55-.57-2.73-1.18-4.51-3.92-4.65-4.1-.13-.18-1.11-1.48-1.11-2.82 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34h.52c.17 0 .39-.06.61.47.23.55.78 1.89.85 2.03.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.07.18-.27.36-.23.61-.14.25.09 1.59.75 1.86.89.27.14.45.2.52.32.07.11.07.66-.16 1.3z\"/></svg>Prix sur WhatsApp</a></div></li><li class=\"rd-item\"><a class=\"rd-ph\" href=\"/img/ads/2026-11-pret/pret-02.jpg\" target=\"_blank\" rel=\"noopener\" aria-label=\"Cheminée en marbre crème, motif coquille\"><img src=\"/img/ads/2026-11-pret/pret-02-720.webp\" alt=\"Cheminée en marbre crème, motif coquille - Cesar Al Cham, Dely Ibrahim\" width=\"720\" height=\"900\" loading=\"lazy\" decoding=\"async\"></a><div class=\"rd-bd\"><h3>Cheminée en marbre crème, motif coquille</h3><p>Marbre crème, foyer électrique intégré</p><a class=\"rd-btn\" href=\"https://wa.me/213541737888?text=Bonjour%2C%20je%20souhaite%20le%20prix%20et%20les%20dimensions%20de%20cette%20pi%C3%A8ce%20disponible%20%3A%20Chemin%C3%A9e%20en%20marbre%20cr%C3%A8me%2C%20motif%20coquille%0Ahttps%3A//cesar-alcham.com/img/ads/2026-11-pret/pret-02.jpg\" target=\"_blank\" rel=\"noopener\"><svg viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.42 13.98c-.23.64-1.33 1.23-1.84 1.3-.47.07-1.06.1-1.71-.11-.39-.12-.9-.29-1.55-.57-2.73-1.18-4.51-3.92-4.65-4.1-.13-.18-1.11-1.48-1.11-2.82 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34h.52c.17 0 .39-.06.61.47.23.55.78 1.89.85 2.03.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.07.18-.27.36-.23.61-.14.25.09 1.59.75 1.86.89.27.14.45.2.52.32.07.11.07.66-.16 1.3z\"/></svg>Prix sur WhatsApp</a></div></li><li class=\"rd-item\"><a class=\"rd-ph\" href=\"/img/ads/2026-11-pret/pret-03.jpg\" target=\"_blank\" rel=\"noopener\" aria-label=\"Cheminée en marbre blanc à cadre étagé\"><img src=\"/img/ads/2026-11-pret/pret-03-720.webp\" alt=\"Cheminée en marbre blanc à cadre étagé - Cesar Al Cham, Dely Ibrahim\" width=\"720\" height=\"900\" loading=\"lazy\" decoding=\"async\"></a><div class=\"rd-bd\"><h3>Cheminée en marbre blanc à cadre étagé</h3><p>Ligne sobre, marbre blanc veiné gris</p><a class=\"rd-btn\" href=\"https://wa.me/213541737888?text=Bonjour%2C%20je%20souhaite%20le%20prix%20et%20les%20dimensions%20de%20cette%20pi%C3%A8ce%20disponible%20%3A%20Chemin%C3%A9e%20en%20marbre%20blanc%20%C3%A0%20cadre%20%C3%A9tag%C3%A9%0Ahttps%3A//cesar-alcham.com/img/ads/2026-11-pret/pret-03.jpg\" target=\"_blank\" rel=\"noopener\"><svg viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.42 13.98c-.23.64-1.33 1.23-1.84 1.3-.47.07-1.06.1-1.71-.11-.39-.12-.9-.29-1.55-.57-2.73-1.18-4.51-3.92-4.65-4.1-.13-.18-1.11-1.48-1.11-2.82 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34h.52c.17 0 .39-.06.61.47.23.55.78 1.89.85 2.03.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.07.18-.27.36-.23.61-.14.25.09 1.59.75 1.86.89.27.14.45.2.52.32.07.11.07.66-.16 1.3z\"/></svg>Prix sur WhatsApp</a></div></li><li class=\"rd-item\"><a class=\"rd-ph\" href=\"/img/ads/2026-11-pret/pret-04.jpg\" target=\"_blank\" rel=\"noopener\" aria-label=\"Table ronde en travertin, pied boule\"><img src=\"/img/ads/2026-11-pret/pret-04-720.webp\" alt=\"Table ronde en travertin, pied boule - Cesar Al Cham, Dely Ibrahim\" width=\"720\" height=\"900\" loading=\"lazy\" decoding=\"async\"></a><div class=\"rd-bd\"><h3>Table ronde en travertin, pied boule</h3><p>Travertin naturel</p><a class=\"rd-btn\" href=\"https://wa.me/213541737888?text=Bonjour%2C%20je%20souhaite%20le%20prix%20et%20les%20dimensions%20de%20cette%20pi%C3%A8ce%20disponible%20%3A%20Table%20ronde%20en%20travertin%2C%20pied%20boule%0Ahttps%3A//cesar-alcham.com/img/ads/2026-11-pret/pret-04.jpg\" target=\"_blank\" rel=\"noopener\"><svg viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.42 13.98c-.23.64-1.33 1.23-1.84 1.3-.47.07-1.06.1-1.71-.11-.39-.12-.9-.29-1.55-.57-2.73-1.18-4.51-3.92-4.65-4.1-.13-.18-1.11-1.48-1.11-2.82 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34h.52c.17 0 .39-.06.61.47.23.55.78 1.89.85 2.03.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.07.18-.27.36-.23.61-.14.25.09 1.59.75 1.86.89.27.14.45.2.52.32.07.11.07.66-.16 1.3z\"/></svg>Prix sur WhatsApp</a></div></li></ul><div class=\"rd-foot\" style=\"margin-bottom:0\"><a class=\"rd-more\" href=\"/fr/pret\">Voir toutes les pièces disponibles</a></div></section>";

// صور مخزّنة كـ data: بتتحول لملفات حقيقية، لـ Google وللسرعة
function imgUrl(it){
  const s = String(it.img || '');
  if (/^https?:\/\//.test(s)) return s;
  const m = s.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/);
  if (!m) return '';
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const h = crypto.createHash('sha1').update(m[2]).digest('hex').slice(0, 16);
  const rel = `img/works/${h}.${ext}`, p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, Buffer.from(m[2], 'base64')); console.log('wrote', rel); }
  return '/' + rel;
}
const abs = u => u.startsWith('/') ? SITE + u : u;
const waPrice = (name, link) => `https://wa.me/${WA}?text=${encodeURIComponent('السلام عليكم، أريد معرفة سعر هذا العمل: ' + name + '\n' + link)}`;
const altOf = (it, cat) => it.aiAltAr ? `${it.aiAltAr} - قيصر الشام للحجر والرخام` : `${(it.title && splitName(it.title).ar) || splitName(cat).ar} - قيصر الشام للحجر والرخام${splitName(cat).fr ? ' - ' + splitName(cat).fr : ''}`;

function inject(html, name, content){
  const a = `<!--SEO:${name}-->`, b = `<!--/SEO:${name}-->`;
  const i = html.indexOf(a), j = html.indexOf(b);
  if (i < 0 || j < 0) throw new Error('marker missing ' + name);
  return html.slice(0, i + a.length) + content + html.slice(j);
}

// الصفحة العربية بتعرض الجزء العربي بس من وصف الواجهة (نفس arOnly بـ js/home-app.js)
const arOnly = t => typeof t === 'string' ? t.trim().split(/\s+(?=[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’ ,\-]{15,})/)[0].trim() : t;

// ---------- page template ----------
function catPage(cat, slug, list, cats, slugs, settings){
  const {ar, fr} = splitName(cat);
  const nW = albums(list).length;
  const title = `${ar} حسب الطلب في الجزائر | قيصر الشام`.length <= 60 ? `${ar} حسب الطلب في الجزائر | قيصر الشام` : `${ar} في الجزائر | قيصر الشام`; // قصير حتى لا يقصّه غوغل
  const desc = `${ar}${/رخام|حجر/.test(ar) ? '' : ' بالرخام والحجر الطبيعي'} حسب مقاساتك: ${nW > 1 ? `صور حقيقية لـ ${nW} من أعمالنا، ` : ''}رسم قبل التنفيذ وتركيب في 69 ولاية. معرض دالي إبراهيم: 0541737888`;
  const imgs = list.map(it => ({it, src: imgUrl(it)})).filter(x => x.src);
  const ogImg = imgs[0] ? abs(imgs[0].src) : SITE + '/img/site/og-card.jpg';
  const social = ['facebook','instagram','tiktok','youtube'].map(k => settings[k]).filter(Boolean);
  const schema = [{
    '@context':'https://schema.org','@type':'CollectionPage',name:title,description:desc,url:`${SITE}/${slug}`,inLanguage:'ar',
    isPartOf:{'@type':'WebSite',name:'قيصر الشام للحجر والرخام',url:SITE},
    about:{'@type':'HomeAndConstructionBusiness',name:'قيصر الشام للحجر والرخام',telephone:'+213541737888',url:SITE,sameAs:social,address:{'@type':'PostalAddress',streetAddress:'36 Route Nationale',addressLocality:'دالي إبراهيم',addressRegion:'الجزائر العاصمة',postalCode:'16320',addressCountry:'DZ'},openingHoursSpecification:HOURS,areaServed:areaServed('ar')},
    image: imgs.slice(0, 20).map(x => ({'@type':'ImageObject',contentUrl:abs(x.src),name:x.it.title || ar}))
  },{
    '@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'الرئيسية',item:SITE + '/'},
      {'@type':'ListItem',position:2,name:'أعمالنا',item:SITE + '/works'},
      {'@type':'ListItem',position:3,name:ar,item:`${SITE}/${slug}`}]
  }];
  const others = cats.filter(c => c !== cat).map(c => `<a href="/${slugs[c]}">${esc(splitName(c).ar)}</a>`).join('');
  // عمل بعدة صور (ألبوم) = بطاقة وحدة بصورة الغلاف وعدد الصور، والضغط بيفتح كل صوره
  const cards = albums(list).map(e => e.pics.map(it => ({it, src: imgUrl(it)})).filter(x => x.src)).filter(p => p.length).map(pics => { const {it, src} = pics[0], n = pics.length, name = (it.title && splitName(it.title).ar) || ar; return `
      <figure class="card${n > 1 ? ' alb' : ''}" data-work="${esc(name)}"${n > 1 ? ` data-al="${esc(JSON.stringify(pics.map(p => [p.src, altOf(p.it, cat)])))}"` : ''}><a href="${esc(src)}" class="lb"><img src="${esc(th(src))}" loading="lazy" decoding="async" width="600" height="450" alt="${esc(altOf(it, cat))}">${n > 1 ? `<span class="alb-badge">${ALB_IC}${picsAr(n)}</span>` : ''}</a>
        <figcaption><b>${esc(name)}</b>${[it.size, it.color, it.type].filter(Boolean).length ? `<span>${esc([it.size, it.color, it.type].filter(Boolean).join(' · '))}</span>` : ''}<a class="pb" href="${esc(waPrice(name, abs(src)))}" target="_blank" rel="nofollow noopener">💬 اطلب السعر</a></figcaption></figure>`; }).join('');
  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/${slug}">
<link rel="alternate" hreflang="ar" href="${SITE}/${slug}"><link rel="alternate" hreflang="fr" href="${SITE}/fr/${slug}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/${slug}">
<meta property="og:image" content="${esc(ogImg)}">
<meta property="og:locale" content="ar_DZ">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"><link rel="icon" type="image/png" sizes="48x48" href="/img/site/fav-48.png"><link rel="icon" type="image/png" sizes="96x96" href="/img/site/fav-96.png"><link rel="icon" type="image/png" sizes="192x192" href="/img/site/fav-192.png">
<link rel="shortcut icon" href="/favicon.ico">
<link rel="preload" href="/fonts/cairo-arabic.woff2?v=1" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/fonts/cairo.css?v=1">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
<style>
:root{--ink:#3B2414;--gold:#9A6A3A;--gold-deep:#6E4524;--line:#E6D6BC;--dim:#666;--bg2:#F5ECDD}
*{box-sizing:border-box}body{margin:0;font-family:'Cairo',Tahoma,sans-serif;color:#2E1C10;background:#fff;line-height:1.7}
a{color:inherit;text-decoration:none}img{max-width:100%;display:block}
header{background:#3B2414;position:sticky;top:0;z-index:50}
.hi{max-width:1200px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.brand b{color:var(--gold);font-size:21px;font-weight:900;display:block;line-height:1.2}.brand span{color:#ddd;font-size:12px}
nav{display:flex;gap:18px;flex-wrap:wrap;align-items:center}nav a{color:#fff;font-weight:700;font-size:14px}nav a:hover,nav a.on{color:#D9B98C}nav .lang{border:1.5px solid #D9B98C;border-radius:9px;padding:1px 12px;color:#D9B98C}
.wrap{max-width:1200px;margin:0 auto;padding:0 20px}
.crumbs{font-size:12.5px;color:var(--dim);padding:18px 0 0}.crumbs a{color:var(--gold-deep)}
h1{font-size:clamp(24px,4vw,36px);font-weight:900;margin:8px 0 6px}h1 small{display:block;font-size:.5em;color:var(--gold-deep);font-weight:700}
.intro{color:#333;max-width:860px;font-size:15px}
.cta{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0 26px}.cta a{padding:11px 20px;border-radius:12px;font-weight:800;font-size:14px}
.cta .wa{background:#16774A;color:#fff}.cta .ph{border:1.5px solid var(--gold);color:var(--gold-deep)}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.card{margin:0;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(59,36,20,.06)}
.card img{width:100%;aspect-ratio:4/3;object-fit:cover}.card figcaption{padding:10px 14px;font-size:13.5px}.card figcaption span{display:block;color:var(--dim);font-size:12px}.card figcaption b{display:block}
.others{margin:34px 0;padding:18px;background:var(--bg2);border-radius:16px}.others h2{font-size:17px;margin:0 0 10px}
.others div{display:flex;flex-wrap:wrap;gap:8px}.others a{border:1.5px solid var(--line);background:#fff;padding:7px 14px;border-radius:10px;font-weight:700;font-size:13px}.others a:hover{border-color:var(--gold)}
footer{background:#2A190D;color:#C9B08F;text-align:center;padding:24px;font-size:12.5px;margin-top:30px}footer b{color:var(--gold)}
${ALB_CSS}
.pb{display:inline-flex;margin-top:8px;background:#16774A;color:#fff;font-weight:800;font-size:13px;padding:7px 14px;border-radius:10px}.pb:hover{background:#18744A}
@media(max-width:900px){.grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:520px){.grid{grid-template-columns:1fr}}
</style>
</head>
<body>
<header><div class="hi">
  <a class="brand" href="/" style="display:flex;align-items:center;gap:10px"><img src="/img/site/243fa7c39e4b.jpg" alt="قيصر الشام" width="46" height="46" style="border-radius:6px"><span><b>قيصر الشام</b><span>للحجر والرخام</span></span></a>
  <nav><a href="/">الرئيسية</a><a href="/works" class="on">أعمالنا</a><a href="/taghlif-wajihat-hajar">تغليف الواجهات</a><a href="/videos">معرض الفيديو</a><a href="/katalog/">الكتالوج</a><a href="/#contact">تواصل معنا</a><a href="tel:${PHONE}" dir="ltr">0541 73 78 88</a><a href="/fr/${slug}" hreflang="fr" lang="fr" class="lang" title="Version française">FR</a></nav>
</div></header>
<main class="wrap">
  <div class="crumbs"><a href="/">الرئيسية</a> › <a href="/works">أعمالنا</a> › ${esc(ar)}</div>
  <h1>${esc(ar)} في الجزائر</h1>
  <p class="intro">في قيصر الشام للحجر والرخام نصمّم ${esc(ar)} من الحجر والرخام الطبيعي ونصنعها ونركّبها حسب المقاس والتصميم الذي يناسب منزلك أو مشروعك. نعرض هنا مجموعة من أعمالنا المنجزة في هذا القسم (${imgs.length} صورة). مقرّنا في دالي إبراهيم بالجزائر العاصمة، ونخدم جميع الولايات.</p>
  <div class="cta"><a class="wa" href="https://wa.me/${WA}?text=${encodeURIComponent('السلام عليكم، أودّ الاستفسار عن ' + ar)}" rel="nofollow">اطلب عرض سعر على واتساب</a><a class="ph" href="tel:${PHONE}">اتصل: <bdi dir="ltr">0541 73 78 88</bdi></a></div>
  <section class="grid">${cards || '<p>ستُضاف الصور قريبًا.</p>'}
  </section>
  <section class="others"><h2>أقسام أخرى من أعمالنا</h2><div><a href="/works">جميع الأعمال</a>${others}</div></section>
</main>
<footer><style>.gr-box{max-width:620px;margin:0 auto 16px;text-align:center}.gr-msg{margin:0 0 12px;font-size:13.5px;line-height:1.85;opacity:.92}.gr-btn{display:inline-flex;align-items:center;gap:10px;background:linear-gradient(135deg,#8A5A30,#5E3A1E);color:#fff!important;border:1px solid #C9A06A;padding:6px 8px;padding-inline-end:18px;border-radius:999px;font-weight:800;font-size:14.5px;line-height:1.2;text-decoration:none!important;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.22);transition:transform .2s,box-shadow .2s,border-color .2s}.gr-btn:hover,.gr-btn:focus-visible{transform:translateY(-1px);border-color:#E6C48F;box-shadow:0 8px 20px rgba(0,0,0,.3)}.gr-btn:focus-visible{outline:2px solid #E6C48F;outline-offset:3px}.gr-g{width:30px;height:30px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0}.gr-g svg{display:block}.gr-star{color:#F4C152;font-size:16px;line-height:1}@media(max-width:380px){.gr-btn{font-size:13.5px;white-space:normal}}</style><div class="gr-box" data-gr lang="ar" dir="rtl"><p class="gr-msg" data-gr-msg>يسعدنا معرفة رأيكم في تجربتكم مع قيصر الشام للحجر والرخام. تقييمكم يساعدنا على تطوير خدماتنا. شكراً لثقتكم بنا.</p><a class="gr-btn" href="https://g.page/r/CfglXtcD3yGBEBM/review" target="_blank" rel="noopener" data-gr-btn lang="ar" dir="rtl" aria-label="قيّم تجربتك معنا على Google — يفتح في نافذة جديدة"><span class="gr-g"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg></span><span class="gr-t">قيّم تجربتك معنا على Google</span><span class="gr-star" aria-hidden="true">★</span></a></div><p class="flinks" style="margin:0 0 12px;line-height:2.2"><a href="/kayfa-nahsib-assir" style="color:#D9B98C">كيف نحسب السعر</a> · <a href="/alwan" style="color:#D9B98C">ألوان الرخام</a> · <a href="/manatiq-amalina" style="color:#D9B98C">مناطق عملنا</a> · <a href="/rukham-aljazair-alasima" style="color:#D9B98C">الرخام في الجزائر العاصمة</a> · <a href="/maqalat/" style="color:#D9B98C">مقالات</a> · <a href="/catalogue.pdf" style="color:#D9B98C">تحميل الكتالوج PDF</a></p><b>قيصر الشام للحجر والرخام</b> — دالي إبراهيم، الجزائر — <bdi dir="ltr">0541 73 78 88</bdi></footer>
${lbScript('💬 اطلب السعر على واتساب', 'السلام عليكم، أريد معرفة سعر هذا العمل: ')}
<script src="/js/album.js" defer></script><script src="/js/my-back.js" defer></script><script src="/js/wa-count.js" defer></script><script src="/js/gads.js" defer></script><script src="/js/review-cta.js" defer></script>
</body>
</html>
`;
}

// ---------- main ----------
const docs = await loadDocs();
const settings = (docs.main && docs.main.settings) || {};
let items = [];
for (const [id, d] of Object.entries(docs)) if (id.startsWith('items_')) items = items.concat(d.items || []);
{ const seen = new Set(); items = items.filter(it => it && it.id && !seen.has(it.id) && seen.add(it.id)); } // صورة إلها نسختين بمقطعين: منعرض أول نسخة بس، متل لوحة التحكم (قبل كانت تطلع مرتين وتخرب الألبوم)
{ const hid = new Set(((docs.site_hidden && docs.site_hidden.items) || []).map(x => x && x.id)); items = items.filter(it => !hid.has(it.id)); } // الصور المكررة المخفية
items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
// ---------- صور مصغّرة WebP (أخف بكثير من JPG الأصلي، للبطاقات بس — الصورة الكاملة بتضل الأصلية) ----------
const THUMB_DIR = 'img/w';
const thumbs = new Map();
const thumbKey = u => crypto.createHash('sha1').update(String(u).split('?')[0]).digest('hex').slice(0, 16);
async function makeThumbs(list){
  let sharp = null;
  try { sharp = (await import('sharp')).default; } catch { console.log('sharp مش مثبّت — الصفحات بتستعمل الصور الأصلية'); }
  const urls = [...new Set(list.map(imgUrl).filter(u => /^https:\/\/firebasestorage\.googleapis\.com\//.test(u)))];
  const dir = path.join(ROOT, THUMB_DIR); fs.mkdirSync(dir, {recursive: true});
  const want = new Set(), todo = [];
  for (const u of urls) { const f = thumbKey(u) + '.webp'; want.add(f); if (fs.existsSync(path.join(dir, f))) thumbs.set(u, '/' + THUMB_DIR + '/' + f); else if (sharp) todo.push([u, f]); }
  let made = 0, failed = 0;
  const worker = async () => { while (todo.length) { const [u, f] = todo.shift();
    try { const r = await fetch(u, {signal: AbortSignal.timeout(30000)}); if (!r.ok) throw new Error('HTTP ' + r.status);
      const out = await sharp(Buffer.from(await r.arrayBuffer()), {failOn: 'none'}).rotate().resize({width: 640, withoutEnlargement: true}).webp({quality: 72}).toBuffer();
      fs.writeFileSync(path.join(dir, f), out); thumbs.set(u, '/' + THUMB_DIR + '/' + f); made++;
    } catch (e) { failed++; console.log('مصغّرة فشلت:', u.split('?')[0].slice(-40), e.message); } } };
  await Promise.all(Array.from({length: 8}, worker));
  // صور انحذفت من الموقع: مصغّرتها بتنحذف كمان (بس إذا قرينا الأعمال بنجاح)
  if (urls.length) for (const f of fs.readdirSync(dir)) if (f.endsWith('.webp') && !want.has(f)) fs.unlinkSync(path.join(dir, f));
  console.log(`مصغّرات WebP: ${thumbs.size} جاهزة (${made} جديدة، ${failed} فشلت)`);
}
await makeThumbs(items);
const th = u => thumbs.get(u) || u;
const byCat = new Map();
for (const it of items) { const c = String(it.category || '').trim(); if (!c) continue; if (!byCat.has(c)) byCat.set(c, []); byCat.get(c).push(it); }
const sortCat = arr => arr.slice().sort((a, b) => (b.cover ? 1 : 0) - (a.cover ? 1 : 0) || ((a.order ?? 1e9) - (b.order ?? 1e9)) || ((b.createdAt || 0) - (a.createdAt || 0)));
for (const [c, l] of byCat) byCat.set(c, sortCat(l));
// ألبوم العمل: صور نفس القطعة (نفس grp، أو grp = id صورة تانية) بنفس القسم = بطاقة وحدة — نفس منطق js/album.js
const workKey = it => (it.grp || it.id) + '|' + String(it.category || '').trim();
const albums = list => { const out = [], at = new Map();
  for (const it of list) { const k = workKey(it); if (at.has(k)) at.get(k).pics.push(it); else { const e = {it, pics: [it]}; at.set(k, e); out.push(e); } }
  for (const e of out) if (e.pics.length > 1) { e.pics.sort((a, b) => ((a.gi ?? 1e9) - (b.gi ?? 1e9)) || ((a.createdAt || 0) - (b.createdAt || 0))); e.it = e.pics[0]; }
  return out; };
const coverOfWork = it => { const k = workKey(it); return albums(items.filter(x => workKey(x) === k && imgUrl(x)))[0]?.it || it; };
const picsAr = n => n === 2 ? 'صورتان' : n <= 10 ? n + ' صور' : n + ' صورة';
const ALB_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/></svg>';
const ALB_CSS = '.card a.lb{display:block;position:relative}.card.alb{box-shadow:0 6px 0 -3px #fff,0 6px 0 -2px var(--line),0 12px 0 -6px #fff,0 12px 0 -5px var(--line),0 10px 30px rgba(59,36,20,.06);margin-bottom:12px}.alb-badge{position:absolute;top:10px;inset-inline-start:10px;display:inline-flex;align-items:center;gap:6px;background:rgba(59,36,20,.88);color:#F5ECDD;border:1px solid rgba(217,185,140,.7);font-weight:800;font-size:12.5px;line-height:1;padding:6px 10px;border-radius:8px;pointer-events:none}.alb-badge svg{width:14px;height:14px;flex-shrink:0}';
// كود فتح الصور بصفحات الأقسام: ألبوم العمل بيتقلّب بالأسهم أو بالسحب (js/album.js)، وزر السعر بيبعت رابط الصورة المعروضة
const lbScript = (label, waText) => `<script>document.querySelectorAll('a.lb').forEach(a=>a.addEventListener('click',e=>{if(!window.Album)return;e.preventDefault();const f=a.closest('figure');let al=null;try{al=JSON.parse(f.dataset.al||'null')}catch(_){}
const pics=(al||[[a.getAttribute('href'),a.querySelector('img').alt]]).map(p=>({src:p[0],alt:p[1]})),name=f.dataset.work||'',wa=s=>'https://wa.me/${WA}?text='+encodeURIComponent(${JSON.stringify(waText)}+name+'\\n'+new URL(s,location.href).href);
Album.open({pics,cap:name,price:{label:${JSON.stringify(label)},base:wa(pics[0].src),href:wa}})}));</script>`;
const cats = [...byCat.keys()].sort((a, b) => a.localeCompare(b, 'ar'));

// روابط ثابتة: الاسم بيضل نفسه حتى لو تغيّر ترتيب الأقسام
const slugFile = 'tools/seo-slugs.json';
const saved = fs.existsSync(path.join(ROOT, slugFile)) ? JSON.parse(rd(slugFile)) : {};
const slugs = {}, used = new Set(Object.values(saved));
for (const c of cats) {
  if (saved[c]) { slugs[c] = saved[c]; continue; }
  { // قسم انعدّل اسمه: إذا رابطه الطبيعي محجوز لاسم قديم ما عاد موجود، بياخد نفس الرابط
    const s0 = 'a3mal-' + slugify(c), owner = Object.keys(saved).find(k => saved[k] === s0);
    if (owner && !byCat.has(owner) && !Object.values(slugs).includes(s0)) { slugs[c] = s0; continue; }
  }
  let s = 'a3mal-' + slugify(c), n = 2; while (used.has(s)) s = 'a3mal-' + slugify(c) + '-' + n++;
  slugs[c] = s; used.add(s);
}
wr(slugFile, JSON.stringify({...saved, ...slugs}, null, 1) + '\n');

// صفحة لكل قسم
const live = new Set();
for (const c of cats) { wr(slugs[c] + '.html', catPage(c, slugs[c], byCat.get(c), cats, slugs, settings)); live.add(slugs[c] + '.html'); }
// صفحات أقسام انحذفت: بتتحول لتحويل على أعمالنا
for (const s of Object.values(saved)) if (!live.has(s + '.html') && fs.existsSync(path.join(ROOT, s + '.html')))
  wr(s + '.html', `<!DOCTYPE html><html lang="ar"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/works"><meta http-equiv="refresh" content="0; url=/works"><title>أعمالنا</title></head><body><a href="/works">أعمالنا</a></body></html>\n`);

// أيقونات التواصل في الهيدر والفوتر مكتوبة مسبقاً بنفس شكل الكود (js/home-app.js)
// حتى ما يتغير ارتفاع الهيدر لحظة التحميل (Cumulative Layout Shift)
function putSocial(h) {
  const m = rd('js/home-app.js').match(/const SOCIAL_SVG = (\{[\s\S]*?\n\});/);
  let SVG = null; try { SVG = m ? (new Function('return ' + m[1]))() : null; } catch (e) { SVG = null; }
  if (!SVG) return h;
  const links = [
    [settings.whatsapp ? `https://wa.me/${String(settings.whatsapp).replace(/[^0-9]/g, '')}` : '', 'whatsapp', 'واتساب'],
    [settings.facebook, 'facebook', 'فيسبوك'], [settings.instagram, 'instagram', 'انستغرام'],
    [settings.tiktok, 'tiktok', 'تيك توك'], [settings.youtube, 'youtube', 'يوتيوب']
  ].filter(l => l[0]);
  const icons = links.map(([u, k, l]) => `<a href="${esc(u)}" target="_blank" title="${l}">${SVG[k]}</a>`).join('');
  for (const id of ['headerSocial', 'footerSocial'])
    h = h.replace(new RegExp('(<div class="social-icons" id="' + id + '"[^>]*>)[\\s\\S]*?(</div>)'), (x, a, b) => a + icons + b);
  return h;
}

// works.html: صور ثابتة (Google بيشوفها قبل ما تشتغل الصفحة) وروابط الأقسام
// نفس شكل البطاقات والأزرار اللي بيرسمها كود الصفحة بالضبط، حتى ما تنط الصفحة لحظة التحميل (CLS)
const waAsk = name => 'https://wa.me/' + WA + '?text=' + encodeURIComponent('السلام عليكم، أريد معرفة سعر هذا العمل: ' + name);
const shortC = c => String(c).replace(/\*\*/g, '').split('|')[0].trim();
const allCard = (c, i) => { const it = byCat.get(c)[0], src = imgUrl(it); if (!src) return ''; const s = shortC(c);
  return `<div class="card" data-go="${esc(c)}"><a href="/${slugs[c]}" style="display:contents"><div class="img-wrap"><img src="${esc(th(src))}" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy"'} alt="${esc(altOf(it, c))}"></div></a><div class="body"><div class="title">${esc(s)}</div><div class="meta">${byCat.get(c).length} صورة — اضغط لعرضها جميعًا</div><a class="price-btn" data-pi="${i}" href="${esc(waAsk(s))}" target="_blank" rel="noopener">💬 اطلب السعر</a></div></div>`; };
let w = rd('works.html');
w = inject(w, 'GALLERY', cats.map(allCard).join(''));
w = inject(w, 'CATS', cats.map(c => `<li><a href="/${slugs[c]}">${esc(splitName(c).ar)}</a> <span>(${byCat.get(c).length})</span></li>`).join(''));
w = w.replace(/(<div class="filters" id="filters">)[\s\S]*?(<\/div>)/, (x, a, b) => a + `<button class="filter-btn active" data-cat="all">الكل<span class="n">(${items.length})</span></button>` + cats.map(c => `<button class="filter-btn " data-cat="${esc(c)}" title="${esc(c)}">${esc(String(c).split('|')[0].trim())}<span class="n">(${byCat.get(c).length})</span></button>`).join('') + b);
w = putSocial(w);
wr('works.html', w);

// videos.html: الفيديوهات ثابتة بالصفحة
let videos = [];
for (const [id, d] of Object.entries(docs)) if (id.startsWith('videos_')) videos = videos.concat(d.items || []);
videos.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
let v = rd('videos.html');
// بطاقة فيديو: صورة مصغّرة + زر مشاهدة (الفيديو بيفتح بنافذة: js/vplayer.js) — نفس vCard بـ videos.html
const vCardHtml = (x, t, meta, watch, price, cls = '') => `<div class="card vcard${cls}"><button type="button" class="vthumb" data-vsrc="${esc(x.url)}" data-vtitle="${esc(t)}"${x.poster ? ` data-vposter="${esc(x.poster)}"` : ''} aria-label="${esc(watch.replace(/^▶\s*/, '') + ': ' + t)}"><video src="${esc(x.url)}#t=0.5" preload="none" muted playsinline${x.poster ? ` poster="${esc(x.poster)}"` : ' data-lazy'} title="${esc(t)}"></video><span class="vplay" aria-hidden="true"></span></button><div class="body b"><div class="title" title="${esc(t)}">${esc(t)}</div><div class="meta">${esc(meta)}</div><div class="vact"><button type="button" class="vwatch" data-vsrc="${esc(x.url)}" data-vtitle="${esc(t)}"${x.poster ? ` data-vposter="${esc(x.poster)}"` : ''}>${watch}</button>${price}</div></div></div>`;
const vNameAr = x => (x.title && splitName(x.title).ar) || splitName(x.category || '').ar || 'فيديو من أعمالنا';
v = inject(v, 'VIDEOS', videos.filter(x => /^https?:\/\//.test(x.url || '')).slice(0, 8).map(x => vCardHtml(x, vNameAr(x), splitName(x.category || '').ar, '▶ مشاهدة الفيديو', `<button type="button" class="price-btn" data-vp="${esc(vNameAr(x))}">💬 اطلب السعر</button>`)).join('') || '<div class="empty-state">جاري تحميل الفيديوهات...</div>');
const vSchema = videos.filter(x => x.poster && /^https?:\/\//.test(x.url || '')).slice(0, 60).map(x => ({'@type':'VideoObject', name: (x.title && splitName(x.title).ar) || splitName(x.category || '').ar || 'فيديو من أعمال قيصر الشام', description: `${(x.title && splitName(x.title).ar) || splitName(x.category || '').ar || 'فيديو'} — من أعمال قيصر الشام للحجر والرخام، الجزائر`, thumbnailUrl: x.poster, contentUrl: x.url, uploadDate: new Date(x.createdAt || Date.now()).toISOString()}));
v = inject(v, 'VSCHEMA', vSchema.length ? `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':vSchema})}</script>` : '');
{ const vc = [...new Set(videos.map(x => String(x.category || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const n = c => videos.filter(x => String(x.category || '').trim() === c).length;
  v = v.replace(/(<div class="filters" id="filters">)[\s\S]*?(<\/div>)/, (x, a, b) => a + (vc.length ? `<button class="filter-btn active" data-cat="all">الكل<span class="n">(${videos.length})</span></button>` + vc.map(c => `<button class="filter-btn " data-cat="${esc(c)}" title="${esc(c)}">${esc(c.split('|')[0].trim())}<span class="n">(${n(c)})</span></button>`).join('') : '') + b); }
v = putSocial(v);
wr('videos.html', v);

// index.html: صورتين من كل قسم ثابتين
let h = rd('index.html');
const faq = ((docs.site_faq && docs.site_faq.items) || []).filter(x => x && x.q && x.a);
if (faq.length) {
  h = inject(h, 'FAQ', faq.map(x => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a).replace(/\n/g, '<br>')}</p></details>`).join('\n  '));
  h = inject(h, 'FAQSCHEMA', `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(x => ({'@type':'Question',name:x.q,acceptedAnswer:{'@type':'Answer',text:x.a}}))}).replace(/</g,'\\u003c')}</script>`);
}
// «أحدث أعمالنا»: آخر 6 أعمال حقيقية (نفس ترتيب js/home-app.js) — والضغط بيفتح صفحة القسم بصوره
const shortT = t => String(t || '').replace(/\*\*/g, '').split('|')[0].trim();
// نفس العمل ممكن يكون محفوظ مرتين (نفس ملف الصورة) — بيبين مرة وحدة بس
const _seen6 = new Set(), imgKey = u => String(u || '').split('?')[0];
const latest6 = items.filter(it => String(it.category || '').trim() && imgUrl(it)).map(coverOfWork).filter(it => { const k = imgKey(imgUrl(it)), w = 'w:' + workKey(it); if (_seen6.has(k) || _seen6.has(w)) return false; _seen6.add(k); _seen6.add(w); return true; }).slice(0, 6);
h = inject(h, 'SHOWCASE', latest6.map(it => { const c = String(it.category || '').trim(), src = imgUrl(it), t = shortT(it.title) || splitName(c).ar;
  return `<a href="/${slugs[c]}" class="sc-item"><img src="${esc(th(src))}" loading="lazy" decoding="async" width="600" height="450" alt="${esc(altOf(it, c))}"><span><b>${esc(t)}</b>${t !== splitName(c).ar ? `<small>${esc(splitName(c).ar)}</small>` : ''}</span></a>`; }).join(''));
// نص الواجهة نفسه الموجود في الإعدادات: حتى ما يعيد الكود كتابته بعد تحميل Firebase
// (إعادة الكتابة كانت تؤخر "ظهور المحتوى الرئيسي" في قياس Google)
const setHeroText = (html, id, txt) => (typeof txt === 'string' && txt.trim())
  ? html.replace(new RegExp('(<(?:span|p|h1)[^>]*\\sid="' + id + '"[^>]*>)[^<]*(</)'), (m, a, b) => a + esc(txt) + b)
  : html;
h = setHeroText(h, 'heroTitleMain', settings.heroTitleMain);
h = setHeroText(h, 'heroTitleAccent', settings.heroTitleAccent);
h = setHeroText(h, 'heroSubtitle', arOnly(settings.heroSubtitle));
h = putSocial(h);
h = inject(h, 'CATLINKS', cats.map(c => `<a href="/${slugs[c]}">${esc(splitName(c).ar)}</a>`).join(''));
// ---------- «قبل وبعد» بالصفحة الرئيسية (من لوحة الموقع: مستند before_after) — مخفي إذا ما في أعمال ----------
const baPairs = ((docs.before_after && docs.before_after.pairs) || []).filter(p => p && p.before && p.after).slice(0, 6);
const BA_CSS = `<style>.basec{max-width:1100px;margin:0 auto;padding:40px 20px 10px;text-align:center}.basec h2{font-size:clamp(22px,3.4vw,32px);font-weight:900;margin:0 0 6px}.basec>p{margin:0 auto 22px;color:#6F5642;max-width:60ch}
.bagrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:22px}.bafig{margin:0;text-align:start}.bafig figcaption{font-weight:800;padding:8px 2px 0}
.ba{position:relative;overflow:hidden;border-radius:16px;aspect-ratio:4/3;background:#F5ECDD;--p:50%;touch-action:pan-y;user-select:none}
.ba img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.ba .bb{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--p)) 0 0)}
.ba .bl{position:absolute;top:0;bottom:0;left:var(--p);width:3px;margin-left:-1.5px;background:#fff;box-shadow:0 0 8px rgba(0,0,0,.4);pointer-events:none}
.ba .bl::after{content:"";position:absolute;top:50%;left:50%;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.35);
 background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%233B2414' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 7l-5 5 5 5M15 7l5 5-5 5'/%3E%3C/svg%3E");background-size:22px;background-repeat:no-repeat;background-position:center}
.ba input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}
.ba input:focus-visible~.bl{background:#D9B98C}
.ba .tg{position:absolute;bottom:10px;padding:3px 12px;border-radius:999px;background:rgba(42,25,13,.72);color:#fff;font-size:13px;font-weight:800;pointer-events:none}.ba .t1{left:10px}.ba .t2{right:10px}</style>`;
const BA_JS = `<script>document.querySelectorAll('.ba input').forEach(r=>r.addEventListener('input',()=>r.parentElement.style.setProperty('--p',r.value+'%')));</script>`;
function baHtml(lang){
  if (!baPairs.length) return '';
  const fr = lang === 'fr', B = fr ? 'Avant' : 'قبل', A = fr ? 'Après' : 'بعد';
  const figs = baPairs.map(p => `<figure class="bafig"><div class="ba" dir="ltr"><img src="${esc(p.after)}" alt="${esc((p.title || '') + ' — ' + A)}" loading="lazy"><div class="bb"><img src="${esc(p.before)}" alt="${esc((p.title || '') + ' — ' + B)}" loading="lazy"></div><span class="bl"></span><span class="tg t1">${B}</span><span class="tg t2">${A}</span><input type="range" min="0" max="100" value="50" aria-label="${fr ? 'Comparer avant et après' : 'قارن قبل وبعد'}"></div>${p.title ? `<figcaption>${esc(p.title)}</figcaption>` : ''}</figure>`).join('');
  return `${BA_CSS}<section class="basec" id="${fr ? 'avant-apres' : 'qabl-baad'}"><h2>${fr ? 'Avant et après' : 'قبل وبعد'}</h2><p>${fr ? 'Faites glisser pour voir le même lieu avant et après nos travaux.' : 'اسحب الخط لترى نفس المكان قبل شغلنا وبعده.'}</p><div class="bagrid">${figs}</div></section>${BA_JS}`;
}
h = inject(h, 'BEFOREAFTER', baHtml('ar'));
// «مشروع منجز»: الرقم الأساسي اللي كان بالموقع + كل وصل/فاتورة خلص تنفيذها ببرنامجي ميراكوس (المعرض والمعمل بيكتبوا العدد بـ site_stats)
{ const st = docs.site_stats || {}; const done = (+st.done_main || 0) + (+st.done_factory || 0);
  h = inject(h, 'PROJECTS', '+' + (PROJECTS_BASE + done)); }
wr('index.html', h);

// ================= النسخة الفرنسية /fr =================
const REVIEW_URL = 'https://www.google.com/maps?cid=9304963512715322872';
// رابط كتابة التقييم المباشر (من Google Business Profile — نفس الشركة: قيصر الشام للحجر والرخام 2)
const REVIEW_WRITE_URL = 'https://g.page/r/CfglXtcD3yGBEBM/review';
const G_LOGO = '<svg class="g-logo" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const frOf = c => splitName(c).fr || (slugs[c] ? (t => t.charAt(0).toUpperCase() + t.slice(1))(slugs[c].replace(/^a3mal-/, '').replace(/-/g, ' ')) : splitName(c).ar);
const frTitle = (it, c) => (it.title && splitName(it.title).fr) || frOf(c);
const waFr = t => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
const reviews = ((docs.site_reviews && docs.site_reviews.items) || []).filter(r => r && r.text);
// أيقونات التواصل (نفس رسوم js/home-app.js) — للهيدر الفرنسي
function socialIcons(lang){
  const m = rd('js/home-app.js').match(/const SOCIAL_SVG = (\{[\s\S]*?\n\});/);
  let SVG = null; try { SVG = m ? (new Function('return ' + m[1]))() : null; } catch (e) { SVG = null; }
  if (!SVG) return '';
  const L = lang === 'fr' ? {whatsapp:'WhatsApp', facebook:'Facebook', instagram:'Instagram', tiktok:'TikTok', youtube:'YouTube'} : {whatsapp:'واتساب', facebook:'فيسبوك', instagram:'انستغرام', tiktok:'تيك توك', youtube:'يوتيوب'};
  return [[settings.whatsapp ? `https://wa.me/${String(settings.whatsapp).replace(/[^0-9]/g, '')}` : `https://wa.me/${WA}`, 'whatsapp'], [settings.facebook, 'facebook'], [settings.instagram, 'instagram'], [settings.tiktok, 'tiktok'], [settings.youtube, 'youtube']]
    .filter(l => l[0] && SVG[l[1]]).map(([u, k]) => `<a href="${esc(u)}" target="_blank" rel="noopener" title="${L[k]}" aria-label="${L[k]}">${SVG[k]}</a>`).join('');
}
const PHONE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>';
const MARBLE_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' preserveAspectRatio='none'%3E%3Cfilter id='m' x='0' y='0' width='100%25' height='100%25'%3E%3CfeTurbulence type='turbulence' baseFrequency='.0022 .0065' numOctaves='5' seed='11'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .38 0 0 0 0 .27 -2.4 0 0 0 1'/%3E%3CfeComponentTransfer%3E%3CfeFuncA type='gamma' amplitude='1' exponent='7'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)' opacity='.42'/%3E%3C/svg%3E")`;
function frLayout({title, desc, path: pth, arPath, og, body, schema, motion, videos: withVideos}){
  const on = test => test ? ' class="on" aria-current="page"' : '';
  return `<!DOCTYPE html>
<html lang="fr" dir="ltr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${pth}">
<link rel="alternate" hreflang="fr" href="${SITE}${pth}">${arPath ? `<link rel="alternate" hreflang="ar" href="${SITE}${arPath}"><link rel="alternate" hreflang="x-default" href="${SITE}${arPath}">` : `<link rel="alternate" hreflang="x-default" href="${SITE}${pth}">`}
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${pth}"><meta property="og:image" content="${esc(og || SITE + '/img/site/og-card.jpg')}"><meta property="og:locale" content="fr_DZ">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"><link rel="icon" type="image/png" sizes="192x192" href="/img/site/fav-192.png"><link rel="apple-touch-icon" sizes="180x180" href="/img/site/fav-180.png">
<link rel="preload" href="/fonts/cairo-arabic.woff2?v=1" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/fonts/cairo.css?v=1">
${schema ? `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>` : ''}
<style>
:root{--ink:#3B2414;--gold:#9A6A3A;--gold-deep:#6E4524;--bronze:#B8864E;--bronze-lt:#D9B98C;--line:#E6D6BC;--dim:#6F5642;--bg2:#F5ECDD;--hh:96px}
*{box-sizing:border-box}html{scroll-padding-top:calc(var(--hh) + 8px)}body{margin:0;font-family:'Cairo',system-ui,Arial,sans-serif;color:#2E1C10;background:#FBF6EE;line-height:1.7;text-align:left;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}img{max-width:100%;display:block}h1,h2,h3{line-height:1.3}p{line-height:1.85}
[lang="ar"]{font-family:'Cairo',Tahoma,sans-serif}
header{background:rgba(59,36,20,.98);position:sticky;top:0;z-index:50;transition:background .3s,box-shadow .3s}
header.scrolled{background:rgba(59,36,20,.9);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 4px 24px rgba(0,0,0,.25)}
.hi{max-width:1280px;margin:0 auto;padding:0 24px;min-height:96px;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:20px;transition:min-height .3s}
header.scrolled .hi{min-height:70px}
.brand{display:flex;align-items:center;gap:12px}.brand img{width:56px;height:56px;border-radius:10px;object-fit:contain;transition:width .3s,height .3s}header.scrolled .brand img{width:44px;height:44px}
.brand b{color:var(--bronze-lt);font-size:21px;font-weight:900;display:block;line-height:1.2;white-space:nowrap}.brand span span{color:#E6D6BC;font-size:12px;white-space:nowrap}
nav{display:flex;gap:24px;align-items:center;justify-content:center}
nav a{position:relative;color:#fff;font-weight:700;font-size:15px;padding:6px 0 8px;white-space:nowrap;transition:color .25s}
nav a::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:2px;background:var(--bronze-lt);transform:scaleX(0);transition:transform .25s}
nav a:hover,nav a.on{color:var(--bronze-lt)}nav a:hover::after,nav a.on::after{transform:scaleX(1)}
nav .lang{border:1.5px solid var(--bronze-lt);border-radius:9px;padding:2px 12px;color:var(--bronze-lt)}nav .lang::after{display:none}nav .lang:hover{background:var(--bronze-lt);color:var(--ink)}
.hx{display:flex;align-items:center;gap:12px}
.hph{display:inline-flex;align-items:center;gap:6px;color:#fff;font-weight:700;font-size:14px;border:1px solid rgba(217,185,140,.45);border-radius:999px;padding:6px 14px;white-space:nowrap}.hph:hover{border-color:var(--bronze-lt);background:rgba(217,185,140,.12)}.hph svg{width:15px;height:15px;color:var(--bronze-lt)}
.social-icons{display:flex;gap:8px}.social-icons a{width:34px;height:34px;border-radius:50%;border:1.5px solid var(--gold);display:flex;align-items:center;justify-content:center;color:var(--bronze-lt);transition:.25s}.social-icons a svg{width:17px;height:17px}.social-icons a:hover{background:var(--gold);color:#fff}
.burger{display:none;width:42px;height:42px;border:1.5px solid rgba(217,185,140,.5);border-radius:10px;background:none;color:#fff;font-size:20px;cursor:pointer}
@media(max-width:1180px){nav{gap:16px}nav a{font-size:14px}.social-icons{display:none}}
@media(max-width:860px){.hi{grid-template-columns:1fr auto;gap:10px;padding:10px 18px;min-height:0}header.scrolled .hi{min-height:0}.burger{display:block}
 nav{grid-column:1/-1;display:none;flex-direction:column;align-items:stretch;gap:0;background:#4A2E1A;border-radius:14px;padding:6px 14px;margin-bottom:8px}nav.open{display:flex}
 nav a{padding:12px 4px;border-bottom:1px solid rgba(217,185,140,.15);font-size:15.5px}nav a:last-child{border-bottom:0}nav a::after{display:none}nav .lang{align-self:flex-start;margin:10px 0 6px;padding:6px 16px}
 .hx{grid-column:1/-1;justify-content:space-between;flex-wrap:wrap;padding-bottom:6px}.social-icons{display:flex}.brand img{width:46px;height:46px}.brand b{font-size:18px}}
.wrap{max-width:1200px;margin:0 auto;padding:0 20px}
.crumbs{font-size:12.5px;color:var(--dim);padding:18px 0 0}.crumbs a{color:var(--gold-deep)}
h1{font-size:clamp(24px,4vw,38px);font-weight:900;margin:8px 0 6px;color:var(--ink)}h2{color:var(--ink)}
.intro{color:#4A2E1A;max-width:880px;font-size:15.5px}
.cta{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0 26px}.cta a,.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:11px 20px;border-radius:12px;font-weight:800;font-size:14px;border:0;cursor:pointer;font-family:inherit;transition:.25s}
.wa{background:#16774A;color:#fff}.ph,.cta a.ph{border:1.5px solid var(--gold);color:var(--gold-deep);background:rgba(255,255,255,.75)}.ph:hover,.cta a.ph:hover{background:var(--gold);color:#fff}
.btn-gold{background:var(--gold);color:#fff}.btn-gold:hover{background:var(--gold-deep)}.btn-dark{background:#3B2414;color:#fff}.btn-dark:hover{background:#2A190D}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.card{margin:0;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(59,36,20,.06);transition:transform .3s,box-shadow .3s}
a.card:hover{transform:translateY(-4px);box-shadow:0 18px 36px rgba(59,36,20,.1)}
.card img{width:100%;aspect-ratio:4/3;object-fit:cover}.card figcaption,.card .b{padding:10px 14px;font-size:14px}.card figcaption span{display:block;color:var(--dim);font-size:12px}.card figcaption b{display:block}
.pb{display:inline-flex;margin-top:8px;background:#16774A;color:#fff;font-weight:800;font-size:13px;padding:7px 14px;border-radius:10px}
.sec{margin:44px 0}.sec h2{font-size:clamp(22px,3vw,30px);font-weight:900;margin:0 0 14px;text-align:center}
.faq details{border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:10px 0;background:#fff}.faq summary{cursor:pointer;font-weight:800}
.others{margin:34px 0;padding:18px;background:var(--bg2);border-radius:16px}.others div{display:flex;flex-wrap:wrap;gap:8px}.others a{border:1.5px solid var(--line);background:#fff;padding:7px 14px;border-radius:10px;font-weight:700;font-size:13px}
footer{background:#2A190D;color:#C9B08F;text-align:center;padding:24px;font-size:12.5px;margin-top:30px}footer b{color:var(--bronze-lt)}
${ALB_CSS}
.hidden{display:none !important}
/* accueil */
.hero{margin:0 -20px;border-radius:0 0 28px 28px;padding:80px 24px 60px;text-align:center;background-color:#FBF8F3;background-image:radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.9),transparent 60%),${MARBLE_BG},linear-gradient(160deg,#fff 0%,#F7F1E8 55%,#F3EADD 100%);background-size:auto,cover,auto;background-repeat:no-repeat}
.hero-inner{max-width:860px;margin:0 auto}
.hero-badge{display:inline-flex;align-items:center;gap:10px;background:rgba(255,255,255,.85);border:1px solid var(--line);border-radius:999px;padding:6px 8px 6px 16px;font-size:13px;font-weight:700;color:var(--gold-deep);box-shadow:0 4px 14px rgba(59,36,20,.06);margin-bottom:22px}
.hero-badge svg{border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.18);flex-shrink:0;order:2}
.hero h1{font-size:clamp(30px,5vw,54px);line-height:1.2;margin:0 0 18px}.hero h1 .hero-kw{display:block;margin-top:10px;font-size:clamp(16px,1.9vw,21px);font-weight:700;line-height:1.6;color:#6F5642;-webkit-text-fill-color:#6F5642;background:none}
.hero-accent{color:#8A5A2E;background:linear-gradient(100deg,#6E4524 0%,#B8864E 50%,#6E4524 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.hero .intro{font-size:clamp(15.5px,1.6vw,18px);color:#5A4535;max-width:660px;margin:0 auto 30px}
.hero .cta{justify-content:center;margin:0}.hero .cta a{min-width:230px;padding:14px 26px;font-size:15px}
@keyframes heroUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.hero-inner>*{animation:heroUp .7s cubic-bezier(.2,.7,.2,1) backwards}.hero-inner>:nth-child(2){animation-delay:.08s}.hero-inner>:nth-child(3){animation-delay:.16s}.hero-inner>:nth-child(4){animation-delay:.24s}
@media(prefers-reduced-motion:reduce){.hero-inner>*{animation:none}}
.features{display:grid;grid-template-columns:repeat(5,1fr);gap:20px;margin:-6px 0 0;padding-top:40px}
.fcard{display:flex;flex-direction:column;align-items:center;text-align:center;height:100%;padding:28px 16px 24px;background:linear-gradient(180deg,#fff,#FFFCF8);border:1px solid #EFE3D0;border-radius:18px;box-shadow:0 10px 30px rgba(59,36,20,.06);position:relative;overflow:hidden;transition:transform .35s,box-shadow .35s,border-color .35s}
.fcard::before{content:"";position:absolute;top:0;left:22%;right:22%;height:3px;border-radius:0 0 3px 3px;background:linear-gradient(90deg,transparent,var(--bronze),transparent);opacity:.55;transition:.35s}
.fcard:hover{transform:translateY(-5px);box-shadow:0 18px 36px rgba(59,36,20,.1);border-color:var(--bronze-lt)}.fcard:hover::before{left:10%;right:10%;opacity:1}
.fcard i{width:62px;height:62px;border-radius:50%;display:flex;align-items:center;justify-content:center;margin-bottom:14px;background:linear-gradient(145deg,#F6EBDB,#EBD9BE);box-shadow:inset 0 0 0 1px rgba(154,106,58,.18);transition:.35s}
.fcard i svg{width:28px;height:28px;stroke:#9A6A3A;transition:.35s}.fcard:hover i{background:linear-gradient(145deg,#B8864E,#8A5A2E)}.fcard:hover i svg{stroke:#fff}
.fcard h3{font-size:16px;font-weight:800;margin:0 0 6px;color:var(--ink)}.fcard p{font-size:13.5px;color:var(--dim);margin:0;line-height:1.6}
@media(max-width:1100px){.features{grid-template-columns:repeat(3,1fr)}}@media(max-width:620px){.features{grid-template-columns:repeat(2,1fr);gap:12px}.fcard:last-child{grid-column:1/-1}.fcard{padding:20px 10px}}
.lead{text-align:center;color:var(--dim);margin:-6px auto 22px}
.works6{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.wk{position:relative;display:block;aspect-ratio:4/3;border-radius:16px;overflow:hidden;box-shadow:0 10px 26px rgba(59,36,20,.1);background:var(--bg2);isolation:isolate}
.wk img{width:100%;height:100%;object-fit:cover;transition:transform .6s cubic-bezier(.2,.7,.2,1)}.wk:hover img{transform:scale(1.06)}
.wk span{position:absolute;inset:auto 0 0 0;padding:40px 16px 14px;color:#fff;background:linear-gradient(transparent,rgba(30,18,10,.82));display:flex;flex-direction:column}
.wk b{font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wk small{color:var(--bronze-lt);font-weight:600;font-size:12.5px}
.wk::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 0 rgba(217,185,140,0);transition:box-shadow .35s;pointer-events:none}.wk:hover::after{box-shadow:inset 0 0 0 3px rgba(217,185,140,.85)}
.cats{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:22px 0 16px}.cats a{border:1.5px solid var(--line);background:#fff;border-radius:10px;padding:6px 12px;font-weight:700;font-size:13px}.cats a:hover{border-color:var(--gold)}
.acts{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
@media(max-width:820px){.works6{grid-template-columns:repeat(2,1fr);gap:12px}}@media(max-width:520px){.wk span{padding:26px 10px 10px}.wk b{font-size:13px}.wk small{font-size:11.5px}.hero{padding:52px 18px 44px}.hero .cta a{width:100%;min-width:0}}
.rv-sum{display:flex;width:max-content;max-width:100%;margin:0 auto;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;background:#fff;border:1px solid var(--line);border-radius:999px;padding:8px 8px 8px 20px;box-shadow:0 10px 30px rgba(59,36,20,.06)}
.rv-sum b{font-size:22px;font-weight:900}.rv-stars{color:#D9A23A;letter-spacing:2px}.rv-sum .src{color:var(--dim);font-size:14px;font-weight:600}.rv-sum a.rv-cta{display:inline-flex;align-items:center;gap:10px;background:#fff;color:#3C4043;border:1px solid #DADCE0;padding:9px 18px 9px 16px;border-radius:999px;font-weight:800;font-size:15px;white-space:nowrap;text-decoration:none;box-shadow:0 1px 3px rgba(60,64,67,.18);transition:box-shadow .2s,transform .2s,border-color .2s}.rv-sum a.rv-cta:hover,.rv-sum a.rv-cta:focus-visible{box-shadow:0 4px 14px rgba(60,64,67,.22);border-color:#C6C9CE;transform:translateY(-1px)}.rv-cta .g-logo{flex-shrink:0;display:block}.rv-cta b{font-weight:800;font-family:Arial,Helvetica,sans-serif}
.rv{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px;margin-top:22px}
.rv-card{background:#fff;border:1px solid #EFE3D0;border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:10px;box-shadow:0 8px 22px rgba(59,36,20,.05);transition:.3s}.rv-card:hover{transform:translateY(-3px);box-shadow:0 16px 32px rgba(59,36,20,.09)}
.rv-head{display:flex;align-items:center;gap:10px;min-width:0}.rv-av{width:40px;height:40px;border-radius:50%;flex-shrink:0;object-fit:cover;background:linear-gradient(145deg,#B8864E,#6E4524);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800}
.rv-head b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;cursor:pointer}.rv-head b.open{white-space:normal}
.rv-card p{margin:0;font-size:14.5px;line-height:1.85;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer}.rv-card p.open{display:block}
.rv-foot{grid-column:1/-1;text-align:center;font-size:12.5px;color:var(--gold-deep)}
@media(max-width:520px){.rv-sum{border-radius:18px;padding:12px}}
/* vidéos */
.vthumb{position:relative;display:block;width:100%;aspect-ratio:16/9;padding:0;border:0;background:#1b120b;cursor:pointer;overflow:hidden}
.vthumb video{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;background:#1b120b;transition:transform .5s}
.vthumb::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(20,12,6,.55));pointer-events:none}
.vcard:hover .vthumb video{transform:scale(1.04)}
.vplay{position:absolute;inset:0;margin:auto;width:62px;height:62px;border-radius:50%;background:rgba(154,106,58,.92);box-shadow:0 8px 24px rgba(0,0,0,.35),0 0 0 6px rgba(255,255,255,.18);z-index:1;transition:transform .25s,background .25s}
.vplay::before{content:"";position:absolute;top:50%;left:54%;transform:translate(-50%,-50%);border-style:solid;border-width:11px 0 11px 18px;border-color:transparent transparent transparent #fff}
.vcard:hover .vplay{transform:scale(1.08);background:#6E4524}
.vcard .title{font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vcard .meta{color:var(--dim);font-size:12.5px}
.vact{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}.vact .pb{margin-top:0}
.vwatch{display:inline-flex;align-items:center;gap:6px;background:#3B2414;color:#fff;font:inherit;font-weight:800;font-size:13px;padding:7px 14px;border-radius:10px;border:0;cursor:pointer}.vwatch:hover{background:#6E4524}
@media(max-width:900px){.grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:520px){.grid{grid-template-columns:1fr}}
</style>
${motion ? '<script src="/js/motion.js" defer></script>' : ''}
${withVideos ? '<script src="/js/vplayer.js" defer></script>' : ''}
</head>
<body>
<header><div class="hi">
  <a class="brand" href="/fr/"><img src="/img/site/243fa7c39e4b.jpg" alt="Cesar Al Cham — marbre et pierre naturelle" width="56" height="56"><span><b>Cesar Al Cham</b><span>Marbre et pierre naturelle · Algérie</span></span></a>
  <button class="burger" id="burgerBtn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="frNav">☰</button>
  <nav id="frNav"><a href="/fr/"${on(pth==='/fr/')}>Accueil</a><a href="/fr/works"${on(pth.startsWith('/fr/works')||pth.startsWith('/fr/a3mal'))}>Nos réalisations</a><a href="/fr/videos"${on(pth==='/fr/videos')}>Vidéos</a><a href="/fr/#avis">Avis</a><a href="/fr/#contact">Contact</a><a class="lang" href="${arPath || '/'}" hreflang="ar" lang="ar" dir="rtl" title="النسخة العربية">العربية</a></nav>
  <div class="hx"><a class="hph" href="tel:${PHONE}">${PHONE_SVG}<span dir="ltr">0541 73 78 88</span></a><div class="social-icons">${socialIcons('fr')}</div></div>
</div></header>
<main class="wrap">${body}</main>
<footer><style>.gr-box{max-width:620px;margin:0 auto 16px;text-align:center}.gr-msg{margin:0 0 12px;font-size:13.5px;line-height:1.85;opacity:.92}.gr-btn{display:inline-flex;align-items:center;gap:10px;background:linear-gradient(135deg,#8A5A30,#5E3A1E);color:#fff!important;border:1px solid #C9A06A;padding:6px 8px;padding-inline-end:18px;border-radius:999px;font-weight:800;font-size:14.5px;line-height:1.2;text-decoration:none!important;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.22);transition:transform .2s,box-shadow .2s,border-color .2s}.gr-btn:hover,.gr-btn:focus-visible{transform:translateY(-1px);border-color:#E6C48F;box-shadow:0 8px 20px rgba(0,0,0,.3)}.gr-btn:focus-visible{outline:2px solid #E6C48F;outline-offset:3px}.gr-g{width:30px;height:30px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0}.gr-g svg{display:block}.gr-star{color:#F4C152;font-size:16px;line-height:1}@media(max-width:380px){.gr-btn{font-size:13.5px;white-space:normal}}</style>${/rv-cta/.test(body)?'':`<div class="gr-box" data-gr lang="fr" dir="ltr"><p class="gr-msg" data-gr-msg>Votre avis compte pour nous ! Partagez votre expérience avec César Alcham sur Google. Votre évaluation nous aide à améliorer nos services. Merci pour votre confiance.</p><a class="gr-btn" href="https://g.page/r/CfglXtcD3yGBEBM/review" target="_blank" rel="noopener" data-gr-btn lang="fr" dir="ltr" aria-label="Donnez votre avis sur Google — s’ouvre dans un nouvel onglet"><span class="gr-g"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg></span><span class="gr-t">Donnez votre avis sur Google</span><span class="gr-star" aria-hidden="true">★</span></a></div>`}<p class="flinks" style="margin:0 0 12px;line-height:2.2"><a href="/fr/comment-calculer-le-prix" style="color:#D9B98C">Calcul du prix</a> · <a href="/fr/couleurs" style="color:#D9B98C">Couleurs de marbre</a> · <a href="/fr/zones-d-intervention" style="color:#D9B98C">Zones d’intervention</a> · <a href="/fr/marbrerie-alger" style="color:#D9B98C">Marbrerie à Alger</a> · <a href="/fr/marbre-blanc-algerie" style="color:#D9B98C">Marbre blanc</a> · <a href="/fr/projet-marbre-algerie-depuis-la-france" style="color:#D9B98C">Projet depuis la France</a> · <a href="/fr/articles/" style="color:#D9B98C">Articles</a> · <a href="/catalogue.pdf" style="color:#D9B98C">Catalogue PDF</a></p><b>Cesar Al Cham — Marbre et Pierre</b> — 36, Route Nationale, Dely Ibrahim, Alger — <span dir="ltr">0541 73 78 88</span></footer>
${lbScript('💬 Demander le prix sur WhatsApp', 'Bonjour, je voudrais connaître le prix de ce travail : ')}
<script src="/js/album.js" defer></script>
<script>const mb=document.getElementById('more');if(mb)mb.onclick=()=>{const h=[...document.querySelectorAll('.hidden')].slice(0,8);h.forEach(x=>x.classList.remove('hidden'));if(window.__vpScan)__vpScan();if(!document.querySelector('.hidden'))mb.remove()};
(function(){const h=document.querySelector('header'),b=document.getElementById('burgerBtn'),n=document.getElementById('frNav');const hh=()=>document.documentElement.style.setProperty('--hh',h.offsetHeight+'px');
addEventListener('scroll',()=>{if(scrollY>80)h.classList.add('scrolled');else if(scrollY<20)h.classList.remove('scrolled')},{passive:true});addEventListener('resize',hh,{passive:true});hh();
b.addEventListener('click',()=>{const o=n.classList.toggle('open');b.setAttribute('aria-expanded',o);hh()});n.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{n.classList.remove('open');b.setAttribute('aria-expanded','false')}));
document.addEventListener('click',e=>{const x=e.target.closest&&e.target.closest('.rv-card p,.rv-head b');if(x)x.classList.toggle('open')});})();</script>
<script src="/js/my-back.js" defer></script><script src="/js/wa-count.js" defer></script><script src="/js/gads.js" defer></script><script src="/js/review-cta.js" defer></script>
</body>
</html>
`;
}
const frSlug = c => slugs[c];
fs.mkdirSync(path.join(ROOT, 'fr'), {recursive: true});
const rvCardFr = (name, stars, text, photo) => { const n = Math.max(1, Math.min(5, Math.round(+stars || 5)));
  return `<div class="rv-card"><div class="rv-head">${photo ? `<img class="rv-av" src="${esc(photo)}" alt="" width="40" height="40" loading="lazy" referrerpolicy="no-referrer">` : `<span class="rv-av" aria-hidden="true">${esc(String(name || '').trim()[0] || '★')}</span>`}<b dir="auto" title="${esc(name)}">${esc(name)}</b></div><span class="rv-stars" aria-label="${n} sur 5">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span><p dir="auto">${esc(text)}</p></div>`; };
const reviewsHtml = () => `<section class="sec" id="avis"><h2>Avis de nos clients</h2>
  <div class="rv-sum"><b id="gRating">5,0</b><span class="rv-stars" aria-hidden="true">★★★★★</span><span class="src">sur Google<span id="gCount"></span></span><a class="rv-cta" href="${REVIEW_WRITE_URL}" target="_blank" rel="noopener" data-gr-btn aria-label="Donnez votre avis sur Google — s’ouvre dans un nouvel onglet">${G_LOGO}<span class="gr-t">Donnez votre avis sur Google</span><span class="gr-star" aria-hidden="true">★</span></a></div>
  <div class="rv" id="reviewsList">${reviews.filter(r => !r.hidden && r.approved !== false).map(r => rvCardFr(r.name || '', r.stars, r.text, r.photo || '')).join('')}</div>
  <script>(function(){fetch('/api/google-reviews').then(r=>r.ok?r.json():null).then(d=>{if(!d||!d.ok||!d.reviews||!d.reviews.length)return;
  try{if(d.rating&&d.count){var ls=document.createElement('script');ls.type='application/ld+json';ls.textContent=JSON.stringify({'@context':'https://schema.org','@type':'HomeAndConstructionBusiness','@id':'https://cesar-alcham.com/#business',aggregateRating:{'@type':'AggregateRating',ratingValue:String(d.rating),reviewCount:String(d.count),bestRating:'5',worstRating:'1'}});document.head.appendChild(ls)}}catch(_){}
  const e=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  if(d.rating)document.getElementById('gRating').textContent=(+d.rating).toFixed(1).replace('.',',');if(d.count)document.getElementById('gCount').textContent=' ('+d.count+' avis)';
  document.getElementById('reviewsList').innerHTML=d.reviews.map(r=>{const n=Math.max(1,Math.min(5,Math.round(+r.stars||5)));return '<div class="rv-card"><div class="rv-head">'+(r.photo?'<img class="rv-av" src="'+e(r.photo)+'" alt="" width="40" height="40" loading="lazy" referrerpolicy="no-referrer">':'<span class="rv-av" aria-hidden="true">'+e((String(r.name||'').trim()[0])||'★')+'</span>')+'<b dir="auto" title="'+e(r.name)+'">'+e(r.name)+'</b></div><span class="rv-stars" aria-label="'+n+' sur 5">'+'★'.repeat(n)+'☆'.repeat(5-n)+'</span><p dir="auto">'+e(r.text)+'</p></div>'}).join('')
  +'<div class="rv-foot">Avis publiés sur <a href="'+e(d.url||'${REVIEW_URL}')+'" target="_blank" rel="noopener" style="font-weight:700">Google</a></div>';}).catch(()=>{})})();</script></section>`;
// fr/<slug>
for (const c of cats) {
  const list = byCat.get(c), fr = frOf(c), slug = slugs[c];
  const imgs = list.map(it => ({it, src: imgUrl(it)})).filter(x => x.src);
  const altFr = it => (it.aiAltFr || frTitle(it, c)) + ' - Cesar Al Cham, marbre Algérie';
  const cards = albums(list).map(e => e.pics.map(it => ({it, src: imgUrl(it)})).filter(x => x.src)).filter(p => p.length).map(pics => { const {it, src} = pics[0], n = pics.length, name = frTitle(it, c);
    return `<figure class="card${n > 1 ? ' alb' : ''}" data-work="${esc(name)}"${n > 1 ? ` data-al="${esc(JSON.stringify(pics.map(p => [p.src, altFr(p.it)])))}"` : ''}><a href="${esc(src)}" class="lb"><img src="${esc(th(src))}" loading="lazy" alt="${esc(altFr(it))}">${n > 1 ? `<span class="alb-badge">${ALB_IC}${n} photos</span>` : ''}</a><figcaption><b>${esc(name)}</b>${[it.size].filter(Boolean).length ? `<span>${esc(it.size)}</span>` : ''}<a class="pb" target="_blank" rel="nofollow noopener" href="${esc(waFr('Bonjour, je voudrais connaître le prix de ce travail : ' + name + '\n' + abs(src)))}">💬 Demander le prix</a></figcaption></figure>`; }).join('');
  const others = cats.filter(x => x !== c).map(x => `<a href="/fr/${slugs[x]}">${esc(frOf(x))}</a>`).join('');
  wr(`fr/${slug}.html`, frLayout({title: `${fr} sur mesure en Algérie | Cesar Al Cham`.length <= 62 ? `${fr} sur mesure en Algérie | Cesar Al Cham` : `${fr} en Algérie | Cesar Al Cham`, desc: `${fr} sur mesure${/marbre|pierre/i.test(fr) ? '' : ' en marbre et pierre'} : ${albums(list).length > 1 ? `${albums(list).length} réalisations en photos, ` : ''}dessin aux mesures, pose dans les 69 wilayas. Dely Ibrahim (Alger), devis gratuit : 0541 73 78 88.`, path: `/fr/${slug}`, arPath: `/${slug}`, og: imgs[0] ? abs(imgs[0].src) : '',
    schema: {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['Accueil','/fr/'],['Nos réalisations','/fr/works'],[fr,`/fr/${slug}`]].map(([n, u], i) => ({'@type':'ListItem',position:i + 1,name:n,item:SITE + u}))},
    body: `<div class="crumbs"><a href="/fr/">Accueil</a> › <a href="/fr/works">Nos réalisations</a> › ${esc(fr)}</div><h1>${esc(fr)} en Algérie</h1>
    <p class="intro">Chez Cesar Al Cham, nous concevons, fabriquons et posons ${esc(fr.toLowerCase())} en marbre et pierre naturelle, sur mesure, partout en Algérie. Voici une sélection de nos réalisations.</p>
    <div class="cta"><a class="wa" href="${esc(waFr('Bonjour, je souhaite un devis pour : ' + fr))}" rel="nofollow">Demander un devis sur WhatsApp</a><a class="ph" href="tel:${PHONE}">Appeler : 0541 73 78 88</a></div>
    <section class="grid">${cards || '<p>Photos bientôt disponibles.</p>'}</section>
    <section class="others"><h2 style="font-size:17px;margin:0 0 10px">Autres catégories</h2><div><a href="/fr/works">Toutes nos réalisations</a>${others}</div></section>`}));
  live.add(`fr/${slug}.html`);
}
// fr/works
wr('fr/works.html', frLayout({title: 'Nos réalisations en marbre et pierre en Algérie | Cesar Al Cham', desc: 'Cheminées, fontaines, vasques, façades en pierre, tableaux de sol et colonnes en marbre : découvrez les réalisations de Cesar Al Cham en Algérie.', path: '/fr/works', arPath: '/works',
  body: `<h1 style="margin-top:22px">Nos réalisations</h1><p class="intro">Choisissez une catégorie pour voir toutes les photos.</p>
  <section class="grid">${cats.map(c => { const it = byCat.get(c)[0], src = imgUrl(it); return src ? `<a class="card" href="/fr/${slugs[c]}"><img src="${esc(th(src))}" loading="lazy" alt="${esc('Réalisation Cesar Al Cham : ' + frOf(c))}"><div class="b"><b>${esc(frOf(c))}</b><div style="color:var(--dim);font-size:12px">${byCat.get(c).length} photos</div></div></a>` : ''; }).join('')}</section>`}));
live.add('fr/works.html');
// fr/videos
const vids = videos.filter(x => /^https?:\/\//.test(x.url || ''));
wr('fr/videos.html', frLayout({videos: true, title: 'Vidéos de travaux en marbre et pierre en Algérie | Cesar Al Cham', desc: 'Vidéos de nos chantiers : habillage de façades en pierre, cheminées, fontaines et vasques en marbre, sculpture CNC. Cesar Al Cham, Dely Ibrahim (Alger), pour toute l’Algérie.', path: '/fr/videos', arPath: '/videos',
  body: `<h1 style="margin-top:22px">Vidéos de nos réalisations</h1><p class="intro">Touchez une vidéo pour la regarder sans quitter la page.</p><section class="grid">${vids.map((x, i) => { const t = (x.title && splitName(x.title).fr) || frOf(x.category || '') || 'Vidéo'; return vCardHtml(x, t, x.category ? frOf(x.category) : '', '▶ Regarder la vidéo', `<a class="pb" target="_blank" rel="nofollow noopener" href="${esc(waFr('Bonjour, je voudrais connaître le prix de ce travail : ' + t))}">💬 Demander le prix</a>`, i >= 8 ? ' hidden' : ''); }).join('')}</section>${vids.length > 8 ? '<p style="text-align:center"><button id="more" class="btn ph" type="button">Voir plus de vidéos</button></p>' : ''}`}));
live.add('fr/videos.html');
// fr/index
const FAQ_FR = [['Où êtes-vous situés et quelles régions couvrez-vous ?','Notre atelier se trouve à Dely Ibrahim (Alger). Nous réalisons la conception, la fabrication et la pose dans toutes les wilayas d\'Algérie.'],['Quels travaux réalisez-vous en marbre et en pierre ?','Cheminées en marbre, vasques et bassins de hammam, fontaines, façades en pierre, tableaux de sol et muraux, colonnes, balustrades, encadrements de portes et fenêtres, et décoration de mosquées.'],['Travaillez-vous sur mesure ?','Oui, chaque pièce est conçue et fabriquée selon vos dimensions et le design choisi. Nous vous présentons un dessin avec les mesures avant la fabrication.'],['Quels types de marbre proposez-vous ?','Marbre et pierre naturelle en plusieurs couleurs : blanc italien (Carrare), beige égyptien, teintes foncées, ainsi que des pierres naturelles pour façades.'],['Comment obtenir un devis ?','Envoyez-nous sur WhatsApp au 0541 73 78 88 des photos du lieu et les mesures approximatives : nous vous répondons rapidement avec un devis.']];
const FEAT_FR = [
  ['<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>', 'Nous venons à vous', 'Service dans toute l\'Algérie'],
  ['<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>', 'Service client', 'Toujours à votre écoute'],
  ['<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z"/><path d="M9 12l2 2 4-4"/>', 'Pose professionnelle', 'Une équipe très expérimentée'],
  ['<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/>', 'Designs uniques', 'Modernes et classiques'],
  ['<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M11 3 8 9l4 12 4-12-3-6"/><path d="M2 9h20"/>', 'Haute qualité', 'Les meilleurs marbres et pierres']];
const feats = FEAT_FR.map(([d, h3, p]) => `<div class="fcard"><i><svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></i><h3>${esc(h3)}</h3><p>${esc(p)}</p></div>`).join('');
const show = latest6.map(it => { const c = String(it.category || '').trim(), src = imgUrl(it), t = frTitle(it, c);
  return `<a class="wk" href="/fr/${slugs[c]}"><img src="${esc(th(src))}" loading="lazy" decoding="async" width="600" height="450" alt="${esc((it.aiAltFr || t) + ' - Cesar Al Cham')}"><span><b>${esc(t)}</b>${t !== frOf(c) ? `<small>${esc(frOf(c))}</small>` : ''}</span></a>`; }).join('');
const FLAG = '<svg width="30" height="20" viewBox="0 0 30 20" aria-hidden="true"><rect width="15" height="20" fill="#006233"/><rect x="15" width="15" height="20" fill="#fff"/><circle cx="15" cy="10" r="4.6" fill="#d21034"/><circle cx="16.6" cy="10" r="3.8" fill="#fff"/><path d="M17.2 7.2l.6 1.8h1.9l-1.5 1.1.6 1.8-1.6-1.1-1.5 1.1.6-1.8-1.6-1.1h1.9z" fill="#d21034"/></svg>';
wr('fr/index.html', frLayout({motion: true, title: 'Cesar Al Cham | Marbre, pierre naturelle et façades à Alger', desc: 'Cesar Al Cham, Dely Ibrahim (Alger) : habillage de façades en pierre, cheminées, fontaines et vasques en marbre, sculpture CNC. Nous servons les 69 wilayas d’Algérie. Devis gratuit au 0541 73 78 88.', path: '/fr/', arPath: '/',
  schema: [{'@context':'https://schema.org','@type':'HomeAndConstructionBusiness','@id':SITE + '/#business',name:'Cesar Al Cham — Marbre et Pierre',alternateName:['قيصر الشام للحجر والرخام','Cesar Al Cham','César Alcham','César du Cham'],foundingDate:'2023',hasMap:'https://www.google.com/maps?cid=9304963512715322872',sameAs:['https://www.facebook.com/baselalakash','https://www.instagram.com/cesar_du_sham2','https://www.tiktok.com/@cesaralcham','https://www.youtube.com/@cesaralcham','https://www.google.com/maps?cid=9304963512715322872'],url:SITE + '/fr/',telephone:'+213541737888',image:SITE + '/img/site/og-card.jpg',address:{'@type':'PostalAddress',streetAddress:'36, Route Nationale',addressLocality:'Dely Ibrahim',addressRegion:'Alger',addressCountry:'DZ'},openingHoursSpecification:HOURS,areaServed:areaServed('fr')},{'@context':'https://schema.org','@type':'FAQPage',mainEntity:FAQ_FR.map(([q,a]) => ({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}],
  body: `<section class="hero" id="home"><div class="hero-inner"><div class="hero-badge">${FLAG}<span>Dely Ibrahim</span></div><h1><span class="hero-accent" id="heroTitleAccent">Marbre et pierre naturelle</span> d'exception<span class="hero-kw">Cesar Al Cham : marbre, pierre naturelle et habillage de façades à Alger</span></h1><p class="intro">Conception, sculpture et pose de marbre et de pierre naturelle avec savoir-faire — depuis Dely Ibrahim (Alger), partout en Algérie, pour des projets élégants et haut de gamme.</p>
  <div class="cta"><a class="btn-gold" href="${esc(waFr('Bonjour, je souhaite un devis de Cesar Al Cham.'))}" rel="nofollow">Contactez-nous et demandez un devis</a><a class="ph" href="#works">Découvrir nos réalisations</a></div></div></section>
  <section class="features" aria-label="Nos points forts">${feats}</section>
  ${baHtml('fr')}
  <section class="sec" id="works"><h2>Nos dernières réalisations</h2><p class="lead">Photos réelles de nos projets en marbre et pierre naturelle</p><div class="works6">${show}</div>
  <div class="cats">${cats.map(c => `<a href="/fr/${slugs[c]}">${esc(frOf(c))}</a>`).join('')}</div>
  <div class="acts"><a class="btn btn-gold" href="/fr/works">Voir toutes nos réalisations</a><a class="btn btn-dark" href="/fr/videos">▶ Vidéos</a></div></section>
  ${READY_FR}
  ${reviewsHtml()}
  <section class="sec faq"><h2>Questions fréquentes</h2>${FAQ_FR.map(([q,a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
  <section class="sec" id="contact"><h2>Contact</h2><p style="text-align:center">📞 <a href="tel:${PHONE}" dir="ltr"><b>0541 73 78 88</b></a> · WhatsApp : <a href="https://wa.me/${WA}" style="color:#16774A;font-weight:800">écrivez-nous</a><br>📍 36, Route Nationale, Dely Ibrahim, Alger — <a href="https://www.google.com/maps?cid=9304963512715322872" target="_blank" rel="noopener" style="color:var(--gold-deep);text-decoration:underline">voir sur Google Maps ↗</a></p></section>`}));
live.add('fr/index.html');
// صفحات فرنسية لأقسام انحذفت أو انعدّل اسمها: بتتحول على أعمالنا بالفرنسي
for (const s of Object.values(saved)) if (!live.has(`fr/${s}.html`) && fs.existsSync(path.join(ROOT, 'fr', s + '.html')))
  wr(`fr/${s}.html`, `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/fr/works"><meta http-equiv="refresh" content="0; url=/fr/works"><title>Nos réalisations</title></head><body><a href="/fr/works">Nos réalisations</a></body></html>\n`);

// sitemap مع الصور
const today = new Date().toISOString().slice(0, 10);
// ---------- صفحة «اختر لونك» (/alwan و /fr/couleurs): أعمال حقيقية مقسومة على الألوان الثلاثة ----------
const COLORS = [
  {ar: 'بيج فاتح', fr: 'Beige clair', re: /بيج|كريم|عاجي|ترافرتين|beige|cr[eè]me|ivoire|travertin/i,
   arTxt: 'لون هادئ ودافئ، يناسب الواجهات الكبيرة والأرضيات ويعطي المكان إضاءة.', frTxt: 'Une teinte douce et chaleureuse, idéale pour les grandes façades et les sols lumineux.'},
  {ar: 'بني غامق إلى أسود بعروق بيج', fr: 'Brun foncé à noir veiné de beige', re: /أسود|اسود|سوداء|بني غامق|بني داكن|غامق|ماروني|إمبرادور|noir|marron|brun|emperador/i,
   arTxt: 'لون فخم بعروق بيج واضحة، يبرز في الشمينيه والمغاسل والتفاصيل المنحوتة.', frTxt: 'Une teinte luxueuse aux veines beige marquées, qui met en valeur cheminées, vasques et détails sculptés.'},
  {ar: 'رمادي على أبيض', fr: 'Gris sur blanc', re: /أبيض|ابيض|بيضاء|رمادي|رمادية|كرارا|blanc|gris|carrara/i,
   arTxt: 'أبيض بعروق رمادية، لون نظيف وعصري للحمامات والمطابخ والطاولات.', frTxt: 'Un blanc veiné de gris, propre et contemporain pour salles de bains, cuisines et tables.'},
];
const colorOf = it => {
  const own = String(it.color || ''); for (let i = 0; i < COLORS.length; i++) if (COLORS[i].re.test(own)) return i;
  const t = [it.aiAltAr, it.aiAltFr, it.title].filter(Boolean).join(' '); let best = -1, at = 1e9;
  for (let i = 0; i < COLORS.length; i++) { const m = t.match(COLORS[i].re); if (m && m.index < at) { at = m.index; best = i; } }
  return best;
};
const byColor = COLORS.map(() => []);
{ const seen = new Set(); for (const e of albums(items.filter(it => String(it.category || '').trim() && imgUrl(it)))) { const k = workKey(e.it); if (seen.has(k)) continue; seen.add(k); const ci = colorOf(e.it); if (ci >= 0) byColor[ci].push(e); } }
const colorCards = (ci, lang) => byColor[ci].slice(0, 12).map(e => { const it = e.it, src = imgUrl(it), c = String(it.category || '').trim();
  const name = lang === 'fr' ? frTitle(it, c) : ((it.title && splitName(it.title).ar) || splitName(c).ar);
  const alt = lang === 'fr' ? (it.aiAltFr || name) + ' - Cesar Al Cham' : altOf(it, c);
  const href = (lang === 'fr' ? '/fr/' : '/') + slugs[c];
  return `<a class="card" href="${href}"><img src="${esc(th(src))}" loading="lazy" decoding="async" width="600" height="450" alt="${esc(alt)}"><div class="b"><b>${esc(name)}</b></div></a>`; }).join('');
const COLOR_CSS = `<style>.colsec{margin:26px 0 8px}.colsec h2{display:flex;align-items:center;gap:10px;font-size:21px;margin:0 0 4px}.colsec>p{margin:0 0 12px;color:#5b4636}.sw{width:26px;height:26px;border-radius:50%;border:1px solid #cbb89b;flex-shrink:0}
.sw0{background:radial-gradient(circle at 30% 30%,#F3E6CF,#DCC6A0)}.sw1{background:linear-gradient(135deg,#2B1E16 40%,#C9A878 45%,#3A2A1F 50%,#1C130E)}.sw2{background:linear-gradient(135deg,#FAFAF8 40%,#9A9A9A 44%,#F2F2EF 48%,#E6E6E2)}
.colgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.colgrid .card{display:block;margin:0;background:#fff;border:1px solid #E6D6BC;border-radius:14px;overflow:hidden}.colgrid img{width:100%;height:auto;aspect-ratio:4/3;object-fit:cover}.colgrid .b{padding:8px 12px;font-size:13px}
@media(max-width:900px){.colgrid{grid-template-columns:repeat(2,1fr)}}</style>`;
const colorBody = lang => COLORS.map((c, i) => byColor[i].length >= 2 ? `<section class="colsec"><h2><span class="sw sw${i}" aria-hidden="true"></span>${esc(lang === 'fr' ? c.fr : c.ar)}</h2><p>${esc(lang === 'fr' ? c.frTxt : c.arTxt)}</p><div class="colgrid">${colorCards(i, lang)}</div></section>` : '').join('');
{
  const t = 'ألوان الرخام والحجر: اختر لونك | قيصر الشام', d = 'ثلاثة ألوان رئيسية للرخام والحجر مع صور أعمال حقيقية: بيج فاتح، بني غامق إلى أسود بعروق بيج، ورمادي على أبيض. قيصر الشام، دالي إبراهيم.';
  let h = catPage('ألوان الرخام | Couleurs', 'alwan', [], cats, slugs, settings);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(t)}</title>`).replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(d)}">`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(t)}">`).replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(d)}">`)
    .replace(/<link rel="alternate" hreflang="fr" href="[^"]*">/, `<link rel="alternate" hreflang="fr" href="${SITE}/fr/couleurs">`).replace('href="/fr/alwan"', 'href="/fr/couleurs"')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'CollectionPage',name:t,description:d,url:SITE + '/alwan',inLanguage:'ar'})}</script>`)
    .replace('</head>', COLOR_CSS + '\n</head>')
    .replace(/<div class="crumbs">[\s\S]*?<\/div>/, '<div class="crumbs"><a href="/">الرئيسية</a> › <a href="/works">أعمالنا</a> › ألوان الرخام</div>')
    .replace(/<h1>[\s\S]*?<\/h1>/, '<h1>اختر لون الرخام</h1>')
    .replace(/<p class="intro">[\s\S]*?<\/p>/, '<p class="intro">نشتغل بثلاثة ألوان رئيسية. هذه صور من أعمالنا المنفّذة بكل لون، اضغط على أي صورة لترى القسم كاملاً.</p>')
    .replace(/<section class="grid">[\s\S]*?<\/section>/, () => colorBody('ar') || '<p>ستُضاف الصور قريباً.</p>')
    .replace(/<script>document\.querySelectorAll\('a\.lb'\)[\s\S]*?<\/script>/, '');
  wr('alwan.html', h);
  wr('fr/couleurs.html', frLayout({title: 'Couleurs de marbre et de pierre : choisissez la vôtre | Cesar Al Cham', desc: 'Nos trois couleurs principales de marbre et de pierre, avec des photos de réalisations : beige clair, brun foncé à noir veiné de beige, gris sur blanc.', path: '/fr/couleurs', arPath: '/alwan',
    body: `${COLOR_CSS}<div class="crumbs"><a href="/fr/">Accueil</a> › <a href="/fr/works">Nos réalisations</a> › Couleurs</div><h1>Choisissez la couleur de votre marbre</h1>
    <p class="intro">Nous travaillons trois couleurs principales. Voici des réalisations dans chaque couleur ; cliquez sur une photo pour voir toute la catégorie.</p>${colorBody('fr') || '<p>Photos bientôt disponibles.</p>'}`}));
  console.log('ألوان:', byColor.map((l, i) => COLORS[i].ar + '=' + l.length).join('، '));
}
// ---------- «أعمال مميزة» (/a3mal-mumayyaza): صور وفيديوهات يضيفها صاحب الموقع من لوحة التحكم (مستند featured) ----------
const featItems = ((docs.featured && Array.isArray(docs.featured.items)) ? docs.featured.items : []).filter(x => x && (x.type === 'video' ? /^https?:\/\//.test(x.url || '') : (x.photos || []).some(p => /^https?:\/\//.test(p))));
const featOn = featItems.length > 0;
if (featOn) {
  const t = 'أعمال مميزة من قيصر الشام للحجر والرخام', d = 'أفضل أعمالنا بالصور والفيديو: واجهات حجر، شمينه رخام، جرون ونوافير منفّذة في مختلف ولايات الجزائر. قيصر الشام، دالي إبراهيم.';
  const cardOf = x => x.type === 'video'
    ? `<figure class="card"><video controls preload="metadata" playsinline${/^https?:\/\//.test(x.poster || '') ? ` poster="${esc(x.poster)}"` : ''} src="${esc(x.url)}" style="width:100%;display:block;background:#000"></video><figcaption><b>${esc(x.title)}</b></figcaption></figure>`
    : x.photos.filter(p => /^https?:\/\//.test(p)).map((p, i) => `<figure class="card"><a href="${esc(p)}" class="lb"><img src="${esc(p)}" loading="lazy" decoding="async" alt="${esc(x.title + (x.photos.length > 1 ? ' - صورة ' + (i + 1) : '') + ' - قيصر الشام')}"></a><figcaption><b>${esc(x.title)}</b></figcaption></figure>`).join('');
  const vSch = featItems.filter(x => x.type === 'video' && /^https?:\/\//.test(x.poster || '')).map(x => ({'@type':'VideoObject', name:x.title, description:x.title + ' - قيصر الشام للحجر والرخام', thumbnailUrl:x.poster, contentUrl:x.url, uploadDate:new Date(x.createdAt || Date.now()).toISOString().slice(0, 10), inLanguage:'ar'}));
  const ld = [{'@context':'https://schema.org','@type':'CollectionPage',name:t,description:d,url:SITE + '/a3mal-mumayyaza',inLanguage:'ar'}, {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['الرئيسية','/'],['أعمالنا','/works'],['أعمال مميزة','/a3mal-mumayyaza']].map(([n, u], i) => ({'@type':'ListItem',position:i + 1,name:n,item:SITE + u}))}, ...vSch];
  let h = catPage('أعمال مميزة | Réalisations phares', 'a3mal-mumayyaza', [], cats, slugs, settings);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(t)}</title>`).replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(d)}">`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(t)}">`).replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(d)}">`)
    .replace(/<link rel="alternate" hreflang="fr" href="[^"]*">/, '').replace(/<link rel="alternate" hreflang="ar" href="[^"]*">/, `<link rel="alternate" hreflang="ar" href="${SITE}/a3mal-mumayyaza">`)
    .replace('href="/fr/a3mal-mumayyaza"', 'href="/fr/"')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`)
    .replace(/<div class="crumbs">[\s\S]*?<\/div>/, '<div class="crumbs"><a href="/">الرئيسية</a> › <a href="/works">أعمالنا</a> › أعمال مميزة</div>')
    .replace(/<h1>[\s\S]*?<\/h1>/, '<h1>أعمال مميزة</h1>')
    .replace(/<p class="intro">[\s\S]*?<\/p>/, '<p class="intro">مختارات من أفضل أعمالنا المنفّذة بالصور والفيديو. للاستفسار عن أي عمل تواصل معنا على واتساب.</p>')
    .replace(/<section class="grid">[\s\S]*?<\/section>/, () => `<section class="grid">${featItems.map(cardOf).join('')}</section>`);
  wr('a3mal-mumayyaza.html', h);
  console.log('أعمال مميزة:', featItems.length);
}
// ---------- صفحات الظهور في غوغل (ديسمبر 2026): ورشة رخام في العاصمة، الرخام الأبيض، مشروع من فرنسا ----------
const SEO_CSS = `<style>.sp{max-width:820px}.sp h2{font-size:21px;margin:28px 0 8px;line-height:1.45}.sp p,.sp li{line-height:1.95;font-size:16px}.sp ol,.sp ul{padding-inline-start:22px;margin:0 0 14px}.sp li{margin-bottom:6px}
.sp .cats{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0}.sp .cats li{margin:0}.sp .cats a{display:inline-block;padding:6px 14px;border:1px solid #E6D6BC;border-radius:999px;background:#fff;text-decoration:none;white-space:nowrap}
.sp details{border:1px solid #E6D6BC;border-radius:12px;padding:10px 16px;margin:0 0 10px;background:#fff}.sp summary{cursor:pointer;font-weight:800}.sp details p{margin:8px 0 2px}
.sp p a{color:#6E4524;font-weight:700;text-decoration:underline;text-underline-offset:3px}.sp .cats{justify-content:flex-start;margin:0 0 14px}
.sp .note{border-inline-start:4px solid #9A6A3A;background:#F5ECDD;padding:12px 16px;border-radius:12px;margin:18px 0}</style>`;
const pickRecent = (n, filter = () => true) => { const out = [], seenCat = new Set(), seen = new Set();
  const all = albums(items.filter(it => String(it.category || '').trim() && imgUrl(it) && filter(it))).sort((a, b) => (b.it.createdAt || 0) - (a.it.createdAt || 0));
  for (const e of all) { const c = String(e.it.category || '').trim(), k = workKey(e.it); if (seen.has(k) || seenCat.has(c)) continue; seen.add(k); seenCat.add(c); out.push(e); if (out.length >= n) break; }
  for (const e of all) { if (out.length >= n) break; const k = workKey(e.it); if (!seen.has(k)) { seen.add(k); out.push(e); } }
  return out; };
const entryCards = (list, lang) => list.map(e => { const it = e.it, src = imgUrl(it), c = String(it.category || '').trim();
  const name = lang === 'fr' ? frTitle(it, c) : ((it.title && splitName(it.title).ar) || splitName(c).ar);
  const alt = lang === 'fr' ? (it.aiAltFr || name) + ' - Cesar Al Cham' : altOf(it, c);
  return `<a class="card" href="${(lang === 'fr' ? '/fr/' : '/') + slugs[c]}"><img src="${esc(th(src))}" loading="lazy" decoding="async" width="600" height="450" alt="${esc(alt)}"><div class="b"><b>${esc(name)}</b></div></a>`; }).join('');
const qaHtml = qa => qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
const qaLd = qa => ({'@context':'https://schema.org','@type':'FAQPage',mainEntity:qa.map(([q, a]) => ({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))});
const crumbLd = list => ({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:list.map(([n, u], i) => ({'@type':'ListItem',position:i + 1,name:n,item:SITE + u}))});
const BIZ_FR_LD = {'@context':'https://schema.org','@type':'HomeAndConstructionBusiness','@id':SITE + '/#business',name:'Cesar Al Cham — Marbre et Pierre',alternateName:['قيصر الشام للحجر والرخام','Cesar Al Cham','César Alcham'],url:SITE + '/fr/',telephone:'+213541737888',image:SITE + '/img/site/og-card.jpg',address:{'@type':'PostalAddress',streetAddress:'36, Route Nationale',addressLocality:'Dely Ibrahim',addressRegion:'Alger',postalCode:'16320',addressCountry:'DZ'},openingHoursSpecification:HOURS,areaServed:areaServed('fr'),hasMap:'https://www.google.com/maps?cid=9304963512715322872'};
const catLinks = lang => `<ul class="cats">${cats.map(c => `<li><a href="${lang === 'fr' ? '/fr/' : '/'}${slugs[c]}">${esc(lang === 'fr' ? frOf(c) : splitName(c).ar)}</a></li>`).join('')}</ul>`;
const recent = pickRecent(8);
const SEO_PAGES = [];
{ // 1) Marbrerie à Alger  ↔  الرخام في الجزائر العاصمة
  const QA_FR = [
    ['Où se trouve votre marbrerie à Alger ?', 'Notre showroom est au 36, Route Nationale, à Dely Ibrahim (Alger). Il est ouvert du samedi au jeudi, de 9h00 à 17h00, et fermé le vendredi.'],
    ['Fabriquez-vous vous-mêmes les pièces ?', 'Oui. Chaque pièce est découpée, sculptée et finie dans notre atelier de fabrication à Blida, avec une machine CNC pour les motifs sculptés.'],
    ['Travaillez-vous en dehors d’Alger ?', 'Oui, nous servons les 69 wilayas. À Alger et environs, nous venons prendre les mesures et poser sur place ; ailleurs, la livraison et la pose sont convenues dans le devis.'],
    ['Comment payer ?', 'En espèces, par la poste ou par virement bancaire.'],
  ];
  const QA_AR = [
    ['أين يقع معرضكم في الجزائر العاصمة؟', 'معرضنا في 36 الطريق الوطني، دالي إبراهيم، الجزائر العاصمة. يفتح من السبت إلى الخميس من 9:00 إلى 17:00، ويغلق يوم الجمعة.'],
    ['هل تصنعون القطع بأنفسكم؟', 'نعم، نقصّ كل قطعة وننحتها ونشطّبها في معملنا بالبليدة، ونستعمل آلة CNC للزخارف المنحوتة.'],
    ['هل تعملون خارج العاصمة؟', 'نعم، نخدم جميع الولايات الـ 69. في العاصمة وما حولها نأتي لأخذ القياسات ونركّب في المكان، وفي الولايات الأخرى نتفق على النقل والتركيب في عرض السعر.'],
    ['ما طرق الدفع؟', 'نقدًا، أو عبر البريد، أو بتحويل بنكي.'],
  ];
  const tFr = 'Marbrerie à Alger, Dely Ibrahim | Cesar Al Cham';
  const dFr = 'Marbrerie à Dely Ibrahim (Alger) : cheminées, vasques, fontaines, façades en pierre et sculpture CNC, fabriquées dans notre atelier. 69 wilayas. Devis : 0541 73 78 88.';
  wr('fr/marbrerie-alger.html', frLayout({title: tFr, desc: dFr, path: '/fr/marbrerie-alger', arPath: '/rukham-aljazair-alasima', og: recent[0] ? abs(imgUrl(recent[0].it)) : '',
    schema: [BIZ_FR_LD, qaLd(QA_FR), crumbLd([['Accueil', '/fr/'], ['Marbrerie à Alger', '/fr/marbrerie-alger']])],
    body: `${COLOR_CSS}${SEO_CSS}<div class="crumbs"><a href="/fr/">Accueil</a> › Marbrerie à Alger</div><div class="sp"><h1>Marbrerie à Alger : Cesar Al Cham, à Dely Ibrahim</h1>
<p class="intro">Cesar Al Cham est une marbrerie installée à Dely Ibrahim, à Alger, depuis 2023. Nous concevons, fabriquons et posons des ouvrages en marbre et en pierre naturelle sur mesure, pour les maisons, les villas et les mosquées, partout en Algérie.</p>
<div class="cta"><a class="wa" href="${esc(waFr('Bonjour, je souhaite un devis de votre marbrerie à Alger.'))}" rel="nofollow">Demander un devis sur WhatsApp</a><a class="ph" href="tel:${PHONE}">Appeler : 0541 73 78 88</a></div>
<h2>Ce que nous fabriquons</h2>${catLinks('fr')}
<h2>De la photo à la pose</h2><ol><li>Vous nous envoyez une photo du lieu et les mesures sur WhatsApp, ou vous passez au showroom.</li><li>Nous préparons un dessin aux mesures, que vous validez avant la fabrication.</li><li>Vous recevez un devis détaillé (prix, délai, pose et transport).</li><li>Nous découpons, sculptons et finissons les pièces dans notre atelier de Blida.</li><li>Nous livrons et posons : sur place à Alger et environs, et selon le devis dans les autres wilayas.</li></ol>
<p>Pour savoir ce qui fait varier le prix, lisez <a href="/fr/comment-calculer-le-prix">comment nous calculons le prix</a>.</p>
<h2>Nos dernières réalisations</h2></div><div class="colgrid">${entryCards(recent, 'fr')}</div><div class="sp">
<h2>Venir au showroom</h2><p>36, Route Nationale, Dely Ibrahim, Alger. Du samedi au jeudi, de 9h00 à 17h00 ; fermé le vendredi.</p>
<h2>Questions fréquentes</h2>${qaHtml(QA_FR)}</div>`}));
  const tAr = 'الرخام في الجزائر العاصمة: معرض ومعمل | قيصر الشام';
  const dAr = 'قيصر الشام للحجر والرخام في دالي إبراهيم بالجزائر العاصمة: شمينه، أجران ومغاسل، نوافير، واجهات حجر ونحت CNC من معملنا. نخدم 69 ولاية. اتصل: 0541737888';
  let h = catPage('الرخام في الجزائر العاصمة | Marbrerie à Alger', 'rukham-aljazair-alasima', [], cats, slugs, settings);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(tAr)}</title>`).replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(dAr)}">`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(tAr)}">`).replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(dAr)}">`)
    .replace(/<link rel="alternate" hreflang="fr" href="[^"]*">/, `<link rel="alternate" hreflang="fr" href="${SITE}/fr/marbrerie-alger">`).replace('href="/fr/rukham-aljazair-alasima"', 'href="/fr/marbrerie-alger"')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script type="application/ld+json">${JSON.stringify([qaLd(QA_AR), crumbLd([['الرئيسية', '/'], ['الرخام في الجزائر العاصمة', '/rukham-aljazair-alasima']])])}</script>`)
    .replace('</head>', COLOR_CSS + SEO_CSS + '\n</head>')
    .replace(/<div class="crumbs">[\s\S]*?<\/div>/, '<div class="crumbs"><a href="/">الرئيسية</a> › الرخام في الجزائر العاصمة</div>')
    .replace(/<h1>[\s\S]*?<\/h1>/, '<h1>الرخام في الجزائر العاصمة: قيصر الشام للحجر والرخام</h1>')
    .replace(/<p class="intro">[\s\S]*?<\/p>/, '<p class="intro">قيصر الشام للحجر والرخام ورشة رخام وحجر طبيعي في دالي إبراهيم بالجزائر العاصمة منذ 2023. نصمّم ونصنع ونركّب أعمال الرخام والحجر حسب الطلب للمنازل والفلل والمساجد في جميع ولايات الجزائر.</p>')
    .replace(/<section class="grid">[\s\S]*?<\/section>/, () => `<div class="sp"><h2>ما نصنعه</h2>${catLinks('ar')}
<h2>من الصورة إلى التركيب</h2><ol><li>ترسل لنا صورة المكان والقياسات على واتساب، أو تزور المعرض.</li><li>نجهّز رسمًا بالقياسات توافق عليه قبل التصنيع.</li><li>تستلم عرض سعر مفصّلًا: السعر، والمدة، والتركيب والنقل.</li><li>نقصّ القطع وننحتها ونشطّبها في معملنا بالبليدة.</li><li>نسلّم ونركّب: في المكان بالعاصمة وما حولها، وحسب عرض السعر في الولايات الأخرى.</li></ol>
<p>لمعرفة ما يغيّر السعر، اقرأ <a href="/kayfa-nahsib-assir">كيف نحسب السعر</a>.</p><h2>آخر أعمالنا</h2></div><div class="colgrid">${entryCards(recent, 'ar')}</div><div class="sp">
<h2>زيارة المعرض</h2><p>36 الطريق الوطني، دالي إبراهيم، الجزائر العاصمة. من السبت إلى الخميس، من 9:00 إلى 17:00، ومغلق يوم الجمعة.</p>
<h2>أسئلة شائعة</h2>${qaHtml(QA_AR)}</div>`)
    .replace(/<script>document\.querySelectorAll\('a\.lb'\)[\s\S]*?<\/script>/, '');
  wr('rukham-aljazair-alasima.html', h);
  SEO_PAGES.push('/rukham-aljazair-alasima', '/fr/marbrerie-alger');
}
{ // 2) Marbre blanc en Algérie
  const white = byColor[2].slice(0, 12);
  const QA = [
    ['Le marbre blanc convient-il à une salle de bains ?', 'Oui, c’est un choix courant pour les vasques, les plans et les murs. Un produit hydrofuge limite les taches ; pour l’entretien courant, voyez notre article sur l’entretien d’une vasque en marbre.'],
    ['Peut-on sculpter le marbre blanc ?', 'Oui. Nous le sculptons à la machine CNC : rosaces, guirlandes, encadrements et motifs sur mesure.'],
    ['Quel est le prix du marbre blanc ?', 'Il dépend du marbre choisi, des dimensions, de l’épaisseur, de la sculpture et de la pose. Envoyez-nous une photo et les mesures sur WhatsApp pour un prix approximatif.'],
  ];
  wr('fr/marbre-blanc-algerie.html', frLayout({title: 'Marbre blanc sur mesure en Algérie | Cesar Al Cham', desc: 'Vasques, cheminées, tables et décorations en marbre blanc veiné de gris, sculptées sur mesure à Alger. Photos de nos réalisations et devis sur WhatsApp : 0541 73 78 88.', path: '/fr/marbre-blanc-algerie', arPath: null, og: white[0] ? abs(imgUrl(white[0].it)) : '',
    schema: [BIZ_FR_LD, qaLd(QA), crumbLd([['Accueil', '/fr/'], ['Couleurs', '/fr/couleurs'], ['Marbre blanc en Algérie', '/fr/marbre-blanc-algerie']])],
    body: `${COLOR_CSS}${SEO_CSS}<div class="crumbs"><a href="/fr/">Accueil</a> › <a href="/fr/couleurs">Couleurs</a> › Marbre blanc</div><div class="sp"><h1>Marbre blanc en Algérie</h1>
<p class="intro">Le marbre blanc veiné de gris donne un rendu clair et soigné. Chez Cesar Al Cham, à Dely Ibrahim (Alger), nous le travaillons sur mesure, du dessin à la pose, pour toute l’Algérie.</p>
<div class="cta"><a class="wa" href="${esc(waFr('Bonjour, je souhaite un devis pour un ouvrage en marbre blanc.'))}" rel="nofollow">Demander un devis sur WhatsApp</a><a class="ph" href="tel:${PHONE}">Appeler : 0541 73 78 88</a></div>
<h2>Où l’utiliser</h2><ul><li>Salles de bains : vasques, plans et habillage mural.</li><li>Cheminées et encadrements sculptés.</li><li>Tables et plans de cuisine.</li><li>Décorations et pièces sculptées pour villas et mosquées.</li></ul>
<h2>Nos réalisations en marbre blanc</h2></div>${white.length ? `<div class="colgrid">${colorCards(2, 'fr')}</div>` : '<p>Photos bientôt disponibles.</p>'}<div class="sp">
<h2>Finition et entretien</h2><p>Le poli brillant met en valeur les veines ; le mat convient aux sols et aux zones de passage. Un nettoyage doux à l’eau et un produit hydrofuge suffisent le plus souvent : lisez <a href="/fr/articles/entretenir-vasque-en-marbre">comment entretenir une vasque en marbre</a>.</p>
<p>Vous hésitez entre plusieurs teintes ? Comparez nos <a href="/fr/couleurs">couleurs de marbre</a>.</p>
<h2>Questions fréquentes</h2>${qaHtml(QA)}</div>`}));
  SEO_PAGES.push('/fr/marbre-blanc-algerie');
}
{ // 3) Projet depuis la France (diaspora)
  const QA = [
    ['Puis-je suivre mon projet sans venir en Algérie ?', 'Oui. Tout se fait sur WhatsApp : photos, mesures, dessin, devis et validation. Un proche peut aussi passer au showroom de Dely Ibrahim pour voir les pierres.'],
    ['Qui prend les mesures sur place ?', 'À Alger et environs, nous venons les prendre nous-mêmes. Ailleurs, un proche ou votre entrepreneur nous les envoie, et nous les vérifions avec lui avant la fabrication.'],
    ['Comment se fait le paiement ?', 'Le paiement se fait en Algérie : en espèces, par la poste ou par virement bancaire.'],
    ['Livrez-vous dans toute l’Algérie ?', 'Oui, nous servons les 69 wilayas. La livraison et la pose sont précisées dans le devis.'],
  ];
  wr('fr/projet-marbre-algerie-depuis-la-france.html', frLayout({title: 'Projet en marbre en Algérie depuis la France | Cesar Al Cham', desc: 'Vous vivez en France et construisez en Algérie ? Façade, cheminée, salle de bains en marbre : dessin, devis et suivi sur WhatsApp, fabrication et pose par Cesar Al Cham.', path: '/fr/projet-marbre-algerie-depuis-la-france', arPath: null, og: recent[0] ? abs(imgUrl(recent[0].it)) : '',
    schema: [BIZ_FR_LD, qaLd(QA), crumbLd([['Accueil', '/fr/'], ['Projet depuis la France', '/fr/projet-marbre-algerie-depuis-la-france']])],
    body: `${COLOR_CSS}${SEO_CSS}<div class="crumbs"><a href="/fr/">Accueil</a> › Projet depuis la France</div><div class="sp"><h1>Votre projet en marbre en Algérie, suivi depuis la France</h1>
<p class="intro">Vous vivez en France, en Belgique ou ailleurs, et vous construisez ou rénovez une maison en Algérie ? Nous réalisons votre façade en pierre, votre cheminée ou votre salle de bains en marbre, et vous suivez chaque étape à distance.</p>
<div class="cta"><a class="wa" href="${esc(waFr('Bonjour, je vis à l’étranger et je souhaite un devis pour un projet en Algérie (wilaya de ...).'))}" rel="nofollow">Écrire sur WhatsApp</a><a class="ph" href="tel:+213541737888">Appeler : +213 541 73 78 88</a></div>
<h2>Comment ça se passe</h2><ol><li>Envoyez-nous sur WhatsApp les photos du chantier, les mesures et la wilaya.</li><li>Nous vous proposons des modèles et préparons un dessin aux mesures.</li><li>Vous recevez le devis détaillé et vous validez à distance.</li><li>Nous fabriquons les pièces dans notre atelier.</li><li>Nous livrons et posons selon le devis.</li></ol>
<div class="note">Un proche sur place ? Il peut passer au showroom de Dely Ibrahim (36, Route Nationale), du samedi au jeudi de 9h00 à 17h00, pour voir les pierres et les couleurs.</div>
<h2>Ce que nous pouvons réaliser</h2>${catLinks('fr')}
<h2>Quelques réalisations</h2></div><div class="colgrid">${entryCards(recent, 'fr')}</div><div class="sp">
<h2>Questions fréquentes</h2>${qaHtml(QA)}
<p>Voir aussi : <a href="/fr/zones-d-intervention">nos zones d’intervention</a> et <a href="/fr/comment-calculer-le-prix">comment nous calculons le prix</a>.</p></div>`}));
  SEO_PAGES.push('/fr/projet-marbre-algerie-depuis-la-france');
}
// صفحات المحتوى الثابتة (tools/build-pages.mjs) بالـ sitemap
const staticPages = fs.existsSync(path.join(ROOT, 'data/static-pages.json')) ? JSON.parse(rd('data/static-pages.json')) : [];

const day = t => t ? new Date(t).toISOString().slice(0, 10) : today;
const lastOf = list => day(Math.max(0, ...list.map(it => it.createdAt || 0)) || 0);
const urlE = (loc, lm, pr, imgs = []) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lm}</lastmod>\n    <priority>${pr}</priority>\n${imgs.slice(0, 50).map(x => `    <image:image><image:loc>${esc(abs(x.src))}</image:loc><image:title>${esc(x.title)}</image:title></image:image>\n`).join('')}  </url>`;
const imgsOf = (list, c) => list.map(it => ({src: imgUrl(it), title: altOf(it, c)})).filter(x => x.src);
const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[urlE(SITE + '/', lastOf(items), '1.0'), urlE(SITE + '/works', lastOf(items), '0.9', items.slice(0, 50).map(it => ({src: imgUrl(it), title: altOf(it, String(it.category || '').trim())})).filter(x => x.src)), urlE(SITE + '/videos', today, '0.7'), ...(featOn ? [urlE(SITE + '/a3mal-mumayyaza', today, '0.7')] : []), urlE(SITE + '/taghlif-wajihat-hajar', '2026-10-31', '0.9'), urlE(SITE + '/pret', '2026-11-07', '0.9', Array.from({length:10},(_, i) => ({src: `/img/ads/2026-11-pret/pret-${String(i+1).padStart(2,'0')}.jpg`, title: 'قطع رخامية جاهزة للتسليم - قيصر الشام'}))), urlE(SITE + '/fr/pret', '2026-11-07', '0.8'),
  ...cats.map(c => urlE(`${SITE}/${slugs[c]}`, lastOf(byCat.get(c)), '0.8', imgsOf(byCat.get(c), c))),
  urlE(SITE + '/fr/', lastOf(items), '0.9'), urlE(SITE + '/fr/works', lastOf(items), '0.8'), urlE(SITE + '/fr/videos', today, '0.6'),
  ...cats.map(c => urlE(`${SITE}/fr/${slugs[c]}`, lastOf(byCat.get(c)), '0.7', imgsOf(byCat.get(c), c))),
  ...SEO_PAGES.map(u => urlE(SITE + u, lastOf(items), '0.8')),
  ...staticPages.map(u => urlE(SITE + u, '2026-11-29', u.includes('/maqalat/') || u.includes('/articles/') ? '0.6' : '0.7'))].join('\n')}
</urlset>
`;
// ما منغيّر التاريخ إذا ما في شي جديد
const old = fs.existsSync(path.join(ROOT, 'sitemap.xml')) ? rd('sitemap.xml') : '';
const strip = s => s.replace(/<lastmod>[^<]*<\/lastmod>/g, '');
if (strip(old) !== strip(sm)) wr('sitemap.xml', sm);
console.log('categories:', cats.length, 'items:', items.length, 'videos:', videos.length);
