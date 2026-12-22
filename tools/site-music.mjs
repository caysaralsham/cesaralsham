// يضيف موسيقى لفيديوهات الموقع المرفوعة مباشرة بلا موسيقى، دون أي لمس لملفاتها الأصلية.
// يقرأ قائمة الفيديوهات من cesar_website/videos_0 (قراءة عامة)، يعالج حتى MAX فيديو كل تشغيل،
// ويرفع الناتج إلى إصدار ytq-out باسم sm-<id>.mp4 ويسجّل النتيجة في data/site-music.json.
// تبديل رابط الفيديو في قاعدة بيانات الموقع يتم لاحقًا من حساب المالك، والرابط القديم يُحفظ للتراجع.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const KEY = 'AIzaSyDi1Pn7guMnyc0CetV8Z9IUC-k0gtav2_8', REPO = process.env.GITHUB_REPOSITORY || 'caysaralsham/cesaralsham';
const MAX = +(process.env.MAX || 10), MUS = ['calme', 'luxe', 'energique', 'oriental'], F = 'data/site-music.json';
const state = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : { items: {} };
const un = v => v == null ? v : 'stringValue' in v ? v.stringValue : 'integerValue' in v ? +v.integerValue : 'booleanValue' in v ? v.booleanValue : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, un(x)])) : 'arrayValue' in v ? (v.arrayValue.values || []).map(un) : null;
const r = await fetch(`https://firestore.googleapis.com/v1/projects/basel-7b29b/databases/(default)/documents/cesar_website/videos_0?key=${KEY}`);
if (!r.ok) { console.error('تعذر قراءة القائمة', r.status); process.exit(1); }
const items = un({ mapValue: { fields: (await r.json()).fields } }).items || [];
const dec = u => { try { return decodeURIComponent(u) } catch { return u } };
const todo = items.filter(x => /firebasestorage/.test(x.url || '') && !/-m\.mp4|-music\.mp4/.test(dec(x.url)) && !state.items[x.id]);
console.log(`فيديوهات الموقع ${items.length} — بانتظار الموسيقى ${todo.length}`);
const run = (c, a) => spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26 });
let n = 0;
for (const x of todo.slice(0, MAX)) {
  const safe = String(x.id).replace(/[^A-Za-z0-9_-]/g, '_'), W = '/tmp/sm', out = `${W}/sm-${safe}.mp4`;
  fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W, { recursive: true });
  const idx = Object.keys(state.items).length, mus = MUS[idx % 4];
  try {
    const d = await fetch(x.url); if (!d.ok) throw new Error('تنزيل ' + d.status);
    fs.writeFileSync(`${W}/in`, Buffer.from(await d.arrayBuffer()));
    const dur = parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${W}/in`]).stdout);
    if (!(dur > 0)) throw new Error('مدة غير مقروءة');
    const hasA = !!run('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', `${W}/in`]).stdout.trim();
    const fo = Math.min(2, dur / 3), st = Math.max(0, dur - fo);
    const M = `[1:a]aformat=channel_layouts=stereo,atrim=0:${dur},asetpts=N/SR/TB,volume=0.55,afade=t=in:d=0.8,afade=t=out:st=${st.toFixed(2)}:d=${fo.toFixed(2)}`;
    const fa = hasA ? `${M}[m];[0:a]aformat=channel_layouts=stereo,volume=0.9[o];[o][m]amix=inputs=2:duration=first:normalize=0[a]` : `${M}[a]`;
    const p = run('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', `${W}/in`, '-stream_loop', '-1', '-i', `img/music/${mus}.mp3`, '-filter_complex', fa, '-map', '0:v:0', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', String(dur), '-movflags', '+faststart', out]);
    if (p.status !== 0 || !fs.existsSync(out) || !fs.statSync(out).size) throw new Error('ffmpeg: ' + (p.stderr || '').slice(0, 160));
    const u = run('gh', ['release', 'upload', 'ytq-out', out, '-R', REPO, '--clobber']); if (u.status !== 0) throw new Error('رفع: ' + (u.stderr || '').slice(0, 120));
    state.items[x.id] = { file: `sm-${safe}.mp4`, mus, hadAudio: hasA, dur: Math.round(dur) }; n++;
    console.log('تم', x.id, mus, hasA ? 'مع صوت أصلي' : 'بلا صوت أصلي');
  } catch (e) { console.log('فشل', x.id, e.message); state.tries = state.tries || {}; state.tries[x.id] = (state.tries[x.id] || 0) + 1; if (state.tries[x.id] >= 3) state.items[x.id] = { err: e.message.slice(0, 120) }; }
}
fs.writeFileSync(F, JSON.stringify(state, null, 1));
console.log(`تمت معالجة ${n} — المتبقي ${Math.max(0, todo.length - n)}`);
