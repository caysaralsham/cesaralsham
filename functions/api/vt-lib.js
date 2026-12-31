// مكتبة عنوان ووصف ووسوم الفيديو من لقطة (Gemini): تستعملها ai-vtitle (حسابك) وقائمة النشر (تحسين العناوين على الخادم)
import { noWord, BAN_NOTE } from './word-lib.js';
const MODELS = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-2.5-flash'];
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
لا تخترع شيئاً غير ظاهر بالصورة. عربي فصيح بسيط.
${BAN_NOTE}`;


export async function geminiMeta(env, img, cats = []) {
  const key = env.GEMINI_API_KEY; if (!key) return { ok: false, error: 'no-key', status: 503 };
  const catHint = cats.length ? '\n- cat: اختر قسم الموقع الأنسب لهذه القطعة، وانسخه حرفياً من هذه القائمة فقط، وإن لم يناسب أي قسم فاتركه فارغاً:\n' + cats.map(c => '  * ' + c).join('\n') : '';
  const req = { contents: [{ parts: [{ text: PROMPT + catHint }, { inline_data: { mime_type: 'image/jpeg', data: img } }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.5 } };
  let last = '';
  for (const m of (env.GEMINI_MODEL ? [env.GEMINI_MODEL] : MODELS)) {
    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(req) });
    const d = await g.json().catch(() => ({}));
    if (g.status === 404) { last = 'model ' + m; continue; }
    if (g.status === 429) return { ok: false, error: 'rate', detail: d.error && d.error.message, status: 429 };
    if (!g.ok) return { ok: false, error: 'gemini-' + g.status, detail: d.error && d.error.message, status: 502 };
    try {
      const o = JSON.parse(d.candidates[0].content.parts.map(p => p.text || '').join(''));
      const cl = (s, n) => noWord(String(s || '')).replace(/[|«»"<>#]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
      const tags = (Array.isArray(o.tags) ? o.tags : []).map(t => cl(t, 40)).filter(Boolean).slice(0, 14);
      return { ok: true, model: m, kind: cl(o.kind, 40), titleAr: cl(o.titleAr, 70), titleFr: cl(o.titleFr, 70), descAr: cl(o.descAr, 400), descFr: cl(o.descFr, 400), tags, cat: cats.includes(String(o.cat || '').trim()) ? String(o.cat).trim() : '' };
    } catch (e) { return { ok: false, error: 'parse', status: 502 }; }
  }
  return { ok: false, error: 'no-model', detail: last, status: 502 };
}
