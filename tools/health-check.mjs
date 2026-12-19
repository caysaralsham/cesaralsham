// فحص صحة الموقع (كل 3 ساعات من GitHub Actions، ومن زر «افحص الآن» بلوحة الموقع)
// بيفحص: قراءة بيانات الموقع، كل الصور والفيديوهات بمخزن Firebase (وبيكشف إذا حساب الدفع بجوجل موقوف)،
// كل صفحات الـ sitemap، وبيحسب حجم المخزن. النتيجة: status/health.json بفرع «status» (ما بيعمل نشر للموقع).
// الاستعمال: node tools/health-check.mjs <مجلد الإخراج>
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.resolve(process.argv[2] || 'status');
const SITE = 'https://cesar-alcham.com';
const PROJECT = 'basel-7b29b', COL = 'cesar_website';
const BUCKET = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/basel-7b29b\.(?:firebasestorage\.app|appspot\.com)\/o\/([^?]+)/;
const VID = /\.(mp4|mov|webm|m4v)(\?|$)/i;

function val(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)]));
  return null;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchT(url, opt = {}, ms = 25000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opt, signal: c.signal, redirect: 'follow' }); } finally { clearTimeout(t); }
}
async function pool(list, n, fn) { const q = list.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }

const problems = [];
const add = (key, level, title, detail, fix) => problems.push({ key, level, title, detail, fix });

// 1) بيانات الموقع من Firestore
let docs = {};
try {
  const key = (fs.readFileSync(path.join(ROOT, 'works.html'), 'utf8').match(/apiKey:\s*"([^"]+)"/) || [])[1];
  let token = '';
  do {
    const u = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COL}?pageSize=50${key ? '&key=' + key : ''}${token ? '&pageToken=' + token : ''}`;
    const r = await fetchT(u); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    for (const d of j.documents || []) docs[d.name.split('/').pop()] = Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, val(x)]));
    token = j.nextPageToken || '';
  } while (token);
} catch (e) {
  add('firestore', 'bad', 'بيانات الموقع ما عم تنقرا', 'قاعدة البيانات (Firestore) ما ردّت: ' + e.message, 'افتح console.firebase.google.com وتأكد إن مشروع basel-7b29b شغّال وحساب الدفع سليم.');
}
const items = [], videos = [];
for (const [id, d] of Object.entries(docs)) {
  if (id.startsWith('items_')) (d.items || []).forEach(x => x && x.id && items.push(x));
  else if (id.startsWith('videos_')) (d.items || []).forEach(x => x && x.id && (!x.pubAt || x.pubAt <= Date.now()) && videos.push(x));
}
const uniq = (arr) => { const s = new Set(); return arr.filter(x => !s.has(x.id) && s.add(x.id)); };
const I = uniq(items), V = uniq(videos);

// 2) كل ملفات المخزن (صور + فيديو + أغلفة)
const media = new Map(); // url -> {kind, owner}
for (const it of I) if (it.img && BUCKET.test(it.img)) media.set(it.img, { kind: 'img', id: it.id, title: it.title || '' });
for (const v of V) for (const [f, u] of Object.entries(v)) if (typeof u === 'string' && BUCKET.test(u)) media.set(u, { kind: VID.test(decodeURIComponent(u)) ? 'vid' : 'img', id: v.id, title: v.title || '', video: true, field: f });
let imgBytes = 0, vidBytes = 0, okN = 0; const broken = []; const errCodes = {}; let billingMsg = '';
await pool([...media.keys()], 16, async (u) => {
  const m = media.get(u);
  for (let t = 1; t <= 2; t++) {
    try {
      const r = await fetchT(u, { headers: { Range: 'bytes=0-0' } });
      if (r.ok) {
        const cr = r.headers.get('content-range') || ''; const size = Number(cr.split('/')[1] || r.headers.get('content-length') || 0);
        if (m.kind === 'vid') vidBytes += size; else imgBytes += size; okN++; try { await r.body?.cancel(); } catch {}
        return;
      }
      const txt = await r.text().catch(() => '');
      if (r.status === 402 || /billing|delinquent/i.test(txt)) billingMsg = (txt.match(/"message"\s*:\s*"([^"]+)"/) || [])[1] || ('HTTP ' + r.status);
      if (t === 2 || r.status === 404 || r.status === 402) { errCodes[r.status] = (errCodes[r.status] || 0) + 1; broken.push({ id: m.id, kind: m.kind, video: !!m.video, title: String(m.title).split('|')[0].trim().slice(0, 80), status: r.status }); return; }
    } catch (e) { if (t === 2) { errCodes.net = (errCodes.net || 0) + 1; broken.push({ id: m.id, kind: m.kind, video: !!m.video, title: String(m.title).split('|')[0].trim().slice(0, 80), status: 'net' }); return; } }
    await sleep(1500);
  }
});
if (billingMsg) add('billing', 'bad', 'حساب الدفع بجوجل موقوف — الصور والفيديوهات ما عم تفتح', 'Google رفضت تسليم ملفات المخزن: ' + billingMsg, 'افتح console.cloud.google.com/billing ← Payment method، تأكد إن البطاقة شغّالة وادفع المبلغ المستحق. الصور بترجع لحالها خلال دقائق.');
else if (media.size && broken.length > media.size * 0.3) add('storage', 'bad', `${broken.length} ملف من ${media.size} ما عم يفتح`, 'أغلب الملفات فاشلة — غالباً المشكلة بالمخزن نفسه مش بالصور. الرموز: ' + JSON.stringify(errCodes), 'افتح console.firebase.google.com ← Storage وتأكد إنه شغّال.');
else if (broken.length) add('broken', 'warn', `${broken.length} ملف ما عم يفتح`, broken.slice(0, 8).map(b => (b.video ? 'فيديو: ' : '') + (b.title || b.id)).join('، '), 'افتح «صحة الموقع» بلوحة الموقع: كل ملف إله زر يفتحه، احذفه أو ارفعه من جديد.');

// 3) بيانات ناقصة
const noCat = I.filter(x => !String(x.category || '').trim()).length;
if (noCat) add('nocat', 'warn', `${noCat} صورة بلا قسم`, 'هالصور ما بتبيّن بأي صفحة بالموقع.', 'افتح «الصور» بلوحة الموقع، القسم «بلا قسم»، وحطلها قسم.');

// 4) صفحات الموقع (من sitemap)
let pages = [], pagesBad = [];
try {
  const sm = await (await fetchT(SITE + '/sitemap.xml')).text();
  pages = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim()).filter(u => u.startsWith(SITE));
  await pool(pages, 8, async (u) => {
    try { const r = await fetchT(u, {}, 20000); if (!r.ok) pagesBad.push({ url: u.replace(SITE, '') || '/', status: r.status }); try { await r.body?.cancel(); } catch {} }
    catch (e) { pagesBad.push({ url: u.replace(SITE, '') || '/', status: 'net' }); }
  });
} catch (e) { add('sitemap', 'warn', 'خريطة الموقع (sitemap) ما انقرت', e.message, 'تأكد إن cesar-alcham.com/sitemap.xml بيفتح.'); }
if (pagesBad.length) add('pages', pagesBad.length > 3 ? 'bad' : 'warn', `${pagesBad.length} صفحة بالموقع ما عم تفتح`, pagesBad.slice(0, 10).map(p => p.url + ' (' + p.status + ')').join('، '), 'إذا الصفحة انحذفت عن قصد، بتختفي من الخريطة بالتحديث الجاي. غير هيك خبّرني.');

// 5) الصفحة الرئيسية فيها المحتوى
try {
  const h = await (await fetchT(SITE + '/')).text();
  if (!/قيصر الشام/.test(h)) add('home', 'bad', 'الصفحة الرئيسية فاضية أو غلط', 'ما لقيت اسم الشركة بالصفحة الرئيسية.', 'افتح cesar-alcham.com وشوف شو بيطلع.');
} catch (e) { add('home', 'bad', 'الصفحة الرئيسية ما عم تفتح', e.message, 'تأكد من Cloudflare Pages.'); }

// النتيجة + السجل
fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, 'health.json');
let prev = null; try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
const level = problems.some(p => p.level === 'bad') ? 'bad' : problems.length ? 'warn' : 'ok';
const at = new Date().toISOString();
const stats = { images: I.length, videos: V.length, files: media.size, filesOk: okN, imgBytes, vidBytes, pages: pages.length, pagesBad: pagesBad.length, docs: Object.keys(docs).length };
const history = [{ at, level, n: problems.length, files: media.size, broken: broken.length, bytes: imgBytes + vidBytes }, ...((prev && prev.history) || [])].slice(0, 120);
const res = { at, level, problems, stats, broken: broken.slice(0, 200), pagesBad: pagesBad.slice(0, 50), history };
fs.writeFileSync(file, JSON.stringify(res, null, 1));
console.log(`الحالة: ${level} — ${problems.length} مشكلة — ملفات ${okN}/${media.size} — صفحات ${pages.length - pagesBad.length}/${pages.length} — المخزن ${((imgBytes + vidBytes) / 1e9).toFixed(2)} GB`);
problems.forEach(p => console.log(`[${p.level}] ${p.title}: ${p.detail}`));
// للـ workflow: نص التنبيه
const gh = process.env.GITHUB_OUTPUT;
if (gh) {
  fs.appendFileSync(gh, `level=${level}\n`);
  const body = level === 'ok' ? '' : problems.map(p => `### ${p.level === 'bad' ? '🔴' : '🟠'} ${p.title}\n${p.detail}\n\n**الحل:** ${p.fix}`).join('\n\n') + `\n\n---\nآخر فحص: ${at}\nتفاصيل أكتر: https://cesar-alcham.com/admin-works.html#health`;
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP || '/tmp', 'alert.md'), body);
}
