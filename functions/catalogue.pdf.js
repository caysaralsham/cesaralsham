// GET /catalogue.pdf — كتالوج الأعمال للتحميل (رابط ثابت على الموقع).
// الملف نفسه محفوظ بإصدار «catalogue» على GitHub، وبيتبدّل كل ما تكبس «نشر الكتالوج» بأدواتي.
const SRC = 'https://github.com/caysaralsham/cesaralsham/releases/download/catalogue/catalogue.pdf';

export async function onRequestGet({ request }) {
  const r = await fetch(SRC, { cf: { cacheTtl: 600, cacheEverything: true } });
  if (!r.ok) return Response.redirect(new URL('/katalog/', request.url).toString(), 302);
  const h = new Headers();
  h.set('content-type', 'application/pdf');
  h.set('content-disposition', 'inline; filename="Cesar-Alcham-Catalogue.pdf"');
  h.set('cache-control', 'public, max-age=600');
  const len = r.headers.get('content-length'); if (len) h.set('content-length', len);
  return new Response(r.body, { status: 200, headers: h });
}
