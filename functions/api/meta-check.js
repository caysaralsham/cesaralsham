// مؤقت: فحص لمرة واحدة من مهمة GitHub (هوية OIDC). يقرأ قائمة الأغاني، ويُنشئ مسودة فيسبوك واحدة فقط (لا نشر).
import { verifyJob } from './job-auth.js';
import { ids, igAudio, publishFB } from './meta-publish.js';
const VID = 'https://cesar-alcham.com/yv/c0982ec8b975066764-IMG_8689.mp4';
export async function onRequestPost({ request, env }) {
  const json = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  if (!(await verifyJob(request))) return json({ ok: false, error: 'login' });
  const token = env.META_PAGE_TOKEN_PERM || env.META_PAGE_TOKEN, out = {}, act = new URL(request.url).searchParams.get('do');
  try {
    const I = await ids(token, env); out.kind = I.kind; out.ig = !!I.igId; out.v = 2;
    if (act === 'audio') for (const [k, q] of [['trend', ''], ['search', 'fairuz'], ['arab', 'اغنية'], ['piano', 'piano']]) { try { const a = await igAudio(token, I, q, 'original_sound'); out[k] = { n: a.length, play: a.filter(x => x.play).length, first: a.slice(0, 10).map(x => x.title + ' / ' + x.artist + ' / ' + Math.round(x.ms / 1000)) }; } catch (e) { out[k] = String(e.message || e); } }
    if (act === 'draft') { const d = await publishFB(I.pageId, I.token, [{ type: 'video', url: VID }], 'تجربة مسودة من أدواتي — احذفها بعد التأكد', true); out.draft = d.id; }
    if (act === 'state') { const id = new URL(request.url).searchParams.get('id'); if (!/^\d+$/.test(id)) throw new Error('id'); const r = await fetch(`https://graph.facebook.com/v22.0/${id}?fields=published,status,length&access_token=${encodeURIComponent(I.token)}`); const v = await r.json(); out.state = v.error ? v.error.message : { published: v.published, status: v.status && v.status.video_status, length: v.length }; }
    return json({ ok: true, ...out });
  } catch (e) { return json({ ok: false, error: String(e.message || e), ...out }); }
}
