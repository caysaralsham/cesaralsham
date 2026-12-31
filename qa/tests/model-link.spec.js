const { test, expect } = require('@playwright/test');
// رسالة السعر برابط الموديل القصير، وعرض الصورة على الهاتف، والاسم والرقم عند النشر. بلا أي اتصال حقيقي.
const stub = items => `(function(){
 window.__D={main:{settings:{}},model_numbers:{last:{1001:1039},extra:{}},items_0:{items:${JSON.stringify(items)}}};
 const ds=k=>({id:k,exists:!!__D[k],data:()=>__D[k]}),ref=k=>({id:k,get:async()=>ds(k),set:async(v,o)=>{const a=v.items&&v.items.__u;__D[k]=a?{items:[...((__D[k]||{}).items||[]),a]}:v},update:async v=>Object.assign(__D[k]=__D[k]||{},v),onSnapshot:()=>{}});
 const snap=()=>{const docs=Object.keys(__D).map(ds);return {forEach:f=>docs.forEach(f),docs}};
 const col={get:async()=>snap(),onSnapshot:f=>f(snap()),doc:ref,orderBy:()=>col,limit:()=>col,where:()=>col};
 const fs=()=>({collection:()=>col,runTransaction:async f=>f({get:r=>r.get(),set:(r,v)=>r.set(v)}),terminate:async()=>{},enablePersistence:async()=>{}});fs.FieldValue={arrayUnion:x=>({__u:x})};
 const auth=()=>({setPersistence:async()=>{},onAuthStateChanged:()=>{},currentUser:null});auth.Auth={Persistence:{LOCAL:1}};
 window.firebase={initializeApp:()=>({}),firestore:fs,auth,storage:()=>({ref:()=>({})}),app:()=>({options:{}})};})();`;
async function go(page, url, items) {
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), r => /firebase-app-compat/.test(r.request().url()) ? r.fulfill({ contentType: 'application/javascript', body: stub(items) }) : /firebasejs/.test(r.request().url()) ? r.fulfill({ contentType: 'application/javascript', body: '' }) : r.abort());
  await page.goto(url); return errs;
}
const CAT = 'جرون حمامات رخام | bassin en bloc de marbre';
const ITEMS = [{ id: 'j1', category: CAT, img: '/img/ads/2026-11-pret/pret-01.jpg', title: 'جرون حمامات رخام بني — موديل 1039 | bassin marron — modèle 1039', mn: 1039, createdAt: 1000 }, { id: 'j2', category: CAT, img: '/img/ads/2026-11-pret/pret-02.jpg', title: 'جرون حمامات رخام بيج — موديل 1038', mn: 1038, createdAt: 900 }];

for (const width of [360, 440, 500]) test('الهاتف ' + width + ': الصورة بعرض البطاقة كاملاً بلا فراغ', async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const errs = await go(page, '/works?category=' + encodeURIComponent(CAT), ITEMS);
  await expect(page.locator('#galleryGrid .card')).toHaveCount(2);
  const im = page.locator('#galleryGrid .card img').first(); await im.scrollIntoViewIfNeeded();
  await expect.poll(() => im.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  const m = await im.evaluate(i => { const c = i.closest('.card').getBoundingClientRect(), r = i.getBoundingClientRect(); return { gap: c.width - r.width, ratio: r.width / r.height, nat: i.naturalWidth / i.naturalHeight }; });
  expect(m.gap).toBeLessThan(4); expect(Math.abs(m.ratio - m.nat)).toBeLessThan(0.02);
  expect(errs).toEqual([]);
});

test('رسالة السعر: الاسم ورابط ‎/m/1039 بلا كتالوج ولا رابط صورة', async ({ page }) => {
  await go(page, '/works?category=' + encodeURIComponent(CAT), ITEMS);
  const t = new URL(await page.locator('#galleryGrid .price-btn').first().getAttribute('href')).searchParams.get('text');
  expect(t).toContain('*جرون حمامات رخام بني — موديل 1039*\nhttps://cesar-alcham.com/m/1039\n');
  expect(t).toContain('الولاية:'); expect(t).not.toMatch(/catalogue|\.jpg/);
  expect(await page.evaluate(() => waPriceMsg('bassin marron — modèle 1039', '', true))).toMatch(/^Bonjour[\s\S]*\/m\/1039\?l=fr[\s\S]*Wilaya/);
});

test('‎/works?m=1039 يفتح العمل مباشرة', async ({ page }) => {
  const errs = await go(page, '/works?m=1039', ITEMS);
  await expect(page.locator('#albumOverlay.on .alb-cap')).toHaveText('جرون حمامات رخام بني — موديل 1039');
  expect(errs).toEqual([]);
});

test('المنشورات: خانة الاسم الفارغة تأخذ اسماً من الصورة والرقم التالي، وتسمية الأعمال القديمة', async ({ page }) => {
  const old = { id: 'x1', category: CAT, img: 'https://firebasestorage.googleapis.com/x.jpg', title: '', createdAt: 2000, src: 'nashr' };
  await page.route('**/api/ai-title', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, colorAr: 'بني', colorFr: 'marron', stoneAr: 'رخام', stoneFr: 'marbre', descAr: 'بعروق ذهبية', descFr: 'aux veines dorées', altAr: 'جرن', altFr: 'bassin' }) }));
  await page.route('**/api/rebuild', r => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }));
  const errs = await go(page, '/my/nashr/', [...ITEMS, old]);
  const r = await page.evaluate(async cat => {
    document.getElementById('app').style.display = 'block'; db = firebase.firestore(); A = { currentUser: { getIdToken: async () => 't' } };
    SITE_ITEMS = __D.items_0.items.map(x => ({ ...x })); CATS = [cat]; $('cat').innerHTML = `<option value="${cat}">x</option>`; $('cat').value = cat;
    renderNameless(); const notice = $('noNameTx').textContent;
    await $('noNameGo').onclick();
    const res = await publishSite('new1', { media: [{ url: 'https://firebasestorage.googleapis.com/y.jpg' }, { url: 'https://firebasestorage.googleapis.com/z.jpg' }], wm: true });
    return { notice, msg: res.msg, left: namelessWorks().length, items: __D.items_0.items, last: __D.model_numbers.last[1001] };
  }, CAT);
  expect(r.notice).toBe('عمل واحد في الموقع بلا اسم.'); expect(r.left).toBe(0);
  const T = n => `جرون حمامات رخام بني بعروق ذهبية — موديل ${n} | bassin en bloc de marbre marron aux veines dorées — modèle ${n}`;
  expect(r.items.map(x => x.title)).toEqual([ITEMS[0].title, expect.stringContaining('بيج — موديل 1038'), T(1040), T(1041), T(1041)]);
  expect(r.msg).toContain('موديل 1041'); expect(r.last).toBe(1041); expect(errs).toEqual([]);
});

test('المنشورات: الاسم يُقترح قبل النشر، ولا يمسح ما كتبه صاحب الموقع', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/ai-title', r => { calls++; expect(JSON.parse(r.request().postData()).data.length).toBeGreaterThan(100); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, colorAr: 'بني', descAr: 'بعروق', colorFr: 'marron', descFr: 'veiné' }) }); });
  await go(page, '/my/nashr/', ITEMS);
  await page.evaluate(async cat => {
    document.getElementById('app').style.display = 'block'; document.getElementById('login').style.display = 'none'; A = { currentUser: { getIdToken: async () => 't' } };
    $('cat').innerHTML = `<option value="">-</option><option value="${cat}">x</option><option value="نوافير رخام">y</option>`;
    const f = await (await fetch('/img/ads/2026-11-pret/pret-01.jpg')).blob(); sel.add('site');
    files = [{ f: new File([f], 'a.jpg', { type: 'image/jpeg' }), hash: 'h1', url: '/img/ads/2026-11-pret/pret-01.jpg' }]; $('cat').value = cat; $('cat').onchange();
  }, CAT);
  await expect.poll(() => page.inputValue('#siteTitle')).toBe('جرون حمامات رخام بني بعروق | bassin en bloc de marbre marron veiné');
  await page.evaluate(() => { $('siteTitle').value = 'اسمي أنا'; $('cat').value = 'نوافير رخام'; $('cat').onchange(); });
  await page.waitForTimeout(1200);
  expect(await page.inputValue('#siteTitle')).toBe('اسمي أنا'); expect(calls).toBe(1);
});

test('صفحة الموديل القصيرة: بطاقة واتساب بالصورة والاسم، والجديد يُحوَّل إلى الأعمال', async () => {
  const fs = require('fs'), path = require('path'), os = require('os'), root = path.join(__dirname, '../..');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'm-')); fs.mkdirSync(dir + '/functions/m', { recursive: true }); fs.mkdirSync(dir + '/js'); fs.writeFileSync(dir + '/package.json', '{"type":"module"}');
  fs.copyFileSync(root + '/functions/m/[n].js', dir + '/functions/m/n.js'); fs.copyFileSync(root + '/js/wa-msg.js', dir + '/js/wa-msg.js');
  const { onRequestGet } = await import(require('url').pathToFileURL(dir + '/functions/m/n.js').href);
  const idx = { c: [{ ar: 'جرون', fr: 'Bassins', slug: 'a3mal-x' }], w: [{ c: 0, n: 1039, a: 'جرن "بني" — موديل 1039', f: 'bassin — modèle 1039', t: '/img/w/a.webp', p: ['/img/a.jpg', '/img/b.jpg'] }] };
  const env = { ASSETS: { fetch: async () => new Response(JSON.stringify(idx)) } }, get = (n, q = '') => onRequestGet({ params: { n }, request: new Request('https://cesar-alcham.com/m/' + n + q), env });
  const ar = await (await get('1039')).text(), fr = await (await get('1039', '?l=fr')).text();
  expect(ar).toContain('og:title" content="جرن &quot;بني&quot; — موديل 1039"'); expect(ar).toContain('og:image" content="https://cesar-alcham.com/img/a.jpg"');
  expect(fr).toContain('lang="fr"'); expect(fr).toContain('/fr/a3mal-x');
  const miss = await get('9999'); expect(miss.status).toBe(302); expect(miss.headers.get('location')).toBe('/works?m=9999');
});
