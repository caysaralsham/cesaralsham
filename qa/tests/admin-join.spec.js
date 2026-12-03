const { test, expect } = require('@playwright/test');
// ضمّ صور لنفس الموديل: صورة إلها نسختين بمقطعين لازم تنحفظ بالنسختين (قبل كانت وحدة بس، فالضمّ ما يبيّن بالموقع)
test('لوحة الأعمال: ضمّ صور لنفس الموديل بينحفظ بكل نسخ الصورة، وبيطلب تحديث صفحات الأقسام', async ({ page }) => {
  const errs=[]; page.on('pageerror',e=>{ if(!/firebase|fetch|net::/i.test(e.message)) errs.push(e.message); });
  await page.addInitScript(()=>{ const P = new Proxy(function(){}, { get:(t,k)=> k==='then'?undefined:(k===Symbol.toPrimitive?()=>'' :P), apply:()=>P });
    const deleg = name => new Proxy({}, { get:(t,k)=> window[name] ? (typeof window[name][k]==='function' ? window[name][k].bind(window[name]) : window[name][k]) : P });
    window.firebase = new Proxy(function(){}, { get:(t,k)=> k==='firestore' ? Object.assign(()=>deleg('__db'), {FieldValue:P}) : k==='then'?undefined:P, apply:()=>P }); });
  await page.route(u => !/^http:\/\/(127\.0\.0\.1|localhost)/.test(u.href), r => r.abort());
  await page.goto('/admin-works.html'); await page.waitForTimeout(800);
  const r = await page.evaluate(async () => {
    const A={id:'a',title:'نافورة',category:'نوافير',price:'1000',img:'/og-image.jpg'}, B={id:'b',title:'',category:'مغاسل',img:'/og-image.jpg'}, C={id:'c',title:'',category:'نوافير',img:'/og-image.jpg'};
    const store = { items_0:{items:[A,B]}, items_1:{items:[B,C]} };   // b موجودة بالمقطعين
    const ref = id => ({ id, set: async v=>{ store[id]=JSON.parse(JSON.stringify(v)); }, delete: async ()=>{ delete store[id]; } });
    window.__db = { collection: ()=>({ doc: ref }) };
    chunkCache = JSON.parse(JSON.stringify({items_0:store.items_0.items, items_1:store.items_1.items}));
    chunksOf = {a:['items_0'], b:['items_0','items_1'], c:['items_1']}; chunkOf = {a:'items_0', b:'items_1', c:'items_1'};
    fbReady = true; window.confirm = ()=>true;
    let rebuilds = 0; requestSiteRebuild = ()=>{ rebuilds++; };
    items = [A,B,C].map(x=>({...x})); renderItemsTable();
    selected.clear(); selected.add('a'); selected.add('b'); selected.add('c');
    await joinSelected();
    const all = Object.values(store).flatMap(d=>d.items);
    return { copiesB: all.filter(x=>x.id==='b').map(x=>[x.grp,x.category,x.price]), c: all.find(x=>x.id==='c').grp, rebuilds };
  });
  expect(errs).toEqual([]);
  expect(r.copiesB).toEqual([['a','نوافير','1000'],['a','نوافير','1000']]);   // النسختين انضمّوا وانتقلوا للقسم
  expect(r.c).toBe('a');
  expect(r.rebuilds).toBe(1);
});
