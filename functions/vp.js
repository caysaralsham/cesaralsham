// /vp?u=<رابط غلاف من تخزين Firebase للمشروع> — يُرجع الغلاف مصغّراً (640 بكسل) ومخزّناً طويلاً. محصور بصور معرض المشروع فقط.
const ALLOW = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/basel-7b29b\.(firebasestorage\.app|appspot\.com)\/o\/gallery%2F[^?]+\?alt=media(&token=[A-Za-z0-9-]+)?$/;
export async function onRequest({ request }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method', { status: 405 });
  const u = new URL(request.url).searchParams.get('u') || '';
  if (!ALLOW.test(u)) return new Response('not allowed', { status: 400 });
  const r = await fetch(u, { cf: { cacheEverything: true, cacheTtl: 2592000, image: { width: 640, quality: 72, fit: 'scale-down', format: 'jpeg' } } });
  if (!r.ok) return new Response('not found', { status: r.status === 404 ? 404 : 502 });
  const h = new Headers({ 'content-type': r.headers.get('content-type') || 'image/jpeg', 'cache-control': 'public, max-age=2592000', 'x-robots-tag': 'noindex' });
  const l = r.headers.get('content-length'); if (l) h.set('content-length', l);
  return new Response(request.method === 'HEAD' ? null : r.body, { status: 200, headers: h });
}
