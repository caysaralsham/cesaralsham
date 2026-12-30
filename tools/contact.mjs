// صفحة «من نحن وتواصل معنا» المستقلة: /contact و /fr/contact (يستدعيها build-seo.mjs)
import {arHeader, HEADER_ASSETS, HEADER_JS} from './site-header.mjs';

const MAP = 'https://www.google.com/maps?cid=9304963512715322872';
const BASE = `body{margin:0;font-family:'Cairo',Tahoma,sans-serif;color:#2E1C10;background:#2A190D;line-height:1.8}
*{box-sizing:border-box}a{color:inherit;text-decoration:none}img{max-width:100%;display:block}`;
const CSS = `.cp{max-width:1100px;margin:0 auto;padding:40px 20px 56px;display:grid;grid-template-columns:1fr 1fr;gap:56px;color:#E6D6BC}
.cp h1,.cp h2{color:#fff;font-size:30px;font-weight:900;line-height:1.35;margin:0 0 14px}
.cp p{color:#D9C6A5;font-size:15.5px;margin:0 0 24px}
.stats{display:flex;gap:34px;margin:0 0 26px}.stats b{display:block;font-size:28px;font-weight:900;color:#D9B98C}.stats span{font-size:12.5px;color:#C9B08F}
.cp .photo{width:100%;height:240px;object-fit:cover;border-radius:14px}
.rows{margin:0 0 22px;border-top:1px solid rgba(217,185,140,.28)}
.row{display:flex;justify-content:space-between;gap:16px;padding:14px 0;border-bottom:1px solid rgba(217,185,140,.28)}
.row span{color:#C9B08F;font-size:13px}.row b{color:#fff;font-size:15.5px;text-align:end}
.wa-btn{display:block;text-align:center;background:#16774A;color:#fff;font-weight:900;font-size:16px;padding:13px;border-radius:12px;margin:0 0 22px}
.cp iframe{width:100%;height:230px;border:0;border-radius:14px;display:block}
.maplink{display:block;text-align:center;margin-top:12px;color:#E3BE8E;font-weight:800}
.cp a:focus-visible{outline:2px solid #E3BE8E;outline-offset:3px}
footer{text-align:center;color:#C9B08F;padding:28px 20px;font-size:13px;border-top:1px solid rgba(217,185,140,.2)}
@media(max-width:860px){.cp{grid-template-columns:1fr;gap:42px;padding-top:28px}.cp .photo{height:190px}}`;

const T = {
  ar: {lang: 'ar', dir: 'rtl', title: 'من نحن وتواصل معنا | قيصر الشام للحجر والرخام',
    desc: 'تعرّف على قيصر الشام للحجر والرخام في دالي إبراهيم، الجزائر العاصمة، وتواصل معنا هاتفيًا أو عبر واتساب على 0541737888.',
    about: 'من نحن', contact: 'تواصل معنا', years: 'سنوات خبرة', done: 'مشروع منجز', natural: 'رخام وحجر طبيعي',
    phone: 'الهاتف', address: 'العنوان', addr: '36 الطريق الوطني، دالي إبراهيم، الجزائر', hours: 'أوقات العمل', hoursV: 'السبت – الخميس، 9:00 – 17:00',
    wa: 'راسلنا على واتساب', map: 'فتح الموقع في خرائط Google', mapT: 'موقعنا على الخريطة'},
  fr: {lang: 'fr', dir: 'ltr', title: 'À propos et contact | Cesar Al Cham, marbre à Alger',
    desc: 'Découvrez Cesar Al Cham, marbre et pierre naturelle à Dely Ibrahim (Alger). Contactez-nous par téléphone ou WhatsApp au 0541 73 78 88.',
    about: 'Qui sommes-nous', contact: 'Contact', years: 'ans d’expérience', done: 'projets réalisés', natural: 'marbre et pierre naturelle',
    phone: 'Téléphone', address: 'Adresse', addr: '36, Route Nationale, Dely Ibrahim, Alger', hours: 'Horaires', hoursV: 'Samedi – jeudi, 9h00 – 17h00',
    wa: 'Écrivez-nous sur WhatsApp', map: 'Ouvrir dans Google Maps', mapT: 'Notre emplacement sur la carte'},
};
const FR_TEXT = 'Cesar Al Cham est spécialisée dans la conception, la sculpture et la pose de pierre et de marbre aux plus hauts standards de qualité, des cheminées et vasques aux colonnes et murs sculptés. Nous associons le savoir-faire traditionnel à la précision moderne pour des pièces durables.';
const AR_TEXT = 'قيصر الشام للحجر والرخام — شركة جزائرية متخصصة في تصميم ونحت وتركيب الحجر والرخام بأعلى معايير الجودة، من المداخن والمغاسل إلى الأعمدة والحوائط المنحوتة. نجمع بين الحرفية التقليدية والدقة الحديثة لنقدم قطعاً تدوم.';

export function contactPage({ROOT, lang, SITE, WA, PHONE, esc, settings, projects, footer, frLayout}) {
  const t = T[lang], url = SITE + '/contact';
  // النص في اللوحة قد يكون «عربي | Français»
  const [arText, frText] = String(settings.aboutText || AR_TEXT).split('|').map(x => x.trim());
  const text = lang === 'fr' ? (frText || FR_TEXT) : arText;
  const main = `<main class="cp">
  <section>
    <h1>${t.about}</h1>
    <p>${esc(text)}</p>
    <div class="stats"><div><b dir="ltr">+15</b><span>${t.years}</span></div><div><b dir="ltr">${esc(projects)}</b><span>${t.done}</span></div><div><b dir="ltr">100%</b><span>${t.natural}</span></div></div>
    ${settings.aboutImg ? `<img class="photo" src="${esc(settings.aboutImg)}" alt="${esc(t.about)}" width="800" height="600">` : ''}
  </section>
  <section>
    <h2>${t.contact}</h2>
    <div class="rows">
      <div class="row"><span>${t.phone}</span><b><a href="tel:${PHONE}" dir="ltr">0541 73 78 88</a></b></div>
      <div class="row"><span>${t.address}</span><b>${t.addr}</b></div>
      <div class="row"><span>${t.hours}</span><b>${t.hoursV}</b></div>
    </div>
    <a class="wa-btn" href="https://wa.me/${WA}" rel="nofollow">${t.wa}</a>
    <iframe title="${t.mapT}" src="${MAP}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
    <a class="maplink" href="${MAP}" target="_blank" rel="noopener">${t.map}</a>
  </section>
</main>`;
  if (lang === 'fr') return frLayout({title: t.title, desc: t.desc, path: '/fr/contact', arPath: '/contact',
    body: `<style>${CSS}.cp{background:#2A190D;border-radius:18px;margin-top:22px}</style>${main}`});
  return `<!DOCTYPE html>
<html lang="${t.lang}" dir="${t.dir}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="ar" href="${SITE}/contact"><link rel="alternate" hreflang="fr" href="${SITE}/fr/contact">
<link rel="icon" href="/img/site/243fa7c39e4b.jpg">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800;900&display=swap" rel="stylesheet">
<style>${BASE}
${CSS}</style>
${HEADER_ASSETS}
</head>
<body>
${arHeader(ROOT, {active: 'contact', frHref: '/fr/contact'})}
${main}
${footer}
${HEADER_JS}<script src="/js/my-back.js" defer></script><script src="/js/wa-count.js" defer></script><script src="/js/gads.js" defer></script>
</body>
</html>
`;
}
