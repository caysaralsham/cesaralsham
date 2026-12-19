// ai-vtitle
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
    let owners = String(env.OWNER_UIDS || '').split(',').map(x => x.trim()).filter(Boolean);
    if (!owners.length) owners = ['dzrssSkOkqSFAcLpO1JkUROQU0D2', 'b9mGtbtfmqRWtW3WDcqL7iBKrig1']; // أصحاب الحساب فقط
    if (!owners.includes(pl.sub)) return null;
    return pl.sub;
  } catch (e) { return null; }
}

function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }


// عنوان ووصف ووسوم لفيديو من لقطة واحدة (Gemini) — لأداة النشر (دفعة يوتيوب). محصور بصاحب الحساب.
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    kind: { type: 'STRING' }, titleAr: { type: 'STRING' }, titleFr: { type: 'STRING' },
    descAr: { type: 'STRING' }, descFr: { type: 'STRING' },
    tags: { type: 'ARRAY', items: { type: 'STRING' } },
    cat: { type: 'STRING' },
  },
  required: ['kind', 'titleAr', 'titleFr', 'descAr', 'descFr', 'tags'],
};
const PROMPT = `أنت خبير بالرخام والحجر الطبيعي وتسويق الفيديوهات القصيرة على يوتيوب للسوق الجزائري، وتكتب لقناة شركة «قيصر الشام للحجر والرخام» (الجزائر) التي تخدم كل ولايات الجزائر.
هذه لقطة من فيديو قصير لشغل من أعمالنا (تجاهل الباركود واللوغو والكتابة على الصورة). حلّلها ورجّع JSON:
- kind: نوع القطعة بكلمة أو كلمتين بالعربية (مثال: شلال جداري، نافورة، شمينيه، جرن حمام، واجهة، درابزين، عمود، نافذة، مغسلة، طاولة، أرضية).
- titleAr: عنوان عربي يشدّ النقر، من 4 إلى 7 كلمات: يبدأ بنوع القطعة ويحمل كلمة بحث يكتبها الجزائريون (رخام أو حجر طبيعي أو ترافرتين…) مع تفصيل لافت مما يظهر في اللقطة (نحت، لون، حجم، تشطيب). بلا اسم الشركة ولا أرقام ولا هاشتاغ ولا إيموجي ولا علامة تعجب.
- titleFr: نفس العنوان بالفرنسي الطبيعي 3 لـ 8 كلمات (مثال: Cascade murale en marbre sculpté).
- descAr: جملتان عربيتان. الجملة الأولى تبدأ بنوع القطعة وكلمة البحث وكلمة «الجزائر» (مثال: «شلال جداري من الرخام الطبيعي بتفاصيل منحوتة، من أعمالنا في الجزائر.») لأنها تظهر وحدها في نتائج البحث. الجملة الثانية تصف اللون والخامة وما يميّز القطعة بصرياً فقط. لا تكتب دعوة للتواصل ولا هاتفاً ولا أسعاراً ولا أسماء مدن ولا المعرض ولا المعمل (تضاف تلقائياً).
- descFr: الجملتان نفسهما بالفرنسي الطبيعي، والجملة الأولى فيها Algérie.
- tags: من 10 لـ 14 وسماً قصيراً (كلمة لـ ثلاث كلمات) مزيج عربي وفرنسي، بعبارات يبحث بها الجزائريون فعلاً عن هذا الشغل (مثال: رخام الجزائر، واجهات فيلات حجر، ديكور رخام، marbre algérie، pierre naturelle algérie، marbre sur mesure، décoration marbre) مع وسم نوع القطعة.
لا تخترع شيئاً غير ظاهر بالصورة. عربي فصيح بسيط.`;

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ ok: false, error: 'post-only' }, 405);
  if (!(await verifyUser(request, env))) return json({ ok: false, error: 'login' }, 401);
  const key = env.GEMINI_API_KEY; if (!key) return json({ ok: false, error: 'no-key' }, 503);
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad-json' }, 400); }
  const img = String(body.img || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(img) || img.length < 500 || img.length > 2.5e6) return json({ ok: false, error: 'bad-image' }, 400);
  const cats = (Array.isArray(body.cats) ? body.cats : []).map(c => String(c || '').slice(0, 120)).filter(Boolean).slice(0, 40);
  const catHint = cats.length ? '\n- cat: اختر قسم الموقع الأنسب لهذه القطعة، وانسخه حرفياً من هذه القائمة فقط، وإن لم يناسب أي قسم فاتركه فارغاً:\n' + cats.map(c => '  * ' + c).join('\n') : '';
  const req = { contents: [{ parts: [{ text: PROMPT + catHint }, { inline_data: { mime_type: 'image/jpeg', data: img } }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.5 } };
  let last = '';
  for (const m of (env.GEMINI_MODEL ? [env.GEMINI_MODEL] : MODELS)) {
    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(req) });
    const d = await g.json().catch(() => ({}));
    if (g.status === 404) { last = 'model ' + m; continue; }
    if (g.status === 429) return json({ ok: false, error: 'rate', detail: d.error && d.error.message }, 429);
    if (!g.ok) return json({ ok: false, error: 'gemini-' + g.status, detail: d.error && d.error.message }, 502);
    try {
      const o = JSON.parse(d.candidates[0].content.parts.map(p => p.text || '').join(''));
      const cl = (s, n) => String(s || '').replace(/[|«»"<>#]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
      const tags = (Array.isArray(o.tags) ? o.tags : []).map(t => cl(t, 40)).filter(Boolean).slice(0, 14);
      return json({ ok: true, model: m, kind: cl(o.kind, 40), titleAr: cl(o.titleAr, 70), titleFr: cl(o.titleFr, 70), descAr: cl(o.descAr, 400), descFr: cl(o.descFr, 400), tags, cat: cats.includes(String(o.cat || '').trim()) ? String(o.cat).trim() : '' });
    } catch (e) { return json({ ok: false, error: 'parse' }, 502); }
  }
  return json({ ok: false, error: 'no-model', detail: last }, 502);
}
