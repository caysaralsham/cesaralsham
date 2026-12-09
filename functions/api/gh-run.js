// POST /api/gh-run {wf:'health'|'backup'} — بيشغّل فحص صحة الموقع أو النسخة الاحتياطية من لوحة الموقع. صاحب الحساب فقط.
// بيحتاج متغيّر GH_TOKEN بـ Cloudflare Pages: مفتاح GitHub (fine-grained) على مستودع cesaralsham بصلاحية Actions: Read and write.
const FB_PROJECT = 'basel-7b29b';
const REPO = 'caysaralsham/cesaralsham';
const WF = { health: 'health.yml', backup: 'gallery-backup.yml' };
let _jwks = null, _jwksAt = 0; const _last = {};
const _b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function _keys(force) {
  if (!force && _jwks && Date.now() - _jwksAt < 3600e3) return _jwks;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!r.ok) throw new Error('jwks');
  _jwks = (await r.json()).keys || []; _jwksAt = Date.now(); return _jwks;
}
async function verifyUser(request, env) {
  const m = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') || '');
  if (!m) return null;
  try {
    const [h, p, s] = m[1].trim().split('.');
    const td = new TextDecoder(), hd = JSON.parse(td.decode(_b64u(h))), pl = JSON.parse(td.decode(_b64u(p)));
    if (hd.alg !== 'RS256' || !hd.kid) return null;
    let k = (await _keys()).find(x => x.kid === hd.kid);
    if (!k) k = (await _keys(true)).find(x => x.kid === hd.kid);
    if (!k) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, _b64u(s), new TextEncoder().encode(h + '.' + p));
    const now = Date.now() / 1000;
    if (!ok || pl.aud !== FB_PROJECT || pl.iss !== 'https://securetoken.google.com/' + FB_PROJECT) return null;
    if (!(pl.exp > now) || !(pl.iat < now + 300) || !pl.sub) return null;
    let owners = String(env.OWNER_UIDS || '').split(',').map(x => x.trim()).filter(Boolean);
    if (!owners.length) owners = ['dzrssSkOkqSFAcLpO1JkUROQU0D2', 'b9mGtbtfmqRWtW3WDcqL7iBKrig1'];
    return owners.includes(pl.sub) ? pl.sub : null;
  } catch (e) { return null; }
}
const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  if (!(await verifyUser(request, env))) return json({ ok: false, code: 'auth' }, 401);
  if (!env.GH_TOKEN) return json({ ok: false, code: 'no_token' });
  const { wf } = await request.json().catch(() => ({}));
  const file = WF[wf]; if (!file) return json({ ok: false, code: 'wf' }, 400);
  if (Date.now() - (_last[wf] || 0) < 60e3) return json({ ok: true, note: 'already' });
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${file}/dispatches`, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.GH_TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'cesar-alcham-admin', 'x-github-api-version': '2022-11-28' },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (r.status === 204) { _last[wf] = Date.now(); return json({ ok: true }); }
  return json({ ok: false, code: 'github', status: r.status }, 502);
}
export const onRequest = () => json({ ok: false, code: 'method' }, 405);
