// كلمات طلب صاحب الحساب ألا تظهر في أي منشور أو عنوان أو وسم: مغرب / مغربي / Maroc / marocain / Moroccan (بكل صيغها).
// تُطبَّق قبل الإرسال إلى أي منصة، وعلى قوائم النشر المنتظرة، وعلى كل نص يقترحه الذكاء الاصطناعي.
const T = '[\\u064B-\\u0652\\u0640]*';
const L = '[\\p{L}\\p{M}\\p{N}_]';
// «مغربل / غربلة» (رمل مغربل) كلمة مختلفة فلا تُمس
const ROOT = `(?:م${T}غ${T}ا?${T}ر${T}ب(?!${T}ل)|maroc|moroc|marroqu|marruec|marokk|maghribi|meghribi)`;
const TEST = new RegExp(ROOT, 'iu');
const TAG = new RegExp(`[ \\t]*#${L}*${ROOT}${L}*`, 'giu');
const LEAD = '(?:(?:في|من|إلى|الى|au|du|le|en|from|in|the)[ \\t]+)?';
const SLASH_A = new RegExp(`${L}*${ROOT}${L}*[ \\t]*/[ \\t]*`, 'giu'); // «مغربي/تركي» ← «تركي»
const SLASH_B = new RegExp(`[ \\t]*/[ \\t]*${L}*${ROOT}${L}*`, 'giu');
const WORD = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}_])${LEAD}${L}*${ROOT}${L}*`, 'giu');
export const BAN_NOTE = 'ممنوع تماماً كتابة كلمة مغرب أو مغربي أو مغربية أو Maroc أو marocain أو Moroccan بأي صيغة، لا في النص ولا في العناوين ولا في الوسوم؛ استعمل «تقليدي» أو «جزائري».';
export function noWord(s) {
  if (typeof s !== 'string' || !TEST.test(s)) return s;
  return s.replace(TAG, '').replace(SLASH_A, '').replace(SLASH_B, '').replace(WORD, '$1')
    .replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([،,.!؟:])/g, '$1').replace(/[ \t]+$/gm, '').replace(/^[ \t]+/gm, '').trim();
}
// ينظّف النصوص فقط داخل طلب نشر أو عنصر في القائمة (لا يلمس الروابط ولا المعرّفات)
const KEYS = ['title', 'text', 'boardName', 'captionIg', 'captionFb'];
export function noWordIn(o) {
  if (!o || typeof o !== 'object') return o;
  for (const k of KEYS) if (typeof o[k] === 'string') o[k] = noWord(o[k]);
  if (Array.isArray(o.tags)) o.tags = o.tags.map(t => noWord(String(t || ''))).filter(Boolean);
  return o;
}
