// /yv/<ملف>.mp4 — يمرّر فيديوهات «جدولة يوتيوب» (المعالَجة على GitHub) إلى الموقع بنوع video/mp4 ودعم التقديم والتأخير.
// لا يقبل إلا اسم ملف بسيط من إصدار ytq-out في مستودع الموقع.
const BASE = 'https://github.com/caysaralsham/cesaralsham/releases/download/ytq-out/';
export async function onRequest({ request, params }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method', { status: 405 });
  const name = [].concat(params.name || []).join('/');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(mp4|jpg)$/.test(name)) return new Response('not found', { status: 404 });
  const h = {}; const rg = request.headers.get('range'); if (rg) h.range = rg;
  const r = await fetch(BASE + name, { method: request.method, headers: h, redirect: 'follow', cf: { cacheEverything: true, cacheTtl: 86400 } });
  if (!(r.status === 200 || r.status === 206)) return new Response('not found', { status: r.status === 404 ? 404 : 502 });
  const o = new Headers();
  o.set('content-type', name.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4'); o.set('accept-ranges', 'bytes'); o.set('cache-control', 'public, max-age=86400');
  for (const k of ['content-length', 'content-range', 'etag', 'last-modified']) { const v = r.headers.get(k); if (v) o.set(k, v); }
  return new Response(request.method === 'HEAD' ? null : r.body, { status: r.status, headers: o });
}
