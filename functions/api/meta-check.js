// مؤقت: قراءة فقط لتشخيص مسودة فيسبوك، من مهمة GitHub (هوية OIDC). لا نشر ولا إنشاء ولا حذف.
import { verifyJob } from './job-auth.js';
import { ids } from './meta-publish.js';
export async function onRequestPost({ request, env }) {
  const json = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  if (!(await verifyJob(request))) return json({ ok: false, error: 'login' });
  const token = env.META_PAGE_TOKEN_PERM || env.META_PAGE_TOKEN, out = { v: 3 };
  try {
    const I = await ids(token, env), V = '2322855548629768', clean = s => String(s).split(I.token).join('***').split(token).join('***');
    const get = async p => { const r = await fetch(`https://graph.facebook.com/v22.0/${p}${p.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(I.token)}`); const d = await r.json(); return d.error ? { err: d.error.message } : d; };
    for (const f of ['published', 'post_id', 'permalink_url', 'unpublished_content_type', 'content_category', 'format{width,height}', 'status', 'created_time']) out['v_' + f] = (await get(`${V}?fields=${f}`));
    const brief = d => d.err ? d : (d.data || []).slice(0, 5).map(x => ({ id: x.id, t: x.created_time || x.updated_time, m: (x.message || x.description || '').slice(0, 30), p: x.is_published ?? x.published }));
    out.page = I.pageId; out.name = I.pageName;
    out.feed = brief(await get(`${I.pageId}/feed?is_published=false&fields=id,created_time,message,is_published&limit=5`));
    out.reels = brief(await get(`${I.pageId}/video_reels?fields=id,created_time,description,published&limit=5`));
    out.videos = brief(await get(`${I.pageId}/videos?type=uploaded&fields=id,created_time,description,published&limit=5`));
    const t = await get(`debug_token?input_token=${encodeURIComponent(token)}`); out.scopes = t.data ? t.data.scopes : t;
    return new Response(clean(JSON.stringify({ ok: true, ...out })));
  } catch (e) { return json({ ok: false, v: 3, error: 'failed' }); }
}
