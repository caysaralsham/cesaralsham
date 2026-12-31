const { test, expect } = require('@playwright/test');
// أداة النشر: نص تيك توك الجاهز، ومشاركة الفيديو إلى واتساب مع الموسيقى المختارة. الشبكة مقطوعة: لا نشر ولا رفع.
const open = async page => {
  const errs = []; page.on('pageerror', e => { if (!/firebase|Failed to fetch|NetworkError/i.test(e.message)) errs.push(e.message); });
  await page.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), r => r.abort());
  await page.goto('/my/nashr/');
  await page.evaluate(() => { document.getElementById('app').style.display = 'block'; document.getElementById('login').style.display = 'none'; });
  return errs;
};

test('نص تيك توك: يُجهَّز من النص الرئيسي بلا رابط wa.me، ويُنسخ', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errs = await open(page);
  await page.fill('#text', 'نافورة رخام أبيض للحديقة ⛲\n✔️ قياس حسب الطلب\nFontaine en marbre blanc sur mesure\nhttps://wa.me/213541737888\n📍 دالي إبراهيم\n#نافورة #fontaine');
  await page.click('#tkMake');
  const t = await page.inputValue('#tkText');
  expect(t.split('\n')[0]).toBe('نافورة رخام أبيض للحديقة ⛲');
  expect(t).toContain('Fontaine en marbre blanc sur mesure');
  expect(t).toContain('0541737888');
  expect(t).toContain('https://cesar-alcham.com');
  expect(t).toContain('#fontaine');
  expect(t).not.toMatch(/wa\.me|المعرض|[٠-٩]/);
  expect(await page.evaluate(() => custom.tk)).toBe(t);
  await page.click('#tkCopy');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(t);
  expect(errs).toEqual([]);
});

test('نص تيك توك: منشور الماكينات يأخذ رقم البليدة', async ({ page }) => {
  await open(page);
  await page.fill('#text', 'ماكينة موزاييك للبيع\n📞 0554974470\n📍 البليدة');
  await page.click('#tkMake');
  const t = await page.inputValue('#tkText');
  expect(t).toContain('0554974470'); expect(t).toContain('Blida'); expect(t).not.toContain('0541737888');
});

test('واتساب: الفيديو يُشارك مع الموسيقى المختارة، وبدونها يُشارك الأصلي', async ({ page }) => {
  const errs = await open(page);
  const r = await page.evaluate(async () => {
    document.querySelector('#tabs [data-t=video]').click();
    const f = new File([new Uint8Array(10)], 'clip.mp4', { type: 'video/mp4' });
    files = [{ f, hash: 'h1', url: '' }];
    const shared = [], mixed = [];
    window.mixMusic = async (file, key) => { mixed.push(key); return new File([new Uint8Array(20)], file.name.replace(/\.[^.]+$/, '') + '-music.mp4', { type: 'video/mp4' }); };
    navigator.canShare = () => true; navigator.share = async d => { shared.push(d.files[0].name); };
    await document.getElementById('waShare').onclick();
    music = MUS[0].k;
    await document.getElementById('waShare').onclick();
    await document.getElementById('waShare').onclick(); // نفس الملف: لا يُعاد الدمج
    return { shared, mixed, key: MUS[0].k };
  });
  expect(r.shared).toEqual(['clip.mp4', 'clip-music.mp4', 'clip-music.mp4']);
  expect(r.mixed).toEqual([r.key]);
  expect(errs).toEqual([]);
});

test('النشر: المنصات واحدة بعد الأخرى، وسبب مفهوم بدل HTTP 503', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    document.querySelector('#tabs [data-t=video]').click();
    const src = publish.toString();
    return { msg: httpMsg(503), other: httpMsg(500), noRaw: !src.includes("'HTTP '+r.status") };
  });
  expect(r.msg).toMatch(/[\u0600-\u06FF]/); expect(r.msg).toContain('503'); expect(r.other).toContain('500'); expect(r.noRaw).toBe(true);
  // تنفيذ النشر الحقيقي مع خادم وهمي: لا يُرسل طلب قبل انتهاء الذي قبله
  let now = 0, max = 0; const seen = [];
  await page.route('**/api/oauth/publish/*', async rt => {
    now++; max = Math.max(max, now); const pf = rt.request().url().split('/').pop(); seen.push(pf);
    await new Promise(s => setTimeout(s, 150)); now--;
    if (pf === 'pinterest') return rt.fulfill({ status: 503, body: 'error code: 1102' });
    return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'x' }) });
  });
  await page.evaluate(async () => {
    const f = new File([new Uint8Array(10)], 'clip.mp4', { type: 'video/mp4' }); files = [{ f, hash: 'h1', url: '' }];
    window.problems = () => []; window.prepare = async () => ({ media: [{ url: 'https://x/v.mp4', type: 'video', ext: 'mp4' }], cover: '' });
    window.loadLog = async () => {}; window.confirm = () => true;
    const ref = { set: async () => {}, update: async () => {} };
    window.__stub = { db: { collection: () => ({ doc: () => ref }) }, A: { currentUser: { getIdToken: async () => 't' } } };
    try { db = window.__stub.db; } catch (e) {} try { A = window.__stub.A; } catch (e) {}
    await publish(['pin', 'tk', 'yt', 'gbp']);
  });
  expect(seen.slice().sort()).toEqual(['gbp', 'pinterest', 'tiktok', 'youtube']); expect(max).toBe(1);
  await expect(page.locator('#status')).toContainText('الخادم تجاوز طاقته');
  await expect(page.locator('#status')).not.toContainText('HTTP 503');
});

test('أغنية إنستغرام: ترند أو بحث، والاختيار يُرسل مع الريلز، وفيسبوك يُترك للتطبيق', async ({ page }) => {
  const errs = await open(page);
  const r = await page.evaluate(async () => {
    const calls = []; const J = o => new Response(JSON.stringify(o));
    window.fetch = async (u, o) => { u = String(u); if (!u.includes('/api/meta-publish')) return J({});
      if (u.includes('audio=1')) { calls.push(u); return J({ ok: true, items: [{ id: '123456789', title: u.includes('q=') ? 'بحث' : 'ترند', artist: 'x', ms: 9000, play: '', page: '' }] }); }
      const b = JSON.parse(o.body); calls.push(b); return J({ ok: true, out: { [b.platforms[0]]: { ok: true, id: '1' } } }); };
    A = { currentUser: { getIdToken: async () => 't' } }; const q = { orderBy: () => q, limit: () => q, get: async () => ({ docs: [] }), doc: () => ({ set: async () => {}, update: async () => {} }) }; db = { collection: () => q };
    upload = async () => 'https://f/v.mp4'; confirm = () => true;
    kind = 'video'; files = [{ f: new File(['x'], 'a.mp4', { type: 'video/mp4' }), hash: 'z', d: 9, w: 1080, h: 1920 }]; $('text').value = 'نص'; $('vqr').checked = false; $('draftMode').checked = true;
    sel.clear(); sel.add('fb'); sel.add('ig'); render(); await new Promise(r => setTimeout(r, 100));
    $('igsS').click(); $('igsQ').value = 'بيانو'; $('igsF').requestSubmit(); await new Promise(r => setTimeout(r, 100));
    document.querySelector('#igsL input').click(); await publish(['fb', 'ig']); return calls;
  });
  expect(r[0]).not.toContain('q='); expect(r[1]).toContain('q=');
  const fb = r.find(x => x.platforms && x.platforms.includes('fb')), ig = r.find(x => x.platforms && x.platforms[0] === 'ig');
  expect(fb).toBeUndefined(); await expect(page.locator('#mdFb')).toBeAttached(); expect(await page.evaluate(() => [$('mdAfter').hidden, $('mdFb').hidden, $('mdIg').hidden])).toEqual([false, false, true]); expect(ig.igAudio.id).toBe('123456789');
  expect(errs).toEqual([]);
});
