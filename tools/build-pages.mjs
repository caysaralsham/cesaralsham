// يبني صفحات المحتوى الثابتة (كيف نحسب السعر، مناطق عملنا، المقالات) بالعربية والفرنسية
// بنفس رأس وذيل صفحات الموقع. التشغيل: node tools/build-pages.mjs
// النص هنا هو المصدر: أي تعديل على هذه الصفحات يكون هنا ثم نعيد التشغيل.
import fs from 'node:fs';
import path from 'node:path';
import {REGIONS, areaServed, HOURS} from './wilayas.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://cesar-alcham.com';
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wr = (f, s) => { if (typeof s === 'string') s = s.replace(/مدفأة/g, 'شمينه'); if (typeof s === 'string' && s.includes('class="brand"') && !s.includes('brand-lux.css') && s.includes('</head>')) s = s.replace('</head>', '<link rel="stylesheet" href="/css/brand-lux.css?v=1">\n</head>'); const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), {recursive: true}); if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== s) { fs.writeFileSync(p, s); console.log('wrote', f); } };
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WA = '213541737888';
const wa = t => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
const TODAY = '2026-11-29';

// ---------- القوالب: رأس وذيل صفحة عربية وصفحة فرنسية موجودتين ----------
const AR_SRC = rd('taghlif-wajihat-hajar.html');
const FR_SRC = rd('tools/fr-shell.html');

const PAGE_CSS = `<style>
.doc{max-width:780px;margin:0 auto;padding:8px 18px 40px;font-size:16.5px;line-height:2}
.doc h1{font-size:clamp(25px,4vw,36px);font-weight:900;line-height:1.35;margin:18px 0 10px;color:var(--ink)}
.doc .lead{font-size:18px;color:#5b4636;margin:0 0 22px}
.doc h2{font-size:21px;font-weight:800;color:var(--gold-deep);margin:30px 0 8px;line-height:1.5}
.doc h3{font-size:17px;font-weight:800;margin:18px 0 4px}
.doc p{margin:0 0 12px}.doc ul,.doc ol{margin:0 0 14px;padding-inline-start:22px}.doc li{margin-bottom:6px}
.doc a:not(.cta){color:var(--gold-deep);text-decoration:underline;text-underline-offset:3px}
.doc .meta{font-size:13.5px;color:#7a6452;margin:-4px 0 18px}
.doc .note{border-inline-start:4px solid var(--gold);background:#F5ECDD;padding:12px 16px;border-radius:0 12px 12px 0;margin:18px 0}
[dir="ltr"] .doc .note{border-radius:0 12px 12px 0}
.doc dl{margin:0 0 14px}.doc dt{font-weight:800;margin-top:12px}.doc dd{margin:0 0 4px;color:#4a3626}
.doc details{border:1px solid var(--line);border-radius:12px;padding:10px 16px;margin:0 0 10px;background:#fff}
.doc summary{cursor:pointer;font-weight:800}.doc details p{margin:8px 0 2px}
.doc .cta{display:inline-flex;align-items:center;gap:8px;background:#1F8F55;color:#fff!important;padding:12px 22px;border-radius:12px;font-weight:800;text-decoration:none;margin:6px 0}
.doc .cta:hover{background:#18744A}.doc .cta:focus-visible,.doc a:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
.doc .ctabox{text-align:center;margin:28px 0 8px;padding:20px 16px;border:1px solid var(--line);border-radius:16px;background:#fff}
.doc .ctabox p{margin:0 0 8px}
.doc .alist{list-style:none;padding:0;margin:0}.doc .alist li{border-bottom:1px solid var(--line);padding:14px 0}.doc .alist li:last-child{border-bottom:0}
.doc .alist a{font-weight:800;font-size:18px;text-decoration:none}.doc .alist p{margin:4px 0 0;color:#5b4636;font-size:15px}
.doc~.morelinks{max-width:780px;margin:0 auto 10px;padding:0 18px;font-size:14px;display:flex;flex-wrap:wrap;justify-content:flex-start;gap:6px 18px}.doc~.morelinks a{color:var(--gold-deep);font-weight:700;padding:4px 0;font-size:14px}.doc~.morelinks a::after{display:none}
.doc .wl details{padding:8px 16px}.doc .wl summary small{font-weight:600;color:#7a6452}
.doc .wl ul{list-style:none;padding:0;margin:10px 0 4px;display:flex;flex-wrap:wrap;gap:8px}
.doc .wl li{margin:0;padding:4px 12px;border:1px solid var(--line);border-radius:999px;background:#FBF6EE;font-size:14.5px;line-height:1.7;white-space:nowrap}
.doc .cta bdi,.doc .cta span[dir]{white-space:nowrap}@media(max-width:520px){.doc .cta{flex-wrap:wrap;justify-content:center;text-align:center}}
</style>`;

function shellAr(p){
  let h = AR_SRC.slice(0, AR_SRC.indexOf('<main>'));
  const tail = AR_SRC.slice(AR_SRC.indexOf('</main>') + '</main>'.length);
  const url = SITE + p.path;
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}">`)
    .replace(/<link rel="alternate" hreflang="ar"[^>]*>/, `<link rel="alternate" hreflang="ar" href="${url}">` + (p.fr ? `<link rel="alternate" hreflang="fr" href="${SITE + p.fr}"><link rel="alternate" hreflang="x-default" href="${url}">` : ''))
    .replace(/<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${p.article ? 'article' : 'website'}">`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(p.title)}">`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(p.desc)}">`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}">`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(p.desc)}">`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(p.schema)}</script>`)
    .replace(' class="active"', '')
    .replace(/<a href="[^"]*" hreflang="fr" lang="fr" class="lang-btn"/, `<a href="${p.fr || '/fr/'}" hreflang="fr" lang="fr" class="lang-btn"`)
    .replace('</head>', PAGE_CSS + '\n</head>');
  return h + '<main>\n' + p.body + '\n</main>' + tail;
}
function shellFr(p){
  let h = FR_SRC.slice(0, FR_SRC.indexOf('<main'));
  const tail = FR_SRC.slice(FR_SRC.indexOf('</main>') + '</main>'.length);
  const url = SITE + p.path;
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(p.desc)}">`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}">`)
    .replace(/<link rel="alternate" hreflang="fr"[^>]*><link rel="alternate" hreflang="ar"[^>]*><link rel="alternate" hreflang="x-default"[^>]*>/, `<link rel="alternate" hreflang="fr" href="${url}"><link rel="alternate" hreflang="ar" href="${SITE + p.ar}"><link rel="alternate" hreflang="x-default" href="${SITE + p.ar}">`)
    .replace(/<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${p.article ? 'article' : 'website'}">`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(p.title)}">`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(p.desc)}">`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}">`)
    .replace(/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${SITE}/img/site/og-card.jpg">`)
    // بيانات وتنسيق صفحة «القطع الجاهزة» ما إلها علاقة: بتنشال
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*<style>[\s\S]*?<\/style>/, `<script type="application/ld+json">${JSON.stringify(p.schema)}</script>`)
    .replace(/<a class="lang" href="[^"]*"/, `<a class="lang" href="${p.ar}"`)
    .replace('</head>', PAGE_CSS + '\n</head>');
  return h + '<main>\n' + p.body + '\n</main>' + tail;
}

// ---------- أجزاء مشتركة ----------
const BIZ_AR = {'@type': 'HomeAndConstructionBusiness', name: 'قيصر الشام للحجر والرخام', url: SITE + '/', telephone: '+213541737888', address: {'@type': 'PostalAddress', streetAddress: '36 Route Nationale', addressLocality: 'دالي إبراهيم', addressRegion: 'الجزائر', addressCountry: 'DZ'}};
const BIZ_FR = {'@type': 'HomeAndConstructionBusiness', name: 'Cesar Al Cham — Marbre et Pierre', url: SITE + '/fr/', telephone: '+213541737888', address: {'@type': 'PostalAddress', streetAddress: '36, Route Nationale', addressLocality: 'Dely Ibrahim', addressRegion: 'Alger', addressCountry: 'DZ'}};
const crumbs = (items) => ({'@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({'@type': 'ListItem', position: i + 1, name: n, item: SITE + u}))});
const faqLd = qa => ({'@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a}}))});
const faqHtml = qa => qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n');
const WA_IC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2z"/></svg>';
const ctaAr = (msg, line) => `<div class="ctabox"><p>${line}</p><a class="cta" href="${wa(msg)}" target="_blank" rel="noopener">${WA_IC}راسلنا على واتساب: <bdi dir="ltr">0541 73 78 88</bdi></a></div>`;
const ctaFr = (msg, line) => `<div class="ctabox"><p>${line}</p><a class="cta" href="${wa(msg)}" target="_blank" rel="noopener">${WA_IC}Écrivez-nous sur WhatsApp : <span dir="ltr">0541 73 78 88</span></a></div>`;
const MORE_AR = `<div class="morelinks" role="navigation" aria-label="صفحات مفيدة"><a href="/kayfa-nahsib-assir">كيف نحسب السعر</a><a href="/alwan">ألوان الرخام</a><a href="/manatiq-amalina">مناطق عملنا</a><a href="/maqalat/">مقالات</a><a href="/works">أعمالنا</a></div>`;
const MORE_FR = `<div class="morelinks" role="navigation" aria-label="Pages utiles"><a href="/fr/comment-calculer-le-prix">Comment nous calculons le prix</a><a href="/fr/couleurs">Couleurs de marbre</a><a href="/fr/zones-d-intervention">Zones d’intervention</a><a href="/fr/articles/">Articles</a><a href="/fr/works">Nos réalisations</a></div>`;

// ================= 1) كيف نحسب السعر =================
const PRICE_QA_AR = [
  ['لماذا لا تضعون أسعاراً ثابتة على الموقع؟', 'لأن سعر كل عمل يتغيّر بنوع الحجر ولونه وقياساته وسماكته وكمية النحت فيه. نعطيك سعراً تقريبياً خلال وقت قصير بعد أن ترسل لنا صورة وقياسات على واتساب.'],
  ['هل السعر يشمل التركيب؟', 'نوضّح في عرض السعر هل يشمل التركيب والنقل أم لا، حسب نوع العمل ومكانه.'],
  ['ما طرق الدفع المتاحة؟', 'نقبل الدفع نقداً، أو عبر البريد، أو بتحويل بنكي.'],
];
const PRICE_QA_FR = [
  ['Pourquoi n’affichez-vous pas de prix fixes ?', 'Chaque ouvrage dépend de la pierre choisie, de sa couleur, des dimensions, de l’épaisseur et de la quantité de sculpture. Envoyez-nous une photo et les mesures sur WhatsApp : nous vous donnons un prix approximatif rapidement.'],
  ['La pose est-elle incluse ?', 'Le devis précise si la pose et le transport sont inclus, selon l’ouvrage et le lieu.'],
  ['Quels moyens de paiement acceptez-vous ?', 'Espèces, paiement par la poste ou virement bancaire.'],
];
const priceAr = {
  path: '/kayfa-nahsib-assir', fr: '/fr/comment-calculer-le-prix',
  title: 'كيف نحسب سعر أعمال الرخام والحجر | قيصر الشام',
  desc: 'ما الذي يحدد سعر واجهة حجر أو مغسلة أو شمينه رخام؟ نوع الحجر، القياسات، السماكة، النحت والتركيب. اطلب سعراً تقريبياً على واتساب 0541737888.',
  schema: [{'@context': 'https://schema.org', ...faqLd(PRICE_QA_AR)}, {'@context': 'https://schema.org', ...crumbs([['الرئيسية', '/'], ['كيف نحسب السعر', '/kayfa-nahsib-assir']])}],
  body: `<article class="doc">
<h1>كيف نحسب سعر عملك</h1>
<p class="lead">كل قطعة رخام أو حجر نصنعها حسب الطلب، لذلك يتحدّد سعرها من تفاصيلها. هذه العوامل التي ننظر إليها عند تجهيز عرض السعر.</p>
<h2>العوامل التي تحدّد السعر</h2>
<dl>
<dt>نوع الحجر أو الرخام ولونه</dt><dd>لكل نوع سعر مختلف للمتر، والألوان النادرة أغلى من الألوان المتوفرة دائماً.</dd>
<dt>القياسات وطريقة الحساب</dt><dd>نحسب حسب نوع العمل: بالمتر المربع للواجهات والأرضيات والجدران، وبالمتر الطولي للأطراف والكورنيش والدرج، وبالمتر المكعب للقطع المنحوتة من كتلة واحدة مثل الجرون والأعمدة.</dd>
<dt>السماكة</dt><dd>القطعة الأسمك تحتاج حجراً أكثر ووقتاً أطول في القص.</dd>
<dt>النحت والزخرفة</dt><dd>النحت بآلة CNC يزيد السعر حسب عمق الزخرفة ومساحتها. القطعة الملساء أرخص من المنحوتة.</dd>
<dt>التشطيب</dt><dd>لامع، أو مطفي، أو مخدوش: لكل تشطيب وقت عمل مختلف.</dd>
<dt>التركيب والنقل</dt><dd>يتغيّر حسب مكان العمل وارتفاعه وصعوبة الوصول إليه.</dd>
<dt>الكمية</dt><dd>كلما كبرت الكمية من نفس الموديل، انخفض سعر الوحدة.</dd>
</dl>
<h2>كيف تحصل على سعر تقريبي</h2>
<ol>
<li>أرسل لنا على واتساب صورة للمكان أو صورة للموديل الذي يعجبك.</li>
<li>أضف القياسات التقريبية: الطول والعرض، وعدد القطع.</li>
<li>نرسل لك سعراً تقريبياً، ثم نجهّز رسماً بالقياسات قبل التنفيذ لتوافق عليه.</li>
<li>بعد الموافقة نعطيك عرض سعر رسمي (Devis) بكل التفاصيل.</li>
</ol>
<div class="note">نصيحة: صورة واضحة من الأمام مع متر ظاهر فيها تساعدنا على إعطائك سعراً أدق من أول رسالة.</div>
${ctaAr('السلام عليكم، أريد سعراً تقريبياً لعمل رخام/حجر. هذه الصورة والقياسات:', 'جاهز؟ أرسل الصورة والقياسات ونردّ عليك بسعر تقريبي.')}
<h2>أسئلة شائعة عن السعر</h2>
${faqHtml(PRICE_QA_AR)}
</article>`,
};
const priceFr = {
  path: '/fr/comment-calculer-le-prix', ar: '/kayfa-nahsib-assir',
  title: 'Comment nous calculons le prix du marbre et de la pierre | Cesar Al Cham',
  desc: 'Ce qui fait le prix d’une façade en pierre, d’une vasque ou d’une cheminée en marbre : pierre, dimensions, épaisseur, sculpture, pose. Prix approximatif sur WhatsApp : 0541 73 78 88.',
  schema: [{'@context': 'https://schema.org', ...faqLd(PRICE_QA_FR)}, {'@context': 'https://schema.org', ...crumbs([['Accueil', '/fr/'], ['Comment nous calculons le prix', '/fr/comment-calculer-le-prix']])}],
  body: `<article class="doc">
<h1>Comment nous calculons le prix de votre ouvrage</h1>
<p class="lead">Chaque pièce en marbre ou en pierre est fabriquée sur mesure : son prix dépend de ses détails. Voici ce que nous regardons pour préparer votre devis.</p>
<h2>Ce qui détermine le prix</h2>
<dl>
<dt>La pierre et sa couleur</dt><dd>Chaque pierre a son prix au mètre ; les couleurs rares coûtent plus cher que celles toujours disponibles.</dd>
<dt>Les dimensions et l’unité de calcul</dt><dd>Au mètre carré pour les façades, sols et murs ; au mètre linéaire pour les bordures, corniches et marches ; au mètre cube pour les pièces taillées dans un seul bloc comme les vasques et les colonnes.</dd>
<dt>L’épaisseur</dt><dd>Une pièce plus épaisse demande plus de pierre et plus de temps de découpe.</dd>
<dt>La sculpture</dt><dd>La sculpture CNC augmente le prix selon la profondeur et la surface du motif. Une pièce lisse coûte moins qu’une pièce sculptée.</dd>
<dt>La finition</dt><dd>Polie, adoucie ou bouchardée : chaque finition demande un temps de travail différent.</dd>
<dt>La pose et le transport</dt><dd>Selon le lieu, la hauteur et l’accès au chantier.</dd>
<dt>La quantité</dt><dd>Plus il y a de pièces du même modèle, plus le prix unitaire baisse.</dd>
</dl>
<h2>Obtenir un prix approximatif</h2>
<ol>
<li>Envoyez-nous sur WhatsApp une photo du lieu ou du modèle qui vous plaît.</li>
<li>Ajoutez les mesures approximatives : longueur, largeur, nombre de pièces.</li>
<li>Nous vous envoyons un prix approximatif, puis un dessin coté à valider avant la fabrication.</li>
<li>Après validation, vous recevez un devis officiel détaillé.</li>
</ol>
<div class="note">Conseil : une photo nette prise de face, avec un mètre visible, nous permet de vous donner un prix plus juste dès le premier message.</div>
${ctaFr('Bonjour, je souhaite un prix approximatif pour un ouvrage en marbre/pierre. Voici la photo et les mesures :', 'Prêt ? Envoyez la photo et les mesures, nous répondons avec un prix approximatif.')}
<h2>Questions fréquentes sur le prix</h2>
${faqHtml(PRICE_QA_FR)}
</article>`,
};


// قائمة الولايات الـ69 حسب المنطقة (ظاهرة، قابلة للطي)
const wilayaList = lang => `<div class="wl">${REGIONS.map((r, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(lang === 'fr' ? r.fr : r.ar)} <small>(${r.list.length})</small></summary><ul>${r.list.map(([ar, fr]) => `<li>${esc(lang === 'fr' ? fr : ar)}</li>`).join('')}</ul></details>`).join('')}</div>`;

// ================= 2) مناطق عملنا =================
const areasAr = {
  path: '/manatiq-amalina', fr: '/fr/zones-d-intervention',
  title: 'مناطق عملنا: الجزائر العاصمة وكل الولايات | قيصر الشام للحجر والرخام',
  desc: 'محلّنا في دالي إبراهيم بالجزائر العاصمة. ننفّذ الواجهات والديكورات بالحجر والرخام في العاصمة وضواحيها ونوصّل لكل ولايات الجزائر.',
  schema: [{'@context': 'https://schema.org', ...BIZ_AR, openingHoursSpecification: HOURS, areaServed: areaServed('ar')}, {'@context': 'https://schema.org', ...crumbs([['الرئيسية', '/'], ['مناطق عملنا', '/manatiq-amalina']])}],
  body: `<article class="doc">
<h1>مناطق عملنا</h1>
<p class="lead">محلّنا في دالي إبراهيم بالجزائر العاصمة، ومنه نخدم العاصمة وضواحيها، ونوصّل أعمالنا لكل ولايات الجزائر.</p>
<h2>الجزائر العاصمة وضواحيها</h2>
<p>في العاصمة والبلديات القريبة من دالي إبراهيم نأتي للمعاينة وأخذ القياسات، ونركّب الواجهات والديكورات في المكان.</p>
<h2>باقي الولايات</h2>
<p>لباقي الولايات نشتغل عن بعد: ترسل لنا الصور والقياسات على واتساب، نجهّز الرسم وعرض السعر، ثم نصنع القطع ونرسلها إليك. نتفق معك على التركيب وطريقة النقل حسب الولاية وحجم العمل.</p>
<h2>الولايات التي نخدمها</h2>
<p>نخدم ولايات الجزائر الـ69 كلها. اضغط على المنطقة لعرض ولاياتها.</p>
${wilayaList('ar')}
<h2>زيارة المحل</h2>
<p>العنوان: 36 الطريق الوطني، دالي إبراهيم، الجزائر العاصمة. أوقات العمل من السبت إلى الخميس، من 9:00 إلى 17:00، والجمعة عطلة.</p>
${ctaAr('السلام عليكم، أنا من ولاية ... وأريد معاينة وسعراً لعمل رخام/حجر.', 'اكتب لنا ولايتك ونوع العمل، ونخبرك بالطريقة الأنسب لك.')}
</article>`,
};
const areasFr = {
  path: '/fr/zones-d-intervention', ar: '/manatiq-amalina',
  title: 'Zones d’intervention : Alger et toute l’Algérie | Cesar Al Cham',
  desc: 'Notre showroom est à Dely Ibrahim, Alger. Nous réalisons façades et décorations en pierre et marbre à Alger et environs, et livrons dans toutes les wilayas.',
  schema: [{'@context': 'https://schema.org', ...BIZ_FR, openingHoursSpecification: HOURS, areaServed: areaServed('fr')}, {'@context': 'https://schema.org', ...crumbs([['Accueil', '/fr/'], ['Zones d’intervention', '/fr/zones-d-intervention']])}],
  body: `<article class="doc">
<h1>Zones d’intervention</h1>
<p class="lead">Notre showroom est à Dely Ibrahim, Alger. De là, nous intervenons à Alger et dans ses environs, et nous livrons nos ouvrages dans toutes les wilayas.</p>
<h2>Alger et environs</h2>
<p>À Alger et dans les communes proches de Dely Ibrahim, nous venons prendre les mesures et nous posons les façades et décorations sur place.</p>
<h2>Les autres wilayas</h2>
<p>Pour les autres wilayas, nous travaillons à distance : vous nous envoyez photos et mesures sur WhatsApp, nous préparons le dessin et le devis, puis nous fabriquons et expédions les pièces. La pose et le transport sont convenus selon la wilaya et la taille du chantier.</p>
<h2>Les wilayas que nous servons</h2>
<p>Nous servons les 69 wilayas d’Algérie. Touchez une région pour voir ses wilayas.</p>
${wilayaList('fr')}
<h2>Nous rendre visite</h2>
<p>Adresse : 36, Route Nationale, Dely Ibrahim, Alger. Ouvert du samedi au jeudi, de 9h00 à 17h00 ; fermé le vendredi.</p>
${ctaFr('Bonjour, je suis de la wilaya de ... et je souhaite un devis pour un ouvrage en marbre/pierre.', 'Indiquez-nous votre wilaya et votre projet : nous vous proposons la meilleure solution.')}
</article>`,
};

// ================= 3) المقالات =================
const ARTICLES = [
  {
    slugAr: 'hajar-am-rukham-lilwajihat', slugFr: 'pierre-ou-marbre-pour-facade',
    titleAr: 'حجر طبيعي أم رخام للواجهة؟ الفرق وكيف تختار', titleFr: 'Pierre naturelle ou marbre pour une façade : comment choisir',
    descAr: 'مقارنة بسيطة بين الحجر الطبيعي والرخام لتغليف واجهات المنازل: المظهر، التحمّل في الخارج، التشطيب المناسب، والصيانة.',
    descFr: 'Comparatif simple entre pierre naturelle et marbre pour habiller une façade : aspect, tenue en extérieur, finition adaptée et entretien.',
    ar: `<p class="lead">أكثر سؤال نسمعه عند تغليف الواجهات: هل أختار الحجر الطبيعي أم الرخام؟ الاثنان حجران طبيعيان، لكن لكل واحد منهما مكان يناسبه أكثر.</p>
<h2>المظهر</h2>
<p>الحجر الطبيعي (مثل الحجر الجيري والترافرتين) له ملمس دافئ وألوان ترابية هادئة كالبيج والكريمي. الرخام عروقه أوضح ولمعته أعلى، فيعطي الواجهة طابعاً فخماً.</p>
<h2>التحمّل في الخارج</h2>
<p>الواجهة تتعرض للشمس والمطر وتغيّر الحرارة طوال السنة. الحجر الطبيعي بتشطيب غير لامع يتحمّل هذه الظروف ويحافظ على شكله. الرخام اللامع يفقد جزءاً من لمعته مع الوقت في الخارج، لذلك ننصح للواجهات بتشطيب مطفي أو مخدوش.</p>
<h2>التشطيب المناسب للواجهة</h2>
<ul>
<li><b>مطفي:</b> سطح ناعم بدون لمعة، يحافظ على مظهره في الخارج.</li>
<li><b>مخدوش:</b> سطح خشن قليلاً، يخفي الغبار وآثار المطر.</li>
<li><b>لامع:</b> أجمل في الداخل، ونستعمله في الخارج للتفاصيل الصغيرة فقط.</li>
</ul>
<h2>الزخرفة والنحت</h2>
<p>الاثنان يقبلان النحت بآلة CNC: إطارات النوافذ، الكورنيش، الأعمدة والأقواس. كثير من الواجهات تجمع الاثنين: حجر للمساحات الكبيرة ورخام للتفاصيل المنحوتة.</p>
<h2>الصيانة</h2>
<p>غسل الواجهة بالماء وفرشاة ناعمة مرة أو مرتين في السنة يكفي غالباً. وضع مادة عازلة للحجر يقلّل امتصاص الماء والبقع.</p>
<div class="note">الخلاصة: للمساحات الكبيرة في الواجهة اختر حجراً طبيعياً بتشطيب غير لامع، وأضف الرخام في التفاصيل التي تريدها أن تلفت النظر.</div>`,
    fr: `<p class="lead">C’est la question qu’on nous pose le plus pour une façade : pierre naturelle ou marbre ? Les deux sont des pierres naturelles, mais chacune a sa place.</p>
<h2>L’aspect</h2>
<p>La pierre naturelle (calcaire, travertin) a une texture chaleureuse et des tons doux comme le beige et le crème. Le marbre a des veines plus marquées et un éclat plus fort, qui donne un style luxueux.</p>
<h2>La tenue en extérieur</h2>
<p>Une façade subit le soleil, la pluie et les écarts de température toute l’année. La pierre naturelle avec une finition non polie résiste bien et garde son aspect. Le marbre poli perd une partie de son éclat avec le temps en extérieur : pour les façades, nous conseillons une finition adoucie ou bouchardée.</p>
<h2>La finition adaptée</h2>
<ul>
<li><b>Adoucie :</b> surface lisse et mate, qui garde son aspect dehors.</li>
<li><b>Bouchardée :</b> surface légèrement rugueuse, qui cache la poussière et les traces de pluie.</li>
<li><b>Polie :</b> plus belle en intérieur ; en extérieur, à réserver aux petits détails.</li>
</ul>
<h2>Sculpture et décor</h2>
<p>Les deux se sculptent en CNC : encadrements de fenêtres, corniches, colonnes et arcs. Beaucoup de façades combinent les deux : la pierre pour les grandes surfaces, le marbre pour les détails sculptés.</p>
<h2>L’entretien</h2>
<p>Un lavage à l’eau avec une brosse douce une à deux fois par an suffit en général. Un hydrofuge pour pierre limite l’absorption d’eau et les taches.</p>
<div class="note">En bref : pour les grandes surfaces, choisissez une pierre naturelle à finition non polie, et ajoutez le marbre dans les détails qui doivent attirer le regard.</div>`,
  },
  {
    slugAr: 'tanzif-mughasalat-rukham', slugFr: 'entretenir-vasque-en-marbre',
    titleAr: 'كيف تنظّف مغسلة الرخام وتحافظ عليها', titleFr: 'Comment nettoyer et entretenir une vasque en marbre',
    descAr: 'طريقة التنظيف اليومي لمغسلة الرخام، والمواد التي يجب تجنبها كالخل والليمون، وكيف تزيل البقع وتحمي الرخام.',
    descFr: 'Nettoyage quotidien d’une vasque en marbre, produits à éviter comme le vinaigre et le citron, comment enlever les taches et protéger le marbre.',
    ar: `<p class="lead">الرخام حجر طبيعي جميل، لكنه حسّاس للأحماض. بعناية بسيطة تبقى مغسلتك كما استلمتها سنوات طويلة.</p>
<h2>التنظيف اليومي</h2>
<ol>
<li>امسح المغسلة بقطعة قماش ناعمة مبلّلة بماء دافئ.</li>
<li>استعمل منظّفاً متعادلاً مخصّصاً للرخام، أو قطرات قليلة من صابون الأطباق الخفيف.</li>
<li>اشطف بالماء ثم جفّف بقطعة قماش جافة حتى لا تبقى آثار الماء.</li>
</ol>
<h2>ما يجب تجنّبه</h2>
<ul>
<li>الخل والليمون والمنظفات الحمضية: تأكل سطح الرخام وتترك بقعاً باهتة.</li>
<li>الجافيل والمنظفات القوية: تغيّر لون الرخام مع الوقت.</li>
<li>الإسفنج الخشن والسلك: يخدش اللمعة.</li>
<li>ترك العطور ومعجون الأسنان ومستحضرات التجميل على السطح لمدة طويلة.</li>
</ul>
<h2>إزالة البقع</h2>
<p>امسح أي سائل فور سقوطه. للبقع الدهنية ضع عجينة من بيكربونات الصوديوم والماء على البقعة، وغطّها واتركها ساعات، ثم اشطفها بلطف. إذا بقيت البقعة، تواصل معنا قبل أن تجرّب أي مادة قوية.</p>
<h2>الحماية</h2>
<p>مادة عازلة (Hydrofuge) للرخام كل سنة أو سنتين تقلّل امتصاص الماء والبقع. اختبرها: إذا سكبت قطرة ماء ولم تعد تبقى كحبّة على السطح، فقد حان وقت تجديدها.</p>
<div class="note">إذا فقدت المغسلة لمعتها، يمكن إعادة تلميعها. لا تحاول ذلك بآلة منزلية.</div>`,
    fr: `<p class="lead">Le marbre est une pierre naturelle magnifique mais sensible aux acides. Avec un peu de soin, votre vasque reste comme neuve pendant de longues années.</p>
<h2>Le nettoyage quotidien</h2>
<ol>
<li>Essuyez la vasque avec un chiffon doux imbibé d’eau tiède.</li>
<li>Utilisez un nettoyant au pH neutre spécial marbre, ou quelques gouttes de liquide vaisselle doux.</li>
<li>Rincez puis séchez avec un chiffon sec pour éviter les traces d’eau.</li>
</ol>
<h2>À éviter</h2>
<ul>
<li>Le vinaigre, le citron et les nettoyants acides : ils attaquent la surface et laissent des taches ternes.</li>
<li>L’eau de Javel et les produits agressifs : ils altèrent la couleur avec le temps.</li>
<li>Les éponges abrasives et la paille de fer : elles rayent le poli.</li>
<li>Laisser longtemps parfums, dentifrice et cosmétiques sur la surface.</li>
</ul>
<h2>Enlever une tache</h2>
<p>Essuyez tout liquide immédiatement. Pour une tache grasse, appliquez une pâte de bicarbonate de soude et d’eau, couvrez et laissez agir quelques heures, puis rincez doucement. Si la tache persiste, contactez-nous avant d’essayer un produit fort.</p>
<h2>La protection</h2>
<p>Un hydrofuge pour marbre tous les un à deux ans limite l’absorption d’eau et les taches. Faites le test : si une goutte d’eau ne perle plus à la surface, il est temps de le renouveler.</p>
<div class="note">Si la vasque a perdu son éclat, elle peut être repolie. N’essayez pas avec une machine domestique.</div>`,
  },
  {
    slugAr: 'nahat-cnc-ala-rukham', slugFr: 'sculpture-cnc-sur-marbre',
    titleAr: 'ما هو نحت CNC على الرخام والحجر؟', titleFr: 'La sculpture CNC sur marbre et pierre, c’est quoi ?',
    descAr: 'كيف تعمل آلة CNC في نحت الرخام والحجر، من الرسم إلى القطعة النهائية، ولماذا تعطي دقة وتكراراً أفضل.',
    descFr: 'Comment une machine CNC sculpte le marbre et la pierre, du dessin à la pièce finie, et pourquoi elle offre précision et régularité.',
    ar: `<p class="lead">كل القطع المنحوتة في أعمالنا، من الدرابزين إلى إطارات النوافذ والشمينيه، ننحتها بآلة CNC. هذه فكرة مبسّطة عن هذه التقنية.</p>
<h2>ما معنى CNC؟</h2>
<p>CNC آلة نحت يتحكّم فيها الكمبيوتر. بدل أن يحرّك الحرفي الأداة بيده، تتحرّك الأداة حسب رسم دقيق مُدخل إلى الكمبيوتر.</p>
<h2>من الرسم إلى القطعة</h2>
<ol>
<li><b>الرسم:</b> نجهّز تصميم القطعة بالقياسات، ونرسله لك لتوافق عليه.</li>
<li><b>البرمجة:</b> نحوّل الرسم إلى مسار تتبعه أداة النحت.</li>
<li><b>النحت:</b> تنحت الآلة الحجر طبقة بعد طبقة حتى تصل للعمق المطلوب.</li>
<li><b>التشطيب:</b> ننعّم القطعة ونلمّعها أو نتركها مطفية حسب الطلب.</li>
</ol>
<h2>لماذا CNC؟</h2>
<ul>
<li><b>الدقة:</b> القياس على الرسم هو القياس على القطعة.</li>
<li><b>التكرار:</b> عشرة أعمدة أو عشرون قطعة درابزين تخرج متطابقة.</li>
<li><b>حرية التصميم:</b> زخارف هندسية ونباتية وكتابة على اللوحات بأشكال يصعب تنفيذها يدوياً.</li>
</ul>
<h2>أنواع النحت على اللوحات</h2>
<ul>
<li><b>حفر:</b> الكتابة أو الشكل محفور داخل الحجر.</li>
<li><b>نافر:</b> الكتابة أو الشكل بارز فوق سطح الحجر.</li>
<li><b>مسح:</b> الكتابة أو الشكل وباقي اللوحة على مستوى واحد، قطعة واحدة.</li>
</ul>`,
    fr: `<p class="lead">Toutes les pièces sculptées de nos réalisations, des balustres aux encadrements de fenêtres et aux cheminées, sont sculptées en CNC. Voici l’essentiel de cette technique.</p>
<h2>CNC, ça veut dire quoi ?</h2>
<p>Une CNC est une machine de sculpture pilotée par ordinateur. Au lieu de guider l’outil à la main, la machine suit un dessin précis enregistré dans l’ordinateur.</p>
<h2>Du dessin à la pièce</h2>
<ol>
<li><b>Le dessin :</b> nous préparons le modèle coté et vous l’envoyons pour validation.</li>
<li><b>La programmation :</b> le dessin devient un parcours que l’outil va suivre.</li>
<li><b>La sculpture :</b> la machine taille la pierre couche par couche jusqu’à la profondeur voulue.</li>
<li><b>La finition :</b> la pièce est adoucie, puis polie ou laissée mate selon votre choix.</li>
</ol>
<h2>Pourquoi la CNC ?</h2>
<ul>
<li><b>La précision :</b> la cote du dessin est la cote de la pièce.</li>
<li><b>La régularité :</b> dix colonnes ou vingt balustres sortent identiques.</li>
<li><b>La liberté de dessin :</b> motifs géométriques, floraux et écritures sur plaques, difficiles à réaliser à la main.</li>
</ul>
<h2>Les types de gravure sur plaques</h2>
<ul>
<li><b>En creux :</b> le texte ou le motif est gravé dans la pierre.</li>
<li><b>En relief :</b> le texte ou le motif ressort de la surface.</li>
<li><b>Affleurant :</b> le texte ou le motif et le reste de la plaque sont au même niveau, d’une seule pièce.</li>
</ul>`,
  },
];
const fmtAr = '29 نوفمبر 2026', fmtFr = '29 novembre 2026';
const articlePages = ARTICLES.flatMap(a => {
  const pAr = '/maqalat/' + a.slugAr, pFr = '/fr/articles/' + a.slugFr;
  const ld = (lang, t, d, u, biz) => ({'@context': 'https://schema.org', '@type': 'BlogPosting', headline: t, description: d, inLanguage: lang, datePublished: TODAY, dateModified: TODAY, mainEntityOfPage: SITE + u, image: SITE + '/img/site/og-card.jpg', author: {'@type': 'Organization', name: biz.name, url: biz.url}, publisher: {'@type': 'Organization', name: biz.name, url: biz.url}});
  return [
    {lang: 'ar', path: pAr, fr: pFr, article: true, title: a.titleAr + ' | قيصر الشام', desc: a.descAr,
      schema: [ld('ar', a.titleAr, a.descAr, pAr, BIZ_AR), {'@context': 'https://schema.org', ...crumbs([['الرئيسية', '/'], ['مقالات', '/maqalat/'], [a.titleAr, pAr]])}],
      body: `<article class="doc">\n<h1>${esc(a.titleAr)}</h1>\n<p class="meta">قيصر الشام للحجر والرخام · <time datetime="${TODAY}">${fmtAr}</time></p>\n${a.ar}\n${ctaAr('السلام عليكم، قرأت مقال «' + a.titleAr + '» وعندي سؤال:', 'عندك سؤال عن عملك؟ اسألنا مباشرة.')}\n<p><a href="/maqalat/">كل المقالات</a></p>\n</article>`},
    {lang: 'fr', path: pFr, ar: pAr, article: true, title: a.titleFr + ' | Cesar Al Cham', desc: a.descFr,
      schema: [ld('fr', a.titleFr, a.descFr, pFr, BIZ_FR), {'@context': 'https://schema.org', ...crumbs([['Accueil', '/fr/'], ['Articles', '/fr/articles/'], [a.titleFr, pFr]])}],
      body: `<article class="doc" lang="fr">\n<h1>${esc(a.titleFr)}</h1>\n<p class="meta">Cesar Al Cham · <time datetime="${TODAY}">${fmtFr}</time></p>\n${a.fr}\n${ctaFr('Bonjour, j’ai lu l’article « ' + a.titleFr + ' » et j’ai une question :', 'Une question sur votre projet ? Posez-la-nous directement.')}\n<p><a href="/fr/articles/">Tous les articles</a></p>\n</article>`},
  ];
});
const blogAr = {
  path: '/maqalat/', fr: '/fr/articles/',
  title: 'مقالات عن الرخام والحجر الطبيعي | قيصر الشام',
  desc: 'نصائح عملية عن الرخام والحجر: اختيار حجر الواجهة، تنظيف مغسلة الرخام، ونحت CNC. من قيصر الشام للحجر والرخام، دالي إبراهيم.',
  schema: [{'@context': 'https://schema.org', '@type': 'Blog', name: 'مقالات قيصر الشام', url: SITE + '/maqalat/', inLanguage: 'ar', publisher: BIZ_AR}],
  body: `<article class="doc">\n<h1>مقالات عن الرخام والحجر</h1>\n<p class="lead">نصائح من عملنا اليومي تساعدك على الاختيار والعناية بأعمال الرخام والحجر.</p>\n<ul class="alist">\n${ARTICLES.map(a => `<li><a href="/maqalat/${a.slugAr}">${esc(a.titleAr)}</a><p>${esc(a.descAr)}</p></li>`).join('\n')}\n</ul>\n</article>`,
};
const blogFr = {
  path: '/fr/articles/', ar: '/maqalat/',
  title: 'Articles sur le marbre et la pierre naturelle | Cesar Al Cham',
  desc: 'Conseils pratiques sur le marbre et la pierre : choisir la pierre d’une façade, entretenir une vasque en marbre, la sculpture CNC. Cesar Al Cham, Dely Ibrahim.',
  schema: [{'@context': 'https://schema.org', '@type': 'Blog', name: 'Articles Cesar Al Cham', url: SITE + '/fr/articles/', inLanguage: 'fr', publisher: BIZ_FR}],
  body: `<article class="doc" lang="fr">\n<h1>Articles sur le marbre et la pierre</h1>\n<p class="lead">Des conseils tirés de notre travail quotidien pour bien choisir et bien entretenir vos ouvrages en marbre et en pierre.</p>\n<ul class="alist">\n${ARTICLES.map(a => `<li><a href="/fr/articles/${a.slugFr}">${esc(a.titleFr)}</a><p>${esc(a.descFr)}</p></li>`).join('\n')}\n</ul>\n</article>`,
};

// ---------- الكتابة ----------
const fileOf = p => (p.endsWith('/') ? p + 'index' : p).replace(/^\//, '') + '.html';
const AR_PAGES = [priceAr, areasAr, blogAr, ...articlePages.filter(p => p.lang === 'ar')];
const FR_PAGES = [priceFr, areasFr, blogFr, ...articlePages.filter(p => p.lang === 'fr')];
for (const p of AR_PAGES) wr(fileOf(p.path), shellAr(p));
for (const p of FR_PAGES) wr(fileOf(p.path), shellFr(p));
// قائمة الصفحات لـ sitemap (بيقراها build-seo.mjs)
wr('data/static-pages.json', JSON.stringify([...AR_PAGES, ...FR_PAGES].map(p => p.path).concat(['/alwan', '/fr/couleurs']), null, 1) + '\n');
