// فحص سريع (ثواني): هل تغيّر شي بصور/فيديوهات/نصوص الموقع على Firestore من آخر بناء لصفحات الأقسام؟
// بيقرا بس أسماء المستندات ووقت آخر تعديل (بدون محتواها)، وبيقارن ببصمة آخر بناء بـ data/seo-src.txt.
// النتيجة: changed=yes|no لـ GitHub Actions، وبيكتب البصمة الجديدة (بتنحفظ مع البناء).
import fs from 'node:fs';
import crypto from 'node:crypto';
const PROJECT = 'basel-7b29b', COL = 'cesar_website', FILE = 'data/seo-src.txt';
const USED = id => /^(items_|videos_)/.test(id) || ['main', 'site_hidden', 'site_faq', 'site_reviews', 'before_after'].includes(id);
const key = (fs.readFileSync('works.html', 'utf8').match(/apiKey:\s*"([^"]+)"/) || [])[1];
async function list(mask) {
  const rows = []; let token = '';
  do {
    const u = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COL}?pageSize=300${mask ? '&mask.fieldPaths=seoNoField' : ''}${key ? '&key=' + key : ''}${token ? '&pageToken=' + token : ''}`;
    const r = await fetch(u); if (!r.ok) throw new Error('Firestore ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    for (const d of j.documents || []) { const id = d.name.split('/').pop(); if (USED(id)) rows.push(id + ' ' + d.updateTime); }
    token = j.nextPageToken || '';
  } while (token);
  return rows;
}
const out = v => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${v}\n`); };
let rows;
try { rows = await list(true); }
catch (e) {
  try { rows = await list(false); }   // احتياط: بدون تصفية الحقول
  catch (e2) { console.log('::warning::ما قدرت اقرا Firestore للفحص السريع — البناء الكامل كل 3 ساعات بيضل شغّال. ' + e2.message); out('no'); process.exit(0); }
}
const sig = crypto.createHash('sha256').update(rows.sort().join('\n')).digest('hex');
const old = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8').trim() : '';
const changed = sig !== old;
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync(FILE, sig + '\n');
console.log(changed ? `تغيّر شي (${rows.length} مستند) → منبني الصفحات` : 'ما في تغيير');
out(changed ? 'yes' : 'no');
