// رابط قصير لصورة عمل: cesar-alcham.com/s/اسم-الملف ← صورة المعرض في تخزين فايربيز (مجلد gallery فقط)
const BASE='https://firebasestorage.googleapis.com/v0/b/basel-7b29b.firebasestorage.app/o/';
export async function onRequest({params}){
  const name=[].concat(params.name||[]).join('/');
  if(!/^[\w.\-\/]+\.(jpe?g|png|webp)$/i.test(name)||name.includes('..'))return new Response('not found',{status:404});
  const r=await fetch(BASE+encodeURIComponent('gallery/'+name)+'?alt=media');
  if(!r.ok)return new Response('not found',{status:404});
  return new Response(r.body,{headers:{'content-type':r.headers.get('content-type')||'image/jpeg','cache-control':'public, max-age=86400','x-robots-tag':'noindex'}});
}
