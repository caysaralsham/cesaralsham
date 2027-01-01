// ربط ونشر: YouTube و Pinterest و TikTok و Google Maps (ملف النشاط التجاري) — الواجهات الرسمية + OAuth
// المفاتيح السرية بـ Cloudflare فقط (متغيرات البيئة)، ومفاتيح الوصول بعد الربط بـ Cloudflare KV (SOCIAL_KV) — ما بتوصل للمتصفح أبداً.
// المسارات:
//   GET  /api/oauth/status                 → حالة الربط (صاحب الحساب فقط)
//   POST /api/oauth/connect/{pf}           → رابط صفحة الموافقة الرسمية للمنصة
//   GET  /api/oauth/{pf}?code=&state=      → رجوع المنصة بعد الموافقة (Redirect URI)
//   GET  /api/oauth/boards                 → لوحات Pinterest
//   POST /api/oauth/publish/{pf}           → نشر (فيديو يوتيوب، دبوس Pinterest، فيديو تيك توك، منشور/فيديو Google Maps)
//   GET  /api/oauth/pinned                 → صور فيسبوك اللي انعملها دبوس Pinterest (لمنع التكرار)
// ما في أي حذف أو تعديل لمنشورات قديمة.

// ---- التحقق أن الطلب من حسابك (نفس طريقة ai-title.js) ----
import { geminiMeta } from '../vt-lib.js';
import { verifyJob } from '../job-auth.js';
import { noWordIn } from '../word-lib.js';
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
    if (!owners.length) owners = ['dzrssSkOkqSFAcLpO1JkUROQU0D2', 'b9mGtbtfmqRWtW3WDcqL7iBKrig1']; // نفس أصحاب الحساب في قواعد Firebase
    if (!owners.length || !owners.includes(pl.sub)) return null;
    return pl.sub;
  } catch (e) { return null; }
}


const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const SITE = 'https://cesar-alcham.com';
const ALLOW = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/basel-7b29b\.(firebasestorage\.app|appspot\.com)\/o\/gallery%2F[^?]+\?alt=media(&token=[A-Za-z0-9-]+)?$/;
const clean = s => String(s || '').replace(/(access_token|refresh_token|client_secret)=[^&\s"]+/gi, '$1=***').slice(0, 300);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const redirect = pf => `${SITE}/api/oauth/${pf}`;

// ---------- إعدادات كل منصة ----------
const PF = {
  youtube: {
    name: 'YouTube',
    id: env => env.YT_CLIENT_ID || '1025769465563-j75ajpa6aht9b23ln633i5o39uv6ddn9.apps.googleusercontent.com',
    secret: env => env.YT_CLIENT_SECRET,
    auth: (env, state) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: PF.youtube.id(env), redirect_uri: redirect('youtube'), response_type: 'code', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube', state }),
    token: async (env, params) => {
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: PF.youtube.id(env), client_secret: PF.youtube.secret(env), ...params }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.access_token) throw new Error('YouTube token: ' + clean(d.error_description || d.error || r.status)); return d;
    },
    who: async tok => { const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { authorization: 'Bearer ' + tok } }); const d = await r.json(); const c = (d.items || [])[0]; return c ? { name: c.snippet.title, id: c.id } : { name: '' }; },
  },
  pinterest: {
    name: 'Pinterest',
    id: env => env.PINTEREST_APP_ID,
    secret: env => env.PINTEREST_APP_SECRET,
    api: env => env.PINTEREST_API || 'https://api.pinterest.com',
    auth: (env, state) => 'https://www.pinterest.com/oauth/?' + new URLSearchParams({ client_id: PF.pinterest.id(env), redirect_uri: redirect('pinterest'), response_type: 'code', scope: 'boards:read,boards:write,pins:read,pins:write,user_accounts:read', state }),
    token: async (env, params) => {
      const r = await fetch(PF.pinterest.api(env) + '/v5/oauth/token', { method: 'POST', headers: { authorization: 'Basic ' + btoa(PF.pinterest.id(env) + ':' + PF.pinterest.secret(env)), 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.access_token) throw new Error('Pinterest token: ' + clean(d.message || r.status)); return d;
    },
    who: async (tok, env) => { const r = await fetch(PF.pinterest.api(env) + '/v5/user_account', { headers: { authorization: 'Bearer ' + tok } }); const d = await r.json(); return { name: d.username || '' }; },
  },
  gbp: { // Google Maps = ملف النشاط التجاري (Business Profile). نفس مشروع Google Cloud تبع يوتيوب
    name: 'Google Maps',
    id: env => env.GBP_CLIENT_ID || PF.youtube.id(env),
    secret: env => env.GBP_CLIENT_SECRET || env.YT_CLIENT_SECRET,
    auth: (env, state) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: PF.gbp.id(env), redirect_uri: redirect('gbp'), response_type: 'code', access_type: 'offline', prompt: 'consent', scope: 'https://www.googleapis.com/auth/business.manage', state }),
    token: async (env, params) => {
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: PF.gbp.id(env), client_secret: PF.gbp.secret(env), ...params }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.access_token) throw new Error('Google Maps token: ' + clean(d.error_description || d.error || r.status)); return d;
    },
    who: async tok => { try { const l = await gbpLoc(tok); return { name: l.title, loc: l.name }; } catch (e) { return { name: '' }; } },
  },
  tiktok: {
    name: 'TikTok',
    id: env => env.TIKTOK_CLIENT_KEY,
    secret: env => env.TIKTOK_CLIENT_SECRET,
    auth: (env, state) => 'https://www.tiktok.com/v2/auth/authorize/?' + new URLSearchParams({ client_key: PF.tiktok.id(env), redirect_uri: redirect('tiktok'), response_type: 'code', scope: 'user.info.basic,video.publish,video.upload', state }),
    token: async (env, params) => {
      const r = await fetch('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: PF.tiktok.id(env), client_secret: PF.tiktok.secret(env), ...params }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.access_token) throw new Error('TikTok token: ' + clean(d.error_description || d.error || r.status)); return d;
    },
    who: async tok => { const r = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=display_name,username', { headers: { authorization: 'Bearer ' + tok } }); const d = await r.json(); const u = (d.data || {}).user || {}; return { name: u.username || u.display_name || '' }; },
  },
};
const configured = (env, pf) => !!(env.SOCIAL_KV && PF[pf].id(env) && PF[pf].secret(env));

// ---------- مفاتيح الوصول (KV) ----------
async function saveTok(env, pf, d, extra = {}) {
  const old = JSON.parse(await env.SOCIAL_KV.get('tok:' + pf) || '{}');
  const t = { ...old, ...extra, access: d.access_token, refresh: d.refresh_token || old.refresh, exp: Date.now() + (Number(d.expires_in || 3600) - 120) * 1000, at: Date.now() };
  await env.SOCIAL_KV.put('tok:' + pf, JSON.stringify(t)); return t;
}
async function getTok(env, pf) {
  const t = JSON.parse(await env.SOCIAL_KV.get('tok:' + pf) || 'null');
  if (!t) throw new Error(PF[pf].name + ' غير مربوط');
  if (t.exp > Date.now()) return t;
  if (!t.refresh) throw new Error(PF[pf].name + ': انتهت صلاحية الربط — اربطه من جديد');
  const d = await PF[pf].token(env, { grant_type: 'refresh_token', refresh_token: t.refresh });
  return saveTok(env, pf, d);
}

// ---------- ملف المصدر ----------
const GHOUT = /^https:\/\/github\.com\/caysaralsham\/cesaralsham\/releases\/download\/ytq-out\/[A-Za-z0-9._-]+$/;
const PART = 8 * 1024 * 1024; // من مضاعفات 256 كيلوبايت (شرط يوتيوب)
// قراءة جزء واحد من الملف، مع إعادة المحاولة عند انقطاع الاتصال
async function readPart(url, a, z, len) {
  let err; for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { range: `bytes=${a}-${z}` } });
      if (r.status !== 206) { try { await r.body.cancel(); } catch (e) {} throw new Error('تعذر قراءة جزء من الفيديو (' + r.status + ')'); }
      const buf = await r.arrayBuffer(); if (buf.byteLength !== z - a + 1) throw new Error('جزء ناقص من الفيديو');
      return buf;
    } catch (e) { err = e; if (i < 2) await sleep(800 * (i + 1)); }
  }
  throw err;
}
// الملف كتيار واحد معلوم الحجم: جزء واحد فقط في الذاكرة في كل لحظة (head وtail لحقول نموذج Pinterest)
function partStream(url, len, head, tail) {
  const h = head ? head.byteLength : 0, e = tail ? tail.byteLength : 0;
  const { readable, writable } = new FixedLengthStream(h + len + e), w = writable.getWriter();
  (async () => {
    try {
      if (h) await w.write(head);
      for (let a = 0; a < len; a += PART) await w.write(new Uint8Array(await readPart(url, a, Math.min(a + PART, len) - 1, len)));
      if (e) await w.write(tail);
      await w.close();
    } catch (x) { try { await w.abort(x); } catch (y) {} }
  })();
  return readable;
}
// رفع يوتيوب على أجزاء (Resumable): بعد كل جزء يخبرنا يوتيوب بما وصله فنكمل منه
async function ytParts(loc, url, len, type) {
  let a = 0, bad = 0;
  while (true) {
    let up = null;
    if (a < len) {
      const z = Math.min(a + PART, len) - 1, buf = await readPart(url, a, z, len);
      try { up = await fetch(loc, { method: 'PUT', redirect: 'manual', headers: { 'content-length': String(buf.byteLength), 'content-type': type, 'content-range': `bytes ${a}-${z}/${len}` }, body: buf }); } catch (e) { up = null; }
    }
    if (!up || up.status >= 500) { // انقطاع أو خطأ مؤقت: نسأل يوتيوب أين وصلنا
      if (++bad > 4) throw new Error('YouTube: انقطع رفع الفيديو' + (up ? ' (' + up.status + ')' : ''));
      if (up) { try { await up.body.cancel(); } catch (e) {} }
      await sleep(1000 * bad);
      try { up = await fetch(loc, { method: 'PUT', redirect: 'manual', headers: { 'content-length': '0', 'content-range': `bytes */${len}` } }); } catch (e) { continue; }
      if (up.status >= 500) { try { await up.body.cancel(); } catch (e) {} continue; }
    }
    if (up.status !== 308) return up;
    const m = /(\d+)\s*$/.exec(up.headers.get('range') || ''), next = m ? Number(m[1]) + 1 : 0;
    try { if (up.body) await up.body.cancel(); } catch (e) {}
    if (next <= a && ++bad > 4) throw new Error('YouTube: توقف رفع الفيديو عند ' + a);
    if (next > a) bad = 0;
    a = next;
  }
}
async function source(url, stream) {
  if (!ALLOW.test(String(url)) && !GHOUT.test(String(url))) throw new Error('رابط ملف غير مسموح');
  const r = await fetch(url); if (!r.ok) throw new Error('تعذر قراءة الملف (' + r.status + ')');
  if (stream && GHOUT.test(String(url))) { const n = Number(r.headers.get('content-length') || 0); if (n > 30e6) return { r: { body: r.body }, len: n, type: 'video/mp4' }; } // Maps: الملفات الكبيرة تُبَث دون تحميلها في الذاكرة (حد الذاكرة 128 ميغا)
  if (GHOUT.test(String(url))) { // ملفات GitHub: تُقرأ كاملة في الذاكرة ثم تُرفع (البث المباشر كان ينقطع)
    const buf = await r.arrayBuffer(); if (!buf.byteLength || buf.byteLength > 100e6) throw new Error('حجم الملف غير مقبول');
    return { r: { buf, arrayBuffer: async () => buf }, len: buf.byteLength, type: 'video/mp4' };
  }
  const len = Number(r.headers.get('content-length') || 0); if (!len) throw new Error('حجم الملف غير معروف');
  if (len > PART && /^video\//.test(r.headers.get('content-type') || '')) { // الفيديو الكبير: يُقرأ على أجزاء، فلا تتجاوز الأداة حد الذاكرة (128 ميغا) — تجاوزه كان يعطي HTTP 503
    try { if (r.body) await r.body.cancel(); } catch (e) {}
    return { r: { parts: String(url) }, len, type: r.headers.get('content-type') };
  }
  if (len <= 100e6 && /^video\//.test(r.headers.get('content-type') || '')) { // الفيديو من Firebase أيضاً يُقرأ كاملاً: البث كان ينقطع ("Network connection lost") ويترك فيديوهات فارغة على يوتيوب
    const buf = await r.arrayBuffer(); return { r: { buf, arrayBuffer: async () => buf }, len: buf.byteLength, type: r.headers.get('content-type') };
  }
  return { r, len, type: r.headers.get('content-type') || 'application/octet-stream' };
}
const fixed = (r, len) => { if (r.buf) return r.buf; if (r.parts) return partStream(r.parts, len); const { readable, writable } = new FixedLengthStream(len); r.body.pipeTo(writable); return readable; };

// ---------- YouTube ----------
async function pubYouTube(env, b) {
  noWordIn(b);
  const t = await getTok(env, 'youtube');
  const v = (b.items || []).find(x => x.type === 'video'); if (!v) throw new Error('يوتيوب يقبل الفيديو فقط');
  const src = await source(v.url).catch(e => { throw new Error('مصدر الملف: ' + clean(e.message)); });
  // نشر مجدول: يُرفع خاصاً مع publishAt فينشره يوتيوب وحده في الموعد (يجب أن يكون بعد 10 دقائق على الأقل)
  const pa = b.publishAt ? new Date(b.publishAt) : null, sched = !!(pa && !isNaN(pa) && pa.getTime() > Date.now() + 600e3);
  if (b.publishAt && !sched) throw new Error('موعد النشر المجدول غير صالح أو قد مضى');
  let tags = []; if (Array.isArray(b.tags)) { let n = 0; for (const t of b.tags) { const x = String(t || '').replace(/[<>,]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); if (!x || n + x.length + 1 > 450) continue; tags.push(x); n += x.length + 1; } }
  const meta = { snippet: { title: String(b.title || 'قيصر الشام للحجر والرخام').slice(0, 100), description: String(b.text || '').slice(0, 5000), categoryId: '26', defaultLanguage: 'ar', ...(tags.length ? { tags } : {}) }, status: { privacyStatus: (b.draft || sched) ? 'private' : 'public', ...(sched ? { publishAt: pa.toISOString() } : {}), selfDeclaredMadeForKids: false } };
  const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', headers: { authorization: 'Bearer ' + t.access, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': src.type.startsWith('video/') ? src.type : 'video/mp4', 'x-upload-content-length': String(src.len) }, body: JSON.stringify(meta) });
  if (!init.ok) throw new Error('YouTube: ' + clean((await init.text()).slice(0, 300)));
  const loc = init.headers.get('location');
  const vt = src.type.startsWith('video/') ? src.type : 'video/mp4';
  let up; try { up = src.r.parts ? await ytParts(loc, src.r.parts, src.len, vt) : await fetch(loc, { method: 'PUT', headers: { 'content-length': String(src.len), 'content-type': src.type.startsWith('video/') ? src.type : 'video/mp4' }, body: fixed(src.r, src.len) }); } catch (e) { throw new Error('YouTube PUT ' + src.len + ': ' + clean(e.message)); }
  const upT = await up.text(); let d = {}; try { d = JSON.parse(upT); } catch (e) {}
  if (!up.ok || !d.id) throw new Error('YouTube: [' + up.status + ' | ' + src.len + ' | ' + src.type + '] ' + clean((d.error ? JSON.stringify(d.error) : upT).slice(0, 250)));
  let note = '';
  if (b.draft) note = 'مسودة خاصة — أضف الأغنية من YouTube Studio ← المحرر ← الصوت، ثم اجعله عاماً';
  else if (sched) note = 'مجدول للنشر تلقائياً';
  else if (d.status && d.status.privacyStatus !== 'public') note = 'يوتيوب رفعه «' + d.status.privacyStatus + '» (خاص) لأن المشروع لم يُراجَع بعد من Google';
  if (b.cover && ALLOW.test(b.cover)) { try { const c = await source(b.cover); const tr = await fetch('https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=' + d.id, { method: 'POST', headers: { authorization: 'Bearer ' + t.access, 'content-type': 'image/jpeg', 'content-length': String(c.len) }, body: fixed(c.r, c.len) }); if (!tr.ok) note += (note ? ' — ' : '') + 'لم تُقبل صورة الغلاف (يوتيوب يشترط توثيق القناة للأغلفة المخصصة)'; } catch (e) {} }
  let playlist = '';
  if (b.playlist) { try { const pl = await ytPlaylist(env, t, b.playlist); await ytApi(t, 'playlistItems?part=snippet', { snippet: { playlistId: pl.id, resourceId: { kind: 'youtube#video', videoId: d.id } } }); playlist = pl.title; note += (note ? ' — ' : '') + 'أُضيف إلى قائمة التشغيل «' + pl.title.split('|')[0].trim() + '»'; } catch (e) { note += (note ? ' — ' : '') + ytPlErr(e); } }
  return { id: d.id, link: (b.draft || sched) ? 'https://studio.youtube.com/video/' + d.id + '/editor' : 'https://youtu.be/' + d.id, privacy: d.status && d.status.privacyStatus, note, draft: !!b.draft, scheduled: sched ? pa.toISOString() : '', playlist };
}
// ---------- قوائم تشغيل يوتيوب حسب القسم (النوع) ----------
async function ytApi(t, path, body) {
  const r = await fetch('https://www.googleapis.com/youtube/v3/' + path, body ? { method: 'POST', headers: { authorization: 'Bearer ' + t.access, 'content-type': 'application/json; charset=UTF-8' }, body: JSON.stringify(body) } : { headers: { authorization: 'Bearer ' + t.access } });
  const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error('YouTube: ' + clean((d.error && d.error.message) || r.status)); e.status = r.status; e.reason = d.error && d.error.errors && d.error.errors[0] && d.error.errors[0].reason; throw e; } return d;
}
const ytPlErr = e => (e.status === 403 && /insufficient|scope|forbidden/i.test(String(e.reason || e.message))) ? 'لم يُضف إلى قائمة التشغيل: أعد ربط يوتيوب مرة واحدة (زر «ربط الآن») لتفعيل قوائم التشغيل' : 'لم يُضف إلى قائمة التشغيل (' + clean(e.message) + ')';
const plNorm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLowerCase().trim();
const plTitle = cat => { const p = String(cat).split('|').map(x => x.trim()).filter(Boolean); return (p.length > 1 ? p[0] + ' | ' + p[1] : p[0] || '').slice(0, 150); };
async function ytMyPlaylists(t) { const out = []; let pg = ''; for (let i = 0; i < 10; i++) { const d = await ytApi(t, 'playlists?part=snippet&mine=true&maxResults=50' + (pg ? '&pageToken=' + pg : '')); (d.items || []).forEach(x => out.push({ id: x.id, title: x.snippet.title })); if (!(pg = d.nextPageToken)) break; } return out; }
// تجد قائمة القسم (بالعربي أو بالاسم الكامل) أو تنشئها مرة واحدة، والنتيجة تُحفظ لتسريع المرات القادمة
async function ytPlaylist(env, t, cat, mine) {
  const title = plTitle(cat); if (!title) throw new Error('القسم فارغ');
  const map = JSON.parse(await env.SOCIAL_KV.get('ytpl') || '{}'); const key = plNorm(title);
  if (map[key] && !mine) return { id: map[key], title, existed: true };
  const all = mine || await ytMyPlaylists(t); const ar = plNorm(title.split('|')[0]);
  let f = all.find(x => plNorm(x.title) === key) || all.find(x => plNorm(String(x.title).split('|')[0]) === ar);
  let created = false;
  if (!f) { const ar0 = title.split('|')[0].trim(); const d = await ytApi(t, 'playlists?part=snippet,status', { snippet: { title, description: ar0 + ' — أعمال شركة قيصر الشام للحجر والرخام، دالي إبراهيم، الجزائر. https://cesar-alcham.com', defaultLanguage: 'ar' }, status: { privacyStatus: 'public' } }); f = { id: d.id, title }; all.push(f); created = true; }
  map[key] = f.id; await env.SOCIAL_KV.put('ytpl', JSON.stringify(map));
  return { id: f.id, title: f.title, existed: !created, created };
}

// ---------- Pinterest ----------
async function pinApi(env, t, path, opt = {}) {
  const r = await fetch(PF.pinterest.api(env) + path, { ...opt, headers: { authorization: 'Bearer ' + t.access, 'content-type': 'application/json', ...(opt.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok && (d.code === 29 || /Trial access/i.test(d.message || ''))) throw new Error('Pinterest: التطبيق ما زال بصلاحية تجريبية (Trial) — اطلب Standard access من صفحة التطبيق في developers.pinterest.com ثم أعد المحاولة');
  if (!r.ok) throw new Error('Pinterest: ' + clean(d.message || r.status)); return d;
}
async function pubPinterest(env, b) {
  noWordIn(b);
  const fbId = /^[\w-]{3,60}$/.test(String(b.fbId || '')) ? String(b.fbId) : '';
  const PK = 'pinfb'; let pinned = null;
  if (fbId) { pinned = JSON.parse(await env.SOCIAL_KV.get(PK) || '{}'); if (pinned[fbId]) return { id: pinned[fbId].id, link: 'https://www.pinterest.com/pin/' + pinned[fbId].id + '/', dup: true }; }
  const t = await getTok(env, 'pinterest');
  let board = String(b.board || '');
  if (!board && b.boardName) { // لوحة باسم القسم (بالفرنسية): نبحث عنها، وإن لم توجد ننشئها
    const want = String(b.boardName).trim().slice(0, 50), norm = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const list = await pinApi(env, t, '/v5/boards?page_size=250');
    const f = (list.items || []).find(x => norm(x.name) === norm(want));
    board = f ? f.id : (await pinApi(env, t, '/v5/boards', { method: 'POST', body: JSON.stringify({ name: want, description: 'قيصر الشام للحجر والرخام — ' + want, privacy: 'PUBLIC' }) })).id;
  }
  if (!board) board = String(t.board || ''); if (!board) throw new Error('اختر لوحة Pinterest أو قسماً');
  const items = (b.items || []).filter(x => ALLOW.test(String(x.url)) || GHOUT.test(String(x.url)));
  const text = String(b.text || ''), title = String(b.title || text.split('\n')[0] || 'قيصر الشام للحجر والرخام').slice(0, 100);
  const pin = { board_id: board, title, description: text.slice(0, 500), link: String(b.link || SITE), alt_text: title.slice(0, 500) };
  if (items[0] && items[0].type === 'video') {
    const m = await pinApi(env, t, '/v5/media', { method: 'POST', body: JSON.stringify({ media_type: 'video' }) });
    const src = await source(items[0].url); if (src.len > 95e6) throw new Error('الفيديو أكبر من 95 ميغا — Pinterest عبر هذه الأداة');
    let up;
    if (src.r.parts) { // نموذج الرفع نفسه، لكن الفيديو يمر جزءاً بعد جزء
      const bd = '----qaysar' + crypto.randomUUID().replace(/-/g, ''), enc = new TextEncoder();
      const head = enc.encode(Object.entries(m.upload_parameters || {}).map(([k, v]) => `--${bd}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`).join('') + `--${bd}\r\nContent-Disposition: form-data; name="file"; filename="video.mp4"\r\nContent-Type: ${src.type}\r\n\r\n`), tail = enc.encode(`\r\n--${bd}--\r\n`);
      up = await fetch(m.upload_url, { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=' + bd, 'content-length': String(head.byteLength + src.len + tail.byteLength) }, body: partStream(src.r.parts, src.len, head, tail) });
    } else {
      const fd = new FormData(); for (const [k, v] of Object.entries(m.upload_parameters || {})) fd.append(k, v);
      fd.append('file', new Blob([await src.r.arrayBuffer()], { type: src.type }), 'video.mp4');
      up = await fetch(m.upload_url, { method: 'POST', body: fd });
    } if (!up.ok && up.status !== 204) throw new Error('Pinterest: تعذر رفع الفيديو (' + up.status + ')');
    let st = ''; for (let i = 0; i < 40; i++) { await sleep(3000); st = (await pinApi(env, t, '/v5/media/' + m.media_id)).status; if (st === 'succeeded') break; if (st === 'failed') throw new Error('Pinterest: فشلت معالجة الفيديو'); }
    if (st !== 'succeeded') throw new Error('Pinterest: الفيديو ما زال قيد المعالجة — جرّب لاحقاً');
    pin.media_source = { source_type: 'video_id', media_id: m.media_id, cover_image_url: ALLOW.test(String(b.cover || '')) ? b.cover : undefined };
  } else if (items.length > 1) pin.media_source = { source_type: 'multiple_image_urls', items: items.slice(0, 5).map(x => ({ url: x.url })) };
  else if (items.length) pin.media_source = { source_type: 'image_url', url: items[0].url };
  else throw new Error('لا توجد صورة');
  const d = await pinApi(env, t, '/v5/pins', { method: 'POST', body: JSON.stringify(pin) });
  if (fbId) { pinned = JSON.parse(await env.SOCIAL_KV.get(PK) || '{}'); pinned[fbId] = { id: d.id, at: Date.now() }; await env.SOCIAL_KV.put(PK, JSON.stringify(pinned)); }
  return { id: d.id, link: 'https://www.pinterest.com/pin/' + d.id + '/' };
}

// ---------- Google Maps (Business Profile) ----------
// النشر على ملف دالي إبراهيم فقط (ملف معمل البليدة ما بينلمس).
async function gapi(tok, url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json', ...(opt.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { let m = (d.error && (d.error.message || d.error.status)) || r.status;
    try { const det = ((d.error && d.error.details) || []).flatMap(x => (x.fieldViolations || x.errorDetails || []).map(v => [v.field, v.description || v.message].filter(Boolean).join(': '))).filter(Boolean); if (det.length) m += ' — ' + det.slice(0, 3).join(' | '); } catch (e) {}
    if (r.status === 403 || /has not been used|disabled|quota.*0|PERMISSION_DENIED/i.test(String(m))) throw new Error('Google Maps: واجهة Business Profile غير مفعّلة أو لم تُقبل بعد لمشروعك — ' + clean(m));
    throw new Error('Google Maps: ' + clean(m)); }
  return d;
}
async function gbpLoc(tok) { // يرجّع {name:'accounts/x/locations/y', title}
  const acc = await gapi(tok, 'https://mybusinessaccountmanagement.googleapis.com/v1/accounts');
  const all = [];
  for (const a of acc.accounts || []) {
    const l = await gapi(tok, `https://mybusinessbusinessinformation.googleapis.com/v1/${a.name}/locations?readMask=name,title,storefrontAddress,metadata&pageSize=100`);
    for (const x of l.locations || []) all.push({ name: a.name + '/' + x.name, title: x.title || '', maps: (x.metadata && x.metadata.mapsUri) || '', addr: JSON.stringify(x.storefrontAddress || {}) });
  }
  const blida = x => /blida|البليدة|بليدة/i.test(x.addr + ' ' + x.title);
  const dely = x => /d[eé]ly|ibrahim|دالي|إبراهيم/i.test(x.addr);
  const pick = all.find(x => dely(x) && !blida(x)) || all.find(x => !blida(x));
  if (!pick) throw new Error('Google Maps: لم أجد ملف دالي إبراهيم في حسابك');
  return pick;
}
const noPhone = s => String(s || '').replace(/(\+?\d[\d\s.\-]{7,}\d)/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); // Google يرفض المنشور إذا فيه رقم هاتف
const noLink = s => String(s || '').replace(/https?:\/\/\S+/gi, '').replace(/\bwww\.\S+/gi, ''); // Google يرفض الروابط داخل نص المنشور (الموقع ظاهر في الملف أصلاً)
async function gbpPhotoPost(t, loc, url, text) {
  const summary = [...noPhone(noLink(text))].slice(0, 1450).join('').trim() || 'قيصر الشام للحجر والرخام — دالي إبراهيم';
  const d = await gapi(t.access, `https://mybusiness.googleapis.com/v4/${loc}/localPosts`, { method: 'POST', body: JSON.stringify({ languageCode: 'ar', topicType: 'STANDARD', summary, media: [{ mediaFormat: 'PHOTO', sourceUrl: url }], callToAction: { actionType: 'CALL' } }) });
  return { id: d.name || '', link: d.searchUrl || 'https://business.google.com/' };
}
async function gbpVideo(t, loc, url, maps) { // Google لا يقبل الفيديو برابط (sourceUrl ← invalid argument): نرفع الملف نفسه ثم نسجّله
  const ref = await gapi(t.access, `https://mybusiness.googleapis.com/v4/${loc}/media:startUpload`, { method: 'POST', body: '{}' });
  const src = await source(url, true); if (src.len > 75e6) throw new Error('BIG: حجم الفيديو أكبر من 75 ميغا (حد Google)');
  const up = await fetch(`https://mybusiness.googleapis.com/upload/v1/media/${ref.resourceName}?upload_type=media`, { method: 'POST', headers: { authorization: 'Bearer ' + t.access, 'content-type': src.type.startsWith('video/') ? src.type : 'video/mp4', 'content-length': String(src.len) }, body: fixed(src.r, src.len) });
  if (!up.ok) throw new Error('Google Maps: تعذر رفع الفيديو (' + up.status + ')');
  const d = await gapi(t.access, `https://mybusiness.googleapis.com/v4/${loc}/media`, { method: 'POST', body: JSON.stringify({ mediaFormat: 'VIDEO', locationAssociation: { category: 'ADDITIONAL' }, dataRef: { resourceName: ref.resourceName } }) });
  // لا نستعمل d.googleUrl: رابط lh3.googleusercontent مؤقت يعطي 404 حتى ينتهي Google من معالجة الفيديو ومراجعته
  return { id: d.name || '', link: maps || 'https://business.google.com/', note: 'تم رفع الفيديو إلى «الصور والفيديو» في ملفك على Maps — يظهر للناس بعد أن يعالجه Google ويراجعه (من ساعات إلى يوم أو يومين)' };
}
// ---------- فيديو أكبر من 75 ميغا: تُصغَّر نسخة Maps وحدها في GitHub Actions ثم تُرفع (الأصل لا يتغير) ----------
// سجل مستقل لكل فيديو (gbpbig:<المفتاح>) — s: q = ينتظر، r = قيد المعالجة، d = رُفع، e = فشل نهائي
const bigKey = u => 'gbpbig:' + decodeURIComponent(String(u).split('?')[0].split('/').pop()).replace(/[^A-Za-z0-9._-]/g, '_').slice(-120);
async function bigAdd(env, url, title) {
  const k = bigKey(url); if (await env.SOCIAL_KV.get(k)) return false;
  await env.SOCIAL_KV.put(k, JSON.stringify({ url, title: String(title || '').split('|')[0].trim().slice(0, 100), s: 'q', n: 0, at: Date.now() })); return true;
}
async function bigList(env) {
  const l = await env.SOCIAL_KV.list({ prefix: 'gbpbig:' }), out = [];
  for (const x of l.keys) { const v = JSON.parse(await env.SOCIAL_KV.get(x.name) || 'null'); if (v) out.push({ k: x.name, ...v }); }
  return out.sort((a, b) => a.at - b.at);
}
async function bigDone(env, bd) {
  const k = String(bd.k || ''); if (!/^gbpbig:[A-Za-z0-9._-]+$/.test(k)) return { ok: false, error: 'bad' };
  const v = JSON.parse(await env.SOCIAL_KV.get(k) || 'null'); if (!v) return { ok: false, error: 'bad' };
  if (v.s === 'd') return { ok: true, already: true }; // لا تكرار
  let err = '';
  if (bd.ok && GHOUT.test(String(bd.url))) {
    try { const t = await getTok(env, 'gbp'); if (!t.loc) { const l = await gbpLoc(t.access); t.loc = l.name; t.maps = l.maps || ''; } const r = await gbpVideo(t, t.loc, bd.url, t.maps); v.s = 'd'; v.id = r.id; v.done = Date.now(); delete v.err; }
    catch (e) { err = clean(e.message || e).slice(0, 200); }
  } else err = clean(bd.err || 'فشل التصغير').slice(0, 200);
  if (err) { v.err = err; v.n = (v.n || 0) + 1; v.s = v.n < 3 ? 'q' : 'e'; if (v.s === 'e') await evAdd(env, 'err', v.title || 'فيديو Google Maps', 'تعذر نشره على Google Maps بعد 3 محاولات: ' + err); }
  await env.SOCIAL_KV.put(k, JSON.stringify(v));
  return { ok: !err, err, title: v.title };
}
async function pubGbp(env, b) {
  noWordIn(b);
  const t = await getTok(env, 'gbp');
  let loc = t.loc; if (!loc || t.maps === undefined) { const l = await gbpLoc(t.access); loc = l.name; t.loc = loc; t.name = l.title; t.maps = l.maps || ''; await env.SOCIAL_KV.put('tok:gbp', JSON.stringify(t)); }
  const items = (b.items || []).filter(x => ALLOW.test(String(x.url)));
  const v = items.find(x => x.type === 'video');
  if (v) {
    try { return await gbpVideo(t, loc, v.url, t.maps); }
    catch (e) {
      if (/^BIG/.test(String(e.message))) { await bigAdd(env, v.url, b.title); return { id: bigKey(v.url), link: t.maps || 'https://business.google.com/', note: 'الفيديو أكبر من 75 ميغا: تُصغَّر نسخة Google Maps تلقائياً ثم تُرسل خلال ساعة تقريباً' }; }
      // إن رفض Google الفيديو: ننشر صورة الغلاف كمنشور بدل ما يفشل كلياً
      if (b.cover && ALLOW.test(String(b.cover))) { const r = await gbpPhotoPost(t, loc, b.cover, b.text); return { ...r, note: 'Google رفض الفيديو، فنُشرت صورة الغلاف كمنشور مع زر «اتصال» — السبب: ' + clean(e.message || e).slice(0, 160) }; }
      throw e;
    }
  }
  const img = items.find(x => x.type !== 'video'); if (!img) throw new Error('لا توجد صورة');
  return gbpPhotoPost(t, loc, img.url, b.text);
}

// ---------- TikTok ----------
async function tkApi(t, path, body) {
  const r = await fetch('https://open.tiktokapis.com' + path, { method: 'POST', headers: { authorization: 'Bearer ' + t.access, 'content-type': 'application/json; charset=UTF-8' }, body: JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({})); if (!r.ok || (d.error && d.error.code && d.error.code !== 'ok')) throw new Error('TikTok: ' + clean((d.error && (d.error.message || d.error.code)) || r.status)); return d.data || {};
}
// الوضع الافتراضي «مسودة»: يُرسل الفيديو إلى صندوق تيك توك (إشعار في التطبيق) فتختار الموسيقى الترند وتنشر بنفسك.
// يعمل بدون مراجعة (Audit) تيك توك. للرجوع للنشر المباشر: متغير البيئة TIKTOK_MODE=direct (يحتاج Audit وإلا يُنشر خاصاً).
const TK_ERR = { spam_risk_too_many_pending_share: 'وصلت حد 5 مسودات معلّقة خلال 24 ساعة — انشر أو احذف المسودات في تطبيق تيك توك ثم أعد المحاولة', spam_risk_too_many_posts: 'وصلت حد النشر اليومي في تيك توك', scope_not_authorized: 'الربط ينقصه صلاحية video.upload — أعد ربط تيك توك', access_token_invalid: 'انتهى الربط — أعد ربط تيك توك', unaudited_client_can_only_post_to_private_accounts: 'التطبيق غير مُراجَع: النشر المباشر غير مسموح — استعمل وضع المسودة' };
async function pubTikTok(env, b) {
  noWordIn(b);
  const t = await getTok(env, 'tiktok');
  const v = (b.items || []).find(x => x.type === 'video'); if (!v) throw new Error('تيك توك: فيديو فقط');
  const draft = String(env.TIKTOK_MODE || 'draft') !== 'direct';
  const head = await fetch(v.url, { method: 'HEAD' }); const size = Number(head.headers.get('content-length') || 0); if (!size) throw new Error('حجم الفيديو غير معروف');
  const CH = 10 * 1024 * 1024; const single = size <= 64 * 1024 * 1024; const chunk = single ? size : CH; const count = single ? 1 : Math.floor(size / CH);
  const source_info = { source: 'FILE_UPLOAD', video_size: size, chunk_size: chunk, total_chunk_count: count };
  let ci = {}, privacy = '';
  const call = async (path, body) => { try { return await tkApi(t, path, body); } catch (e) { const k = Object.keys(TK_ERR).find(x => String(e.message).includes(x)); throw new Error(k ? 'TikTok: ' + TK_ERR[k] : e.message); } };
  let init;
  if (draft) init = await call('/v2/post/publish/inbox/video/init/', { source_info });
  else {
    ci = await call('/v2/post/publish/creator_info/query/');
    const opts = ci.privacy_level_options || []; privacy = opts.includes('PUBLIC_TO_EVERYONE') ? 'PUBLIC_TO_EVERYONE' : (opts[0] || 'SELF_ONLY');
    init = await call('/v2/post/publish/video/init/', { post_info: { title: String(b.text || b.title || '').slice(0, 2200), privacy_level: privacy, disable_comment: false, disable_duet: false, disable_stitch: false, video_cover_timestamp_ms: 1000 }, source_info });
  }
  for (let i = 0; i < count; i++) {
    const a = i * chunk, z = i === count - 1 ? size - 1 : a + chunk - 1, n = z - a + 1;
    const part = await fetch(v.url, { headers: { range: `bytes=${a}-${z}` } }); if (!part.ok) throw new Error('تعذر قراءة جزء الفيديو');
    const up = await fetch(init.upload_url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-length': String(n), 'content-range': `bytes ${a}-${z}/${size}` }, body: fixed(part, n) });
    if (!up.ok && up.status !== 206 && up.status !== 201) throw new Error('TikTok: تعذر رفع الفيديو (' + up.status + ')');
  }
  const done = draft ? ['SEND_TO_USER_INBOX', 'PUBLISH_COMPLETE'] : ['PUBLISH_COMPLETE'];
  let s = {}; for (let i = 0; i < 40; i++) { await sleep(4000); s = await call('/v2/post/publish/status/fetch/', { publish_id: init.publish_id }); if (done.includes(s.status) || s.status === 'FAILED') break; }
  if (s.status === 'FAILED') throw new Error('TikTok: ' + clean(s.fail_reason || 'فشل الرفع'));
  const user = ci.creator_username || (t.name && !/\s/.test(t.name) ? t.name : 'cesaralcham');
  if (draft) return { id: init.publish_id, link: `https://www.tiktok.com/@${user}`, draft: true, note: s.status === 'SEND_TO_USER_INBOX' ? 'أُرسل كمسودة — افتح إشعار تيك توك، اختر موسيقى ترند، الصق النص وانشر خلال 24 ساعة' : 'قيد الإرسال إلى صندوق تيك توك — سيصلك إشعار في التطبيق' };
  const id = (s.publicaly_available_post_id || [])[0];
  const note = privacy !== 'PUBLIC_TO_EVERYONE' ? 'نُشر خاصاً (' + privacy + ') لأن تطبيق تيك توك لم يجتز المراجعة بعد' : (s.status !== 'PUBLISH_COMPLETE' ? 'قيد المعالجة في تيك توك' : '');
  return { id: id || init.publish_id, link: id ? `https://www.tiktok.com/@${user}/video/${id}` : `https://www.tiktok.com/@${user}`, privacy, note };
}

// ---------- الموجّه ----------
const page = (msg, ok) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:Tahoma,sans-serif;background:#F5ECDD;color:#3B2414;text-align:center;padding:40px 16px" dir="rtl"><h2>${ok ? '✓' : '⚠️'} ${msg}</h2><p><a href="/my/nashr/" style="color:#9A6A3A;font-weight:700">الرجوع إلى المنشورات</a></p><script>setTimeout(()=>location.href='/my/nashr/?connected=1',${ok ? 1500 : 60000})</script>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

// ---------- قائمة نشر يوتيوب اليومية: تُملأ من أداة النشر، ويشغّلها GitHub Actions كل يوم فينشر فيديو واحداً مستحقاً ----------
// s: q = بالانتظار، r = قيد النشر، d = تم، e = فشل نهائي
const ytqLoad = async env => JSON.parse(await env.SOCIAL_KV.get('ytq') || '[]').map(noWordIn);
const ytqSave = (env, q) => env.SOCIAL_KV.put('ytq', JSON.stringify(q));
// عنوان ووصف ووسوم يوتيوب من نتيجة Gemini (نفس صيغة صفحة «جدولة يوتيوب والموقع»)
function buildMeta(o) {
  const fixedTags = ['رخام الجزائر', 'حجر طبيعي', 'قيصر الشام', 'marbre algérie', 'pierre naturelle', 'دالي ابراهيم', 'رخام كل ولايات الجزائر', 'marbre sur mesure algérie'];
  const title = (o.titleAr + (o.titleFr ? ' | ' + o.titleFr : '') + ' – الجزائر').slice(0, 100);
  const kindTag = o.kind ? '#' + o.kind.replace(/[\s#]+/g, '_') : '';
  const lines = [o.descAr]; if (o.descFr) lines.push(o.descFr);
  lines.push('', '🇩🇿 نخدم كل ولايات الجزائر.', '💬 للحصول على سعر راسلنا على واتساب: https://wa.me/213541737888', '📍 الجزائر – دالي ابراهيم', '🌐 https://cesar-alcham.com', '📞 0541737888', '', ['#الجزائر', '#رخام', '#حجر_طبيعي', '#marbre_algerie', '#Shorts', kindTag].filter(Boolean).join(' '));
  return { title, text: lines.join('\n').slice(0, 5000), tags: [...fixedTags, ...o.tags].slice(0, 30) };
}
// سجل أحداث النشر (للتنبيهات في «أدواتي»): آخر 60 حدثاً
async function evAdd(env, type, title, msg) {
  try { const l = JSON.parse(await env.SOCIAL_KV.get('ytev') || '[]'); l.push({ t: Date.now(), type, title: String(title || '').slice(0, 100), msg: String(msg || '').slice(0, 200) }); if (l.length > 60) l.splice(0, l.length - 60); await env.SOCIAL_KV.put('ytev', JSON.stringify(l)); } catch (e) {}
}
// نفس اللقطة محفوظة بأكثر من ملف (قورنت المدة وثلاث لقطات): تُنشر نسخة واحدة فقط على كل المنصات
const DUPS = [["073a6e2e74714149ec-IMG_5961.mp4","sm-mtnjgwzyw2nt0z.mp4"],["0ae7f21e107a9a9cb1-20b3f778-b66d-4694-9107-38249abb3dd4.mp4","sm-mtnkyzsvhj73f6.mp4"],["0aea5aac969a2475a9-IMG_3390.mp4","sm-mtnjnn4v0ze17v.mp4"],["142d9a0a7a14a0a267-IMG_0746.mp4","sm-mtnk3g1z74zpyn.mp4"],["1b776ab38260af92fe-IMG_6114.mp4","sm-mtnkx46affwch2.mp4"],["1d26acfbf2c27cd341-IMG_1676.mp4","sm-mtnjv77bjedh5t.mp4"],["2a2cfe4d94bfeb4b28-37d5856a-8bef-444d-b369-c1d6568e9204.mp4","sm-mtnk4bqhxp1vze.mp4"],["2e60efeb37556c2446-IMG_3341.mp4","sm-mtnjoj9phzwsmx.mp4"],["374fc3bb9c01d005d3-e6e26f257d1af1b30b0d034830a58869_1.mp4","sm-mtnjtncl6xzvk6.mp4"],["455c5770bcf49706c8-IMG_5954.mp4","sm-mtnje0uc8zkn1r.mp4"],["53b2e3f27cfd4ba6b9-IMG_4095.mp4","sm-mtnjjfy6cq7cnk.mp4"],["54e0d6416b1aeb0e5b-9238ecac-cb7d-4548-8386-4d61a2f371f9.mp4","sm-mtnjs36csutqtw.mp4"],["5c526ffb68f28fe4e3-IMG_6189.mp4","sm-mtnkh972drfxar.mp4"],["66bf7b98ceb1527f9c-IMG_1190.mp4","sm-mtnk2clxdwv2et.mp4"],["765eeeb8b34db8805e-607f544a-544f-4585-8ce5-6702ee40ec59.mp4","sm-mtnkpkh9itqisc.mp4"],["818e7ed61a9ad56cec-IMG_4169.mp4","sm-mtnjis5h6u5vt1.mp4"],["92b6291cf447cd7f4d-IMG_6198.mp4","sm-mtnkj0w4j1wnyn.mp4"],["9438fe9ca3efb2c7bc-4584a46c-f8dc-466f-af72-81eaa00b1eac.mp4","sm-mtnkm1ruseix4i.mp4"],["9f9543906fada9afe5-v09044g40000cqkbmk7og65qpb1nubog.mp4","sm-mtnkus5oq4v0pm.mp4"],["a1ff523943ae19250c-d2adef51-9774-49af-898a-70f3244f59a4.mp4","sm-mtnkrztpkq9256.mp4"],["a317aea277700bbfbb-IMG_0691.mp4","sm-mtnk5hqhd8ejdd.mp4"],["b0286dcf4270fbd7bd-b028684e-2ed1-4af7-9fdf-607e7d54cde1.mp4","sm-mtnklhz3ufstzu.mp4"],["cef93b2862da07c941-IMG_3071.mp4","sm-mtnjqgcatop6dh.mp4"],["d2093e83909aa57320-IMG_4174.mp4","sm-mtnjlu6pzcm552.mp4"],["d3a185bdc80de093df-7aefbea3-89ac-4835-b312-d8a9dc664767.mp4","sm-mtnjxzmyumlbwa.mp4"],["d6d47e97c59d563c88-IMG_0951.mp4","sm-mtnk18ur3b9uza.mp4"],["da309ddbe108f86946-VID_20260510_183736.mp4","sm-mtnjwwzejb18fp.mp4"],["de846aad4d5710aa42-c2d4587aa8c8447b82cce8c449930b79.mp4","sm-mtnjr87um6pzmx.mp4"],["ed79ab3d39e4d640b7-f9d58040-48aa-4756-b0c8-0370d973ee2f.mp4","sm-mtnkju7a4ab6zw.mp4"],["f6f2ed091f23dd12cb-2f666e33-4fd2-4650-a224-b26bbac05cb0.mp4","sm-mtnko6y93c6hk5.mp4"],["m443864084d63.mp4","out.mp4","sm-yt-gallerynashryt-1797718135218-3mp4-5.mp4"],["m615aad940693.mp4","sm-yt-gallerynashryt-1797716790368-3mp4-1.mp4"],["m825f2de8cf9c.mp4","sm-yt-gallerynashryt-1797718164865-4mp4-6.mp4"],["ma97439f96422.mp4","sm-yt-gallerynashryt-1797716823190-4mp4-2.mp4"],["me574fdba3e42.mp4","sm-yt-gallerynashryt-1797717073881-5mp4-3.mp4"]];
const dupKey = f => { const g = DUPS.find(a => a.includes(f)); return g ? g[0] : f; };
const fileOf = x => String(x.oldUrl || x.url).split('/').pop();
// لقطات طلب المالك سحبها من كل مكان: لا تظهر على الموقع ولا تُنشر من جديد على أي منصة
const HIDDEN = ['2655f7260fc10b81ca-13028F5D-3F70-45A9-9CB7-BD2563E70BF4.mp4'];
// استبدال طلبه المالك: نافورة عليها علامة تيك توك تُسحب، ويحل محلها الأصل بأولوية النشر على يوتيوب والخرائط
const SWAP = { id: 'aHvExgZcHdg', url: 'https://github.com/caysaralsham/cesaralsham/releases/download/ytq-out/nafoura-hadiqa-asli.mp4' };
function swapOriginal(q) {
  const old = q.find(x => x.id === SWAP.id && x.s !== 'x'); if (!old) return 0;
  old.s = 'x';
  if (!q.some(x => x.url === SWAP.url)) q.push({ url: SWAP.url, title: old.title, text: old.text, tags: old.tags, at: new Date().toISOString(), s: 'q', n: -1, first: 1 });
  return 1;
}
function dropDups(q) {
  let n = 0;
  for (const x of q) if (x.s !== 'x' && HIDDEN.includes(fileOf(x))) { x.s = 'x'; n++; }
  for (const g of DUPS) {
    const m = q.filter(x => g.includes(fileOf(x)) && x.s !== 'x'); if (m.length < 2) continue;
    const keep = m.find(x => x.s === 'd' || x.s === 'r') || [...m].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
    for (const x of m) if (x !== keep && (x.s === 'q' || x.s === 'e')) { x.s = 'x'; n++; }
  }
  return n;
}
async function ytqRun(env) {
  const q = await ytqLoad(env), now = Date.now();
  const left = () => q.filter(x => x.s === 'q' || x.s === 'r').length;
  // فيديوان يوميًا بتوقيت الجزائر: واحد صباحًا (11:00) وواحد مساءً (20:00)؛ لكل فترة فيديو واحد فقط مهما تأخر الجدول أو تكرر التشغيل
  const loc = t => new Date(t + 3600e3), day = t => loc(t).toISOString().slice(0, 10), slot = t => (loc(t).getUTCHours() < 16 ? 'am' : 'pm');
  const period = t => loc(t).getUTCHours() < 3 ? day(t - 3 * 3600e3) + 'pm' : day(t) + slot(t);
  // تصحيح لمرة واحدة: الفيديوهات التي نُشرت بإطار أفقي مموه تعود بنسختها العمودية الأصلية إلى القائمة (نفس العنصر، فلا تتكرر على الموقع أو الخرائط أو بنترست)
  let back = 0;
  for (const x of q) if (x.wide && x.s === 'd' && x.oldUrl) { x.prevId = x.id || ''; x.url = x.oldUrl; delete x.oldUrl; delete x.wide; delete x.id; x.s = 'q'; x.n = 0; back++; }
  // فيديوهات حذفها المالك من القناة لأنها ظهرت كفيديو عادي: تعود إلى القائمة لتُنشر Shorts (لا تتكرر: بعد النشر يتغير المعرّف)
  const gone = ['qLz0R_py1Go', 'IMbNwM5HRio', '5T02ecNayXo', 'CP7gbnpF-r8', 'L1kHHOBp0tU', 'X9M7-AdQeEM', 'K7iMXHp4I_4', 'IEok1ISkax8'];
  for (const x of q) if (x.s === 'd' && gone.includes(x.id)) { x.prevId = x.id; delete x.id; x.s = 'q'; x.n = 0; back++; }
  // ما فشل نشره يعود مرة واحدة إلى القائمة
  for (const x of q) if (x.s === 'e' && !x.again) { x.again = 1; x.s = 'q'; x.n = 0; delete x.err; back++; }
  back += swapOriginal(q);
  back += dropDups(q);
  if (back) await ytqSave(env, q);
  // كل فترة تُملأ مرة واحدة: الفترة الحالية تُنشر فوراً، والقادمة (حتى 3 أيام) تُرفع مسبقاً «مجدولة» فينشرها يوتيوب في موعدها مهما تأخر GitHub
  let ev = []; try { ev = JSON.parse(await env.SOCIAL_KV.get('ytev') || '[]'); } catch (e) {}
  const filled = k => q.some(x => x.slot === k && (x.s === 'd' || (x.s === 'r' && x.t >= now - 30 * 60e3))) || ev.some(e => e.type === 'pub' && period(e.t) === k);
  const h = loc(now).getUTCHours(), open = (h >= 11 && h < 16) || h >= 20 || h < 3;
  const prio = q.some(x => x.first && x.s === 'q'); // الفيديو المستعجل: يلحق أقرب موعد، وله رفعة إضافية ضمن حصة يوتيوب
  let nx = open && !filled(period(now)) ? { key: period(now), at: 0 } : null;
  for (let d = 0; d <= 3 && !nx; d++) for (const [p, hh] of [['am', '11'], ['pm', '20']]) {
    const date = day(now + d * 86400e3), at = Date.parse(date + 'T' + hh + ':00:00+01:00');
    if (!nx && at > now + (prio ? 5 : 30) * 60e3 && at <= now + 72 * 3600e3 && !filled(date + p)) nx = { key: date + p, at };
  }
  if (!nx) return { ok: true, ran: 0, left: left(), limit: 'slot' };
  if (q.filter(x => x.up > now - 24 * 3600e3).length >= (prio ? 6 : 5)) return { ok: true, ran: 0, left: left(), limit: 'quota' }; // حصة الرفع اليومية في يوتيوب محدودة
  const due = q.filter(x => (x.s === 'q' || (x.s === 'r' && x.t < now - 30 * 60e3))).sort((x, y) => ((x.n || 0) - (y.n || 0)) || (Date.parse(x.at) - Date.parse(y.at)))[0]; // الفيديو الذي فشل يتأخر: لا يحجب غيره
  if (!due) return { ok: true, ran: 0, left: left() };
  due.s = 'r'; due.t = now; due.slot = nx.key; delete due.pub; await ytqSave(env, q);
  const publishAt = nx.at ? new Date(nx.at).toISOString() : '';
  try {
    const r = await pubYouTube(env, { items: [{ type: 'video', url: due.url }], title: due.title, text: due.text, tags: due.tags, ...(publishAt ? { publishAt } : {}) });
    due.s = 'd'; due.id = r.id; due.note = r.note || ''; due.up = now; delete due.err;
    if (publishAt) { due.pub = publishAt; const w = loc(nx.at).toISOString(); await evAdd(env, 'sch', due.title, 'ينشره يوتيوب يوم ' + w.slice(8, 10) + '/' + w.slice(5, 7) + ' الساعة ' + w.slice(11, 16)); }
    else await evAdd(env, 'pub', due.title, r.id ? 'https://youtu.be/' + r.id : '');
  }
  catch (e) { const m = clean(e.message || e).slice(0, 200); const qt = /quota/i.test(m); delete due.slot; due.err = m; due.n = (due.n || 0) + (qt ? 0 : 1); const gh = String(due.url || '').includes('/releases/download/'); due.s = (qt || (due.n < 3 && gh)) ? 'q' : 'e'; if (qt) await evAdd(env, 'warn', due.title, 'انتهت حصة يوتيوب اليومية، سيُعاد النشر لاحقاً'); else if (due.s === 'e') await evAdd(env, 'err', due.title, 'فشل النشر بعد 3 محاولات: ' + m); }
  await ytqSave(env, q);
  return { ok: true, ran: 1, id: due.id || '', err: due.err || '', publishAt: due.pub || '', left: left() };
}

// ---------- Google Maps: فيديو واحد يومياً من قائمة النشر (بلا تكرار، الكبير يُحوَّل إلى التصغير، ويتخطى العام العنوان) ----------
async function gbpRun(env) {
  const st = JSON.parse(await env.SOCIAL_KV.get('gbpst') || '{"done":[],"skip":[]}'), q = await ytqLoad(env), now = Date.now();
  const key = x => String(x.oldUrl || x.url).split('/').pop();
  const todo = q.filter(x => GHOUT.test(String(x.url || '')) && Date.parse(x.at) <= now && x.s !== 'x' && !st.done.some(d => dupKey(d) === dupKey(key(x))) && !st.skip.includes(key(x)) && !/^\s*رخام وحجر طبيعي\s*$/.test(String(x.title || '').split('|')[0])).sort((a, b) => (b.first || 0) - (a.first || 0) || Date.parse(a.at) - Date.parse(b.at));
  if (!todo.length) return { ok: true, ran: 0, left: 0 };
  const t = await getTok(env, 'gbp');
  let loc = t.loc; if (!loc || t.maps === undefined) { const l = await gbpLoc(t.access); loc = l.name; t.loc = loc; t.name = l.title; t.maps = l.maps || ''; await env.SOCIAL_KV.put('tok:gbp', JSON.stringify(t)); }
  let err = '';
  for (const x of todo.slice(0, 3)) {
    try { const r = await gbpVideo(t, loc, x.url, t.maps); st.done.push(key(x)); st.last = { title: String(x.title).split('|')[0].trim(), at: new Date().toISOString(), id: r.id }; await env.SOCIAL_KV.put('gbpst', JSON.stringify(st)); return { ok: true, ran: 1, title: st.last.title, left: todo.length - 1, err: '' }; }
    catch (e) { const m = clean(e.message || e).slice(0, 200); err = m; if (/^BIG/.test(m)) { await bigAdd(env, x.url, x.title); st.skip.push(key(x)); err = ''; continue; } break; }
  }
  await env.SOCIAL_KV.put('gbpst', JSON.stringify(st));
  return { ok: true, ran: 0, left: todo.length, err };
}

// ---------- Pinterest: فيديو واحد يومياً من قائمة النشر إلى لوحة القسم برابط صفحة القسم ----------
const PIN_PAGE = { 'جرون حمامات رخام': 'a3mal-bassin-en-bloc-de-marbre', 'مغاسل من الرخام الطبيعي': 'a3mal-lavabo-en-marbre-naturel', 'نوافير رخام': 'a3mal-fontaines-en-marbre', 'شلالات مياه': 'a3mal-cascades-murales', 'شمينه رخام': 'a3mal-cheminees-en-marbre', 'سبالات مياه رخام': 'a3mal-sabils-en-marbre', 'أعمدة ودرابزينات رخام': 'a3mal-colonnes-et-balustrades-en-marbre' };
async function pinRun(env) {
  const st = JSON.parse(await env.SOCIAL_KV.get('pinst') || '{"done":[]}'), q = await ytqLoad(env), now = Date.now();
  const key = x => String(x.oldUrl || x.url).split('/').pop();
  const todo = q.filter(x => GHOUT.test(String(x.url || '')) && Date.parse(x.at) <= now && x.s !== 'x' && !st.done.some(d => dupKey(d) === dupKey(key(x))) && !/^\s*رخام وحجر طبيعي\s*$/.test(String(x.title || '').split('|')[0])).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (!todo.length) return { ok: true, ran: 0, left: 0 };
  let err = '';
  for (const x of todo.slice(0, 5)) {
    const ar = String(x.title).split('|')[0].trim(), cat = svCat(ar), page = PIN_PAGE[cat];
    try {
      const r = await pubPinterest(env, { items: [{ type: 'video', url: x.url }], title: ar, text: ar + ' — قيصر الشام للحجر والرخام، دالي إبراهيم، الجزائر. للاستفسار والأسعار تواصلوا معنا.', link: page ? SITE + '/' + page + '.html' : SITE, boardName: cat || 'أعمال الرخام والحجر' });
      st.done.push(key(x)); st.last = { title: ar, at: new Date().toISOString(), id: r.id }; await env.SOCIAL_KV.put('pinst', JSON.stringify(st));
      return { ok: true, ran: 1, title: ar, left: todo.length - 1, err: '' };
    } catch (e) { err = clean(e.message || e).slice(0, 200); if (!/Memory limit|أكبر من/.test(err)) break; }
  }
  return { ok: true, ran: 0, left: todo.length, err };
}

// ---------- فيديوهات الموقع تلقائياً من قائمة النشر (بلا حاجة لدخول المالك) ----------
const SV_RULES = [[/جرن|جرون|اجران/, 'جرون حمامات رخام'], [/مغسل|مغاسل/, 'مغاسل من الرخام الطبيعي'], [/نافور|نوافير|فسقي/, 'نوافير رخام'], [/شلال/, 'شلالات مياه'], [/شمين|مدفا/, 'شمينه رخام'], [/سبيل|سبال/, 'سبالات مياه رخام'], [/عمود|اعمد|درابزين|تاج عمود|قاعدة عمود/, 'أعمدة ودرابزينات رخام'], [/طاول/, 'طاولات رخام'], [/تابلو|ارضي|ميدالي|سجاد|روزا|روزيت/, 'تابلوهات أرضية رخام'], [/واجه|تغليف/, 'واجهات منازل حجر'], [/محراب|مسجد/, 'ديكورات مساجد'], [/حائط|حوائط|جدار|منحوت|لوح|كسوه|تلبيس/, 'حوائط رخام منحوتة'], [/حمام/, 'حمامات رخام']];
const svNorm = x => String(x || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
const svCat = t => { const n = svNorm(t); for (const [re, c] of SV_RULES) if (re.test(n)) return c; return ''; };
async function siteVideos(env) {
  const q = await ytqLoad(env), now = Date.now(), out = [];
  for (const x of q) {
    if (x.s === 'x') continue;
    const gh = GHOUT.test(String(x.url || '')); if (!gh && !/^https:\/\/firebasestorage\.googleapis\.com\//.test(String(x.url || ''))) continue;
    const pa = Date.parse(x.at); if (!pa || pa > now) continue;
    const parts = String(x.title || '').split('|'), ar = parts[0].trim();
    if (!ar || /^رخام وحجر طبيعي\s*$/.test(ar)) continue;
    const key = gh ? x.url.split('/').pop() : x.url.split('?')[0].split('/').pop();
    out.push({ id: 'ytq-' + key.replace(/[^A-Za-z0-9-]/g, '').slice(0, 60), title: ar.slice(0, 100), titleFr: (parts[1] || '').replace(/[–-]\s*الجزائر\s*$/, '').trim(), category: svCat(ar), ext: 'mp4', url: gh ? 'https://cesar-alcham.com/yv/' + key : x.url, poster: gh ? 'https://cesar-alcham.com/yv/' + key.replace(/\.mp4$/, '.jpg') : '', createdAt: pa, pubAt: pa, src: 'ytq' });
  }
  return out;
}

// ---------- قائمة المعالجة على الخادم (GitHub Actions يضيف الباركود والموسيقى) ----------
const encLoad = async env => JSON.parse(await env.SOCIAL_KV.get('encq') || '[]').map(noWordIn);
const encSave = (env, q) => env.SOCIAL_KV.put('encq', JSON.stringify(q));
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');

const JOB_ROUTES = ['ytq-run', 'ytq-wide-next', 'ytq-wide-apply', 'gbp-run', 'gbp-big-next', 'gbp-big-done', 'gbp-big-again', 'pin-run', 'ytq-mirror-next', 'ytq-mirror-done', 'ytq-heal', 'ytq-retitle-next', 'ytq-retitle', 'enc-retry', 'enc-next', 'enc-done'];

export async function onRequest({ request, env, params }) {
  const parts = [].concat(params.path || []); const [a, b] = parts; const url = new URL(request.url);
  // رجوع المنصة بعد الموافقة
  if (PF[a] && !b && request.method === 'GET') {
    if (!env.SOCIAL_KV) return page('مخزن المفاتيح (SOCIAL_KV) غير مفعّل في Cloudflare', false);
    const err = url.searchParams.get('error'); if (err) return page('لم تتم الموافقة: ' + clean(url.searchParams.get('error_description') || err), false);
    const state = url.searchParams.get('state') || '', code = url.searchParams.get('code') || '';
    const ok = state && await env.SOCIAL_KV.get('st:' + a + ':' + state); if (!ok || !code) return page('انتهت صلاحية طلب الربط — حاول من جديد', false);
    await env.SOCIAL_KV.delete('st:' + a + ':' + state);
    try {
      const d = await PF[a].token(env, { grant_type: 'authorization_code', code, redirect_uri: redirect(a) });
      let who = {}; try { who = await PF[a].who(d.access_token, env); } catch (e) {}
      await saveTok(env, a, d, { name: who.name || '', ...(who.loc ? { loc: who.loc } : {}) });
      return page('تم ربط ' + PF[a].name + (who.name ? ' — ' + who.name : ''), true);
    } catch (e) { return page(clean(e.message), false); }
  }
  // أوامر المهام التلقائية: لا تُقبل إلا من GitHub Actions في مستودع الموقع، أو من المالك بعد تسجيل الدخول
  if (request.method === 'POST' && JOB_ROUTES.includes(a) && !(await verifyJob(request)) && !(await verifyUser(request, env))) return json({ ok: false, error: 'login' }, 401);
  if (a === 'ytq-run' && request.method === 'POST') { // يستدعيه GitHub Actions؛ لا ينشر إلا ما حان موعده
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    try { return json(await ytqRun(env)); } catch (e) { return json({ ok: false, error: clean(e.message) }, 500); }
  }
  if (a === 'ytq-wide-next' && request.method === 'POST') { // يعطي أسماء أول فيديوهات منتظرة لتُحوَّل إلى شكل أفقي عادي (بلا بيانات حساسة)
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const q = await ytqLoad(env), n = Math.min(5, Number(new URL(request.url).searchParams.get('n')) || 3);
    const names = q.filter(x => x.s === 'q' && !x.wide && GHOUT.test(String(x.url || ''))).sort((x, y) => ((x.n || 0) - (y.n || 0)) || (Date.parse(x.at) - Date.parse(y.at))).slice(0, n).map(x => String(x.url).split('/').pop());
    return json({ ok: true, names });
  }
  if (a === 'ytq-wide-apply' && request.method === 'POST') { // يستبدل ملف الفيديو المنتظر بنسخته الأفقية wd-<الاسم> بعد التأكد أنها مرفوعة؛ يحتفظ بالرابط القديم لمنع التكرار
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const b = await request.json().catch(() => ({})), q = await ytqLoad(env), res = [];
    for (const nm of (Array.isArray(b.names) ? b.names : []).slice(0, 5)) {
      const x = q.find(i => i.s === 'q' && !i.wide && String(i.url).split('/').pop() === String(nm));
      if (!x || !/^[A-Za-z0-9._-]+$/.test(String(nm))) { res.push({ name: nm, ok: false }); continue; }
      const nu = String(x.url).replace(/[^/]+$/, 'wd-' + nm), h = await fetch(nu, { method: 'HEAD' }).catch(() => null);
      if (!h || !h.ok || !GHOUT.test(nu)) { res.push({ name: nm, ok: false }); continue; }
      x.oldUrl = x.url; x.url = nu; x.wide = true; res.push({ name: nm, ok: true });
    }
    await ytqSave(env, q); return json({ ok: true, res });
  }
  if (a === 'gbp-run' && request.method === 'POST') { // يستدعيه GitHub Actions: فيديو واحد إلى Google Maps
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    try { return json(await gbpRun(env)); } catch (e) { return json({ ok: false, error: clean(e.message) }, 500); }
  }
  if (a === 'gbp-big-next' && request.method === 'POST') { // يستدعيه GitHub Actions: أقدم فيديو كبير ينتظر التصغير
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const it = (await bigList(env)).find(x => x.s === 'q' || (x.s === 'r' && x.t < Date.now() - 60 * 60e3)); if (!it) return json({ ok: true, item: null });
    const { k, ...v } = it; v.s = 'r'; v.t = Date.now(); await env.SOCIAL_KV.put(k, JSON.stringify(v)); return json({ ok: true, item: { k, url: v.url } });
  }
  if (a === 'gbp-big-done' && request.method === 'POST') { // بعد التصغير: يرفع النسخة الصغيرة إلى Maps
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    try { return json(await bigDone(env, await request.json().catch(() => ({})))); } catch (e) { return json({ ok: false, error: clean(e.message) }, 500); }
  }
  if (a === 'gbp-big-again' && request.method === 'POST') { // يعيد آخر n فيديو تُخطّي سابقاً بسبب الحجم إلى طابور التصغير
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const n = Math.min(10, Math.max(0, Number(new URL(request.url).searchParams.get('n')) || 0)), st = JSON.parse(await env.SOCIAL_KV.get('gbpst') || '{"skip":[]}'), q = await ytqLoad(env), added = [];
    for (const key of n ? st.skip.slice(-n) : []) { const x = q.find(i => String(i.oldUrl || i.url).split('/').pop() === key); if (x && GHOUT.test(String(x.url)) && await bigAdd(env, x.url, x.title)) added.push(String(x.title).split('|')[0].trim()); }
    return json({ ok: true, added });
  }
  if (a === 'gbp-status' && request.method === 'GET') { const st = JSON.parse(await env.SOCIAL_KV.get('gbpst') || '{"done":[],"skip":[]}'); return json({ ok: true, done: st.done.length, skip: st.skip.length, last: st.last || null, keys: st.done, big: (await bigList(env)).map(x => ({ title: x.title, s: x.s, err: x.err || '' })) }); }
  if (a === 'pin-run' && request.method === 'POST') { // يستدعيه GitHub Actions: فيديو واحد إلى Pinterest
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    try { return json(await pinRun(env)); } catch (e) { return json({ ok: false, error: clean(e.message) }, 500); }
  }
  if (a === 'pin-status' && request.method === 'GET') { const st = JSON.parse(await env.SOCIAL_KV.get('pinst') || '{"done":[]}'); return json({ ok: true, done: st.done.length, last: st.last || null, keys: st.done }); }
  if (a === 'ytq-mirror-next' && request.method === 'POST') { // يستدعيه GitHub Actions: أقدم فيديو ما زال على Firebase ليُنسخ إلى ytq-out
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const q = await ytqLoad(env), it = q.filter(x => x.s !== 'd' && /^https:\/\/firebasestorage\.googleapis\.com\//.test(String(x.url || ''))).sort((x, y) => Date.parse(x.at) - Date.parse(y.at))[0];
    return json({ ok: true, url: it ? it.url : '' });
  }
  if (a === 'ytq-mirror-done' && request.method === 'POST') { // يستبدل رابط Firebase برابط ytq-out ويعيد الفيديو إلى الطابور
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const bd = await request.json().catch(() => ({})), q = await ytqLoad(env), it = q.find(x => x.url === bd.from && x.s !== 'd');
    if (!it || !GHOUT.test(String(bd.to || ''))) return json({ ok: false, error: 'bad' }, 400);
    it.url = bd.to; it.s = 'q'; it.n = 0; delete it.err; await ytqSave(env, q); return json({ ok: true });
  }
  if (a === 'ytq-heal' && request.method === 'POST') { // يعيد إلى قائمة النشر فيديوهات انتهت معالجتها لكن سقط سجلّها (تعارض كتابة): الملف موجود في ytq-out
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const eq = await encLoad(env), yq = await ytqLoad(env), have = new Set(yq.map(x => String(x.url).split('/').pop())); let n = 0;
    for (const e of eq) {
      if (e.s !== 'd') continue;
      const file = (e.id + '-' + e.name + '.mp4').replace(/[^A-Za-z0-9._-]/g, '_');
      if (have.has(file)) continue;
      yq.push({ url: 'https://github.com/caysaralsham/cesaralsham/releases/download/ytq-out/' + file, title: e.title, text: e.text, tags: e.tags, at: e.at, s: 'q' }); n++;
    }
    if (n) { yq.sort((x, y) => Date.parse(x.at) - Date.parse(y.at)); await ytqSave(env, yq); }
    return json({ ok: true, healed: n, total: yq.length });
  }
  if (a === 'ytq-retitle-next' && request.method === 'POST') { // GitHub Actions: أول فيديو مجدول ينتظر تحسين عنوانه (لم يحن موعده)
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const q = await ytqLoad(env), it = q.find(x => x.s === 'q' && !x.rt && Date.parse(x.at) > Date.now() + 30 * 60e3);
    return json({ ok: true, url: it ? it.url : null });
  }
  if (a === 'ytq-retitle' && request.method === 'POST') { // GitHub Actions: لقطة من الفيديو → عنوان ووصف ووسوم جديدة (مرة واحدة لكل فيديو لم ينشر بعد)
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const bd = await request.json().catch(() => ({})), img = String(bd.img || '').replace(/^data:image\/jpeg;base64,/, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(img) || img.length < 500 || img.length > 1.5e6) return json({ ok: false, error: 'bad-image' }, 400);
    const q = await ytqLoad(env), it = q.find(x => x.url === bd.url && x.s === 'q' && !x.rt && Date.parse(x.at) > Date.now() + 30 * 60e3);
    if (!it) return json({ ok: false, error: 'not-found' }, 404);
    const r = await geminiMeta(env, img, []);
    if (!r.ok) { if (r.error === 'rate') return json({ ok: false, error: 'rate' }, 429); it.rn = (it.rn || 0) + 1; if (it.rn >= 3) it.rt = 2; await ytqSave(env, q); return json({ ok: false, error: r.error }, 502); }
    const m = buildMeta(r); it.title = m.title; it.text = m.text; it.tags = m.tags; it.rt = 1; await ytqSave(env, q);
    return json({ ok: true, title: m.title });
  }
  if (a === 'site-videos' && request.method === 'GET') { // عام: فيديوهات القائمة التي حان موعدها، يدمجها الموقع مع معرض الفيديو
    if (!env.SOCIAL_KV) return json({ ok: true, items: [] });
    const r = json({ ok: true, items: await siteVideos(env) }); r.headers.set('cache-control', 'public, max-age=120'); return r;
  }
  if (a === 'enc-status' && request.method === 'GET') { // عام للقراءة فقط: حالة طابور المعالجة (بلا أي رابط أو سر)
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const q = await encLoad(env), c = {}; q.forEach(x => { c[x.s] = (c[x.s] || 0) + 1 });
    return json({ ok: true, counts: c, open: q.filter(x => x.s !== 'd').map(x => ({ name: x.name, s: x.s, n: x.n || 0, err: x.err || '', t: x.t || 0 })) });
  }
  if (a === 'enc-retry' && request.method === 'POST') { // يعيد المحاولة للفيديوهات التي فشلت معالجتها (إعادة وضعها في الطابور فقط)
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const q = await encLoad(env); let n = 0; q.forEach(x => { if (x.s === 'e') { x.s = 'q'; x.n = 0; delete x.err; n++ } });
    if (n) await encSave(env, q); return json({ ok: true, n });
  }
  if (a === 'enc-next' && request.method === 'POST') { // يستدعيه GitHub Actions: يعطي أقدم فيديو ينتظر المعالجة
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const q = await encLoad(env), now = Date.now();
    const it = q.find(x => x.s === 'q' || (x.s === 'r' && x.t < now - 45 * 60e3));
    if (!it) return json({ ok: true, item: null, left: 0 });
    it.s = 'r'; it.t = now; await encSave(env, q);
    return json({ ok: true, item: { id: it.id, src: it.src, ov: it.ov, name: it.name, mus: it.mus }, left: q.filter(x => x.s === 'q' || x.s === 'r').length });
  }
  if (a === 'enc-done' && request.method === 'POST') { // يستدعيه GitHub Actions بعد المعالجة؛ لا يقبل إلا رابط ملف من إصدار ytq-out في هذا المستودع
    if (!env.SOCIAL_KV) return json({ ok: false, error: 'no-kv' }, 503);
    const bd = await request.json().catch(() => ({})), q = await encLoad(env), it = q.find(x => x.id === bd.id && x.s === 'r');
    if (!it) return json({ ok: false, error: 'not-found' }, 404);
    if (bd.ok && GHOUT.test(String(bd.url))) {
      const yq = await ytqLoad(env);
      if (!yq.some(x => x.url === bd.url)) { yq.push({ url: bd.url, title: it.title, text: it.text, tags: it.tags, at: it.at, s: 'q' }); if (yq.length > 400) yq.splice(0, yq.length - 400); await ytqSave(env, yq); }
      it.s = 'd'; delete it.err;
    } else { it.n = (it.n || 0) + 1; it.err = clean(String(bd.err || 'فشل')).slice(0, 200); it.s = it.n < 3 ? 'q' : 'e'; if (it.s === 'e') await evAdd(env, 'err', it.name, 'فشلت معالجة الفيديو بعد 3 محاولات: ' + it.err); }
    await encSave(env, q); return json({ ok: true, s: it.s });
  }
  if (!(await verifyUser(request, env))) return json({ ok: false, error: 'login' }, 401);
  try {
    if (a === 'enc-add' && request.method === 'POST') {
      const bd = await request.json(), q = await encLoad(env), have = new Set(q.map(x => x.src)); let n = 0; const files = [];
      for (const it of (bd.items || []).slice(0, 60)) {
        const ex = q.find(x => x.src === it.src); if (ex) { files.push({ src: it.src, out: ex.id + '-' + ex.name + '.mp4' }); continue; }
        const at = new Date(it.at); if (!ALLOW.test(String(it.src)) || !ALLOW.test(String(it.ov)) || isNaN(at)) continue;
        let tags = []; if (Array.isArray(it.tags)) tags = it.tags.map(t => String(t || '').slice(0, 40)).slice(0, 30);
        const mus = ['calme', 'luxe', 'energique', 'oriental'].includes(it.mus) ? it.mus : 'none';
        const ni = { id: rid(), src: it.src, ov: it.ov, name: String(it.name || 'video').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60), mus, title: String(it.title || '').slice(0, 100), text: String(it.text || '').slice(0, 5000), tags, at: at.toISOString(), s: 'q' }; q.push(ni); files.push({ src: it.src, out: ni.id + '-' + ni.name + '.mp4' }); have.add(it.src); n++;
      }
      if (q.length > 200) q.splice(0, q.length - 200);
      await encSave(env, q); return json({ ok: true, added: n, files, left: q.filter(x => x.s === 'q' || x.s === 'r').length });
    }
    if (a === 'ytq-events') { const l = JSON.parse(await env.SOCIAL_KV.get('ytev') || '[]'); return json({ ok: true, items: l.slice().reverse() }); }
    if (a === 'enc-list') { const q = await encLoad(env); return json({ ok: true, items: q.map(x => ({ id: x.id, name: x.name, title: x.title, at: x.at, s: x.s, mus: x.mus || 'none', err: x.err || '' })) }); }
    if (a === 'ytq-add' && request.method === 'POST') {
      const bd = await request.json(), q = await ytqLoad(env), have = new Set(q.map(x => x.url)); let n = 0;
      for (const it of (bd.items || []).slice(0, 60)) {
        const at = new Date(it.at); if (!ALLOW.test(String(it.url)) || isNaN(at) || have.has(it.url)) continue;
        let tags = []; if (Array.isArray(it.tags)) tags = it.tags.map(t => String(t || '').slice(0, 40)).slice(0, 30);
        q.push({ url: it.url, title: String(it.title || '').slice(0, 100), text: String(it.text || '').slice(0, 5000), tags, at: at.toISOString(), s: 'q' }); have.add(it.url); n++;
      }
      if (q.length > 400) q.splice(0, q.length - 400);
      await ytqSave(env, q); return json({ ok: true, added: n, left: q.filter(x => x.s === 'q').length });
    }
    if (a === 'ytq-retry' && request.method === 'POST') { // إعادة محاولة كل ما فشل نشره (يعود للقائمة بحسب موعده)
      const q = await ytqLoad(env); let n = 0; for (const x of q) if (x.s === 'e') { x.s = 'q'; x.n = 0; delete x.err; n++; } if (n) await ytqSave(env, q); return json({ ok: true, n });
    }
    if (a === 'ytq-list') { const q = await ytqLoad(env); return json({ ok: true, items: q.filter(x => x.s !== 'x').map(x => ({ title: x.title, at: x.at, s: x.s, id: x.id || '', pub: x.pub || '', err: x.err || '', url: x.url })) }); }
    if (a === 'status') {
      const out = {}; for (const k of Object.keys(PF)) { const c = configured(env, k); let t = null; if (c) t = JSON.parse(await env.SOCIAL_KV.get('tok:' + k) || 'null'); out[k] = { configured: c, connected: !!(t && (t.refresh || t.exp > Date.now())), name: t ? t.name || '' : '', board: t ? t.board || '' : '', missing: c ? [] : [!env.SOCIAL_KV && 'SOCIAL_KV', !PF[k].id(env) && 'ID', !PF[k].secret(env) && 'SECRET'].filter(Boolean) }; }
      return json({ ok: true, ...out });
    }
    if (a === 'connect' && PF[b] && request.method === 'POST') {
      if (!configured(env, b)) return json({ ok: false, error: PF[b].name + ' غير مُعدّ بعد في Cloudflare' });
      const state = crypto.randomUUID(); await env.SOCIAL_KV.put('st:' + b + ':' + state, '1', { expirationTtl: 900 });
      return json({ ok: true, url: PF[b].auth(env, state) });
    }
    if (a === 'ytcheck') { // هل الفيديو ما زال موجوداً على القناة؟ (لفحص التكرار)
      const ids = String(url.searchParams.get('id') || '').split(',').filter(x => /^[\w-]{6,20}$/.test(x)).slice(0, 50); if (!ids.length) return json({ ok: true, exists: {} });
      const tk = await getTok(env, 'youtube'); const r = await fetch('https://www.googleapis.com/youtube/v3/videos?part=id&id=' + ids.join(','), { headers: { authorization: 'Bearer ' + tk.access } });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error('YouTube: ' + clean((d.error && d.error.message) || r.status));
      const have = new Set((d.items || []).map(x => x.id)); return json({ ok: true, exists: Object.fromEntries(ids.map(x => [x, have.has(x)])) });
    }
    if (a === 'ytplaylists' && request.method === 'POST') { // إنشاء قوائم التشغيل لكل الأقسام مرة واحدة (الموجودة لا تتكرر)
      const bd = await request.json(); const cats = [...new Set((bd.cats || []).map(x => String(x).trim()).filter(Boolean))].slice(0, 60);
      const tk = await getTok(env, 'youtube'); let mine; try { mine = await ytMyPlaylists(tk); } catch (e) { return json({ ok: false, error: ytPlErr(e) }); }
      const made = [], had = [], fail = [];
      for (const c of cats) { try { const r = await ytPlaylist(env, tk, c, mine); (r.created ? made : had).push(plTitle(c).split('|')[0].trim()); } catch (e) { fail.push(plTitle(c).split('|')[0].trim() + ': ' + ytPlErr(e)); if (e.status === 403) break; } }
      return json({ ok: !fail.length || made.length + had.length > 0, made, had, fail });
    }
    if (a === 'pinned') return json({ ok: true, pinned: JSON.parse(await env.SOCIAL_KV.get('pinfb') || '{}') });
    if (a === 'boards') {
      const t = await getTok(env, 'pinterest'); const d = await pinApi(env, t, '/v5/boards?page_size=100');
      return json({ ok: true, boards: (d.items || []).map(x => ({ id: x.id, name: x.name })), board: t.board || '' });
    }
    if (a === 'board' && request.method === 'POST') { const bd = await request.json(); const t = JSON.parse(await env.SOCIAL_KV.get('tok:pinterest') || '{}'); t.board = String(bd.board || ''); await env.SOCIAL_KV.put('tok:pinterest', JSON.stringify(t)); return json({ ok: true }); }
    if (a === 'publish' && PF[b] && request.method === 'POST') {
      if (!configured(env, b)) return json({ ok: false, error: PF[b].name + ' غير مُعدّ بعد في Cloudflare' });
      const body = await request.json();
      const r = b === 'youtube' ? await pubYouTube(env, body) : b === 'pinterest' ? await pubPinterest(env, body) : b === 'gbp' ? await pubGbp(env, body) : await pubTikTok(env, body);
      return json({ ok: true, ...r });
    }
    return json({ ok: false, error: 'not-found' }, 404);
  } catch (e) { return json({ ok: false, error: clean(e.message || e) }); }
}
