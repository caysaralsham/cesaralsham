// وصف ذكي لصورة من أعمالنا بـ Gemini — بيشوف الصورة وبيرجّع اللون + نوع الحجر + وصف قصير (عربي وفرنسي)
// المفتاح محفوظ مشفّر بـ Cloudflare (GEMINI_API_KEY) وما بيطلع للمتصفح.
// محصور بصور معرضنا بس، وكل صورة بتنحلّل مرة وحدة (النتيجة بتنحفظ بالكاش) — حتى ما حدا يقدر يصرف الرصيد.
const ALLOW = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/basel-7b29b\.(firebasestorage\.app|appspot\.com)\/o\/gallery%2F[^?]+\?alt=media(&token=[A-Za-z0-9-]+)?$/;
import { noWord, BAN_NOTE } from './word-lib.js';
const MODELS = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-2.5-flash'];
const json = (o, st = 200, cache = 0) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache ? `public, max-age=${cache}` : 'no-store' } });

// ---- التحقق إن الطلب من حسابك (Firebase ID token) — بدون هاد ما حدا بيقدر يصرف من رصيد Gemini ----
const FB_PROJECT = 'basel-7b29b';
let _jwks = null, _jwksAt = 0;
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
    const owners = String(env.OWNER_UIDS || '').split(',').map(x => x.trim()).filter(Boolean);
    if (owners.length && !owners.includes(pl.sub)) return null;
    return pl.sub;
  } catch (e) { return null; }
}

function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    colorAr: { type: 'STRING' }, colorFr: { type: 'STRING' },
    stoneAr: { type: 'STRING' }, stoneFr: { type: 'STRING' },
    descAr: { type: 'STRING' }, descFr: { type: 'STRING' },
    altAr: { type: 'STRING' }, altFr: { type: 'STRING' },
    kindOk: { type: 'BOOLEAN' },
  },
  required: ['colorAr', 'colorFr', 'stoneAr', 'stoneFr', 'descAr', 'descFr', 'altAr', 'altFr', 'kindOk'],
};

function prompt(cat) {
  return `أنت خبير بالرخام والحجر الطبيعي، وعم تكتب لموقع شركة «قيصر الشام للحجر والرخام» بالجزائر.
الصورة من قسم: «${cat || 'غير محدد'}».
حلّل الشغل الظاهر بالصورة (تجاهل اللوغو والكتابة تحت يمين) ورجّع JSON:
- colorAr / colorFr: لون الحجر الأساسي بكلمة أو كلمتين (مثال: بيج / beige، أبيض كرارا / blanc de Carrare، بني / marron، رمادي / gris، أسود / noir، كريمي / crème، أبيض وأسود / blanc et noir).
- stoneAr / stoneFr: نوع المادة إذا واضح (رخام / marbre، حجر / pierre، ترافرتين / travertin، غرانيت / granit). إذا مش واضح اكتب رخام / marbre.
- descAr: وصف قصير جداً (2 لـ 5 كلمات) بيميّز هالقطعة عن غيرها من نفس القسم، بلا إعادة اسم القسم ولا اللون. أمثلة: «بزخارف نباتية منحوتة»، «بأعمدة كورنثية»، «بثلاث طبقات وأسود»، «بقوس ونحت هندسي»، «مع درابزين مخرّط».
- descFr: نفس الوصف بالفرنسي الطبيعي (مثال: «aux motifs floraux sculptés»، «à colonnes corinthiennes»).
- altAr / altFr: جملة وحدة (10 لـ 18 كلمة) بتوصف الصورة لمحركات البحث، طبيعية ومش حشو.
- kindOk: true إذا الصورة فعلاً بتناسب القسم، false إذا لا.
لا تخترع شي مش ظاهر. عربي فصيح بسيط.`;
}

export async function onRequest({ request, env, waitUntil }) {
  const key = env.GEMINI_API_KEY;
  if (request.method === 'GET' || request.method === 'POST') { if (!(await verifyUser(request, env))) return json({ ok: false, error: 'login' }, 401); }
  if (request.method === 'GET') { // فحص سريع (لصاحب الحساب بس): المفتاح موجود؟ والموديلات شغالة؟ (بلا صور)
    if (!key) return json({ ok: false, error: 'no-key' });
    const res = {};
    for (const m of MODELS) {
      const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts: [{ text: 'قل: تمام' }] }] }) });
      const d = await g.json().catch(() => ({})); res[m] = g.status + (d.error ? ' ' + d.error.message : '');
    }
    let models = [];
    try { const l = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } }); const d = await l.json(); models = (d.models || []).map(x => x.name.replace('models/', '')).filter(n => /image|imagen|flash|pro/i.test(n)); } catch (e) {}
    return json({ ok: true, res, models });
  }
  if (request.method !== 'POST') return json({ ok: false, error: 'post-only' }, 405);
  if (!key) return json({ ok: false, error: 'no-key' }, 503);
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad-json' }, 400); }
  const img = String(body.img || ''), cat = String(body.cat || '').slice(0, 200);
  // صورة لم تُرفع بعد (اقتراح الاسم قبل النشر): JPEG مصغّرة بصيغة base64 — لصاحب الحساب فقط، بلا كاش
  const raw = String(body.data || '').replace(/^data:image\/\w+;base64,/, '');
  if (raw ? (raw.length > 400000 || !/^[A-Za-z0-9+/]+=*$/.test(raw)) : !ALLOW.test(img)) return json({ ok: false, error: 'not-allowed' }, 400);

  const cache = caches.default, ck = new Request('https://cache.local/ai-title/v1?u=' + encodeURIComponent(img) + '&c=' + encodeURIComponent(cat));
  if (!raw) { const hit = await cache.match(ck); if (hit) return hit; }

  let data = raw, mime = 'image/jpeg';
  if (!raw) {
    const r = await fetch(img); if (!r.ok) return json({ ok: false, error: 'img-' + r.status }, 404);
    const buf = await r.arrayBuffer(); if (buf.byteLength > 15e6) return json({ ok: false, error: 'too-big' }, 413);
    mime = (r.headers.get('content-type') || 'image/jpeg').split(';')[0]; data = b64(buf);
  }
  const req = { contents: [{ parts: [{ text: prompt(cat) + '\n' + BAN_NOTE }, { inline_data: { mime_type: mime, data } }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.3 } };

  let last = '';
  for (const m of (env.GEMINI_MODEL ? [env.GEMINI_MODEL] : MODELS)) {
    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(req) });
    const d = await g.json().catch(() => ({}));
    if (g.status === 404) { last = 'model ' + m; continue; }
    if (g.status === 429) return json({ ok: false, error: 'rate', detail: d.error && d.error.message }, 429);
    if (!g.ok) return json({ ok: false, error: 'gemini-' + g.status, detail: d.error && d.error.message }, 502);
    try {
      const t = d.candidates[0].content.parts.map(p => p.text || '').join('');
      const o = JSON.parse(t), cl = s => noWord(String(s || '')).replace(/[|«»"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
      const out = { ok: true, model: m }; for (const k of Object.keys(SCHEMA.properties)) out[k] = k === 'kindOk' ? o[k] !== false : cl(o[k]);
      const res = json(out, 200, raw ? 0 : 365 * 86400);
      if (!raw) waitUntil(cache.put(ck, res.clone()));
      return res;
    } catch (e) { return json({ ok: false, error: 'parse' }, 502); }
  }
  return json({ ok: false, error: 'no-model', detail: last }, 502);
}
