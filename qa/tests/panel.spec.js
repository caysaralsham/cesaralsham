// لوحة الموقع الموحّدة (ديسمبر 2026) + الصفحة الرئيسية الخفيفة
const { test, expect } = require('@playwright/test');
const stub = () => { const P = new Proxy(function(){}, { get:(t,k)=> k==='then'?undefined:(k===Symbol.toPrimitive?()=>'' :P), apply:()=>P }); window.firebase = P; };
const offline = page => page.route(u => !/^http:\/\/(127\.0\.0\.1|localhost)/.test(u.href), r => r.abort());

test('اللوحة بتفتح على «نظرة عامة»، وكل أقسام القائمة بتشتغل، والاختصار بيفتح القسم', async ({ page }) => {
  await offline(page); await page.addInitScript(stub);
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.goto('/admin-works.html'); await page.waitForTimeout(600);
  const r = await page.evaluate(async () => {
    const active = () => [...document.querySelectorAll('.view.active')].map(v => v.id);
    const first = active();
    const views = [...document.querySelectorAll('.tab[data-view]')].map(t => t.dataset.view);
    const ok = views.every(v => { document.querySelector('.tab[data-view="'+v+'"]').click(); const a = active(); return a.length === 1 && a[0] === 'view-'+v; });
    document.querySelector('.tab[data-view="home"]').click();
    document.querySelector('[data-goto="images"]').click();
    return { first, views, ok, afterQuick: active(), title: document.getElementById('viewTitle').textContent, hash: location.hash };
  });
  expect(r.first).toEqual(['view-home']);
  expect(r.views).toEqual(['home','health','stats','review','models','images','videos','categories','ba','feat','reviews','faq','seo','costs','backup','log','settings','updates']);
  expect(r.ok).toBe(true);
  expect(r.afterQuick).toEqual(['view-images']);
  expect(r.title).toBe('الصور');
  expect(r.hash).toBe('#images');
});

test('admin-works.html#settings بيفتح النصوص والإعدادات جوّا اللوحة (بدون هيدر الصفحة القديمة)', async ({ page }) => {
  await offline(page); await page.addInitScript(stub);
  await page.goto('/admin-works.html#settings'); await page.waitForTimeout(1200);
  const src = await page.$eval('#settingsFrame', f => f.getAttribute('src'));
  expect(src).toContain('/links/admin-settings.html?embed=1');
  await expect(page.locator('#view-settings')).toHaveClass(/active/);
  const frame = page.frameLocator('#settingsFrame');
  await expect(frame.locator('header')).toBeHidden();
  await expect(frame.locator('#btnSaveHero')).toHaveCount(1);
});

test('الصفحة الرئيسية خفيفة: بلا لوحة إدارة مخفية، وبلا مكتبات تسجيل الدخول ورفع الملفات', async ({ page }) => {
  const asked = [];
  page.on('request', r => asked.push(r.url()));
  await offline(page);
  await page.goto('/'); await page.waitForTimeout(1500);
  for (const id of ['adminFab', 'loginOverlay', 'adminOverlay', 'editItemOverlay', 'setHeroTitleMain'])
    expect(await page.locator('#' + id).count(), id).toBe(0);
  expect(asked.some(u => /firebase-(auth|storage)-compat/.test(u))).toBe(false);
});
