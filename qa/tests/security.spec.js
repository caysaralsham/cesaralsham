// فحوصات أمان ثابتة على ملفات المستودع (لا تفتح متصفحاً ولا تتصل بالإنترنت)
const os = require('os');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SKIP = new Set(['.git', 'node_modules', 'qa', 'img', 'videos']);
const TEXT = /\.(html?|js|mjs|json|ya?ml|txt|md|css|vcf|webmanifest)$|^_headers$/i;

function files(dir = ROOT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, out);
    else if (TEXT.test(e.name)) out.push(p);
  }
  return out;
}
const ALL = files();
const rel = p => path.relative(ROOT, p);

test('لا توجد أسرار مكشوفة في الملفات', () => {
  const patterns = {
    'مفتاح خاص (private key)': /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    'حساب خدمة Firebase/Google': /"private_key"\s*:/,
    'رمز GitHub': /\bgh[pousr]_[A-Za-z0-9]{30,}/,
    'مفتاح OpenAI/Anthropic': /\bsk-(ant-)?[A-Za-z0-9_-]{20,}/,
    'مفتاح AWS': /\bAKIA[0-9A-Z]{16}\b/,
  };
  const hits = [];
  for (const f of ALL) {
    const t = fs.readFileSync(f, 'utf8');
    for (const [name, rx] of Object.entries(patterns)) if (rx.test(t)) hits.push(`${name} في ${rel(f)}`);
  }
  expect(hits).toEqual([]);
});

test('مفتاح Google الوحيد في الصفحات هو مفتاح Firebase العام', () => {
  // مفتاح Firebase للويب ليس سراً لكنه يجب أن يكون الوحيد؛ مفاتيح Gemini وPlaces تبقى في Cloudflare فقط
  const keys = new Set();
  for (const f of ALL) for (const m of fs.readFileSync(f, 'utf8').matchAll(/AIza[0-9A-Za-z_-]{35}/g)) keys.add(m[0]);
  expect(keys.size).toBeLessThanOrEqual(1);
});

test('دوال الذكاء الاصطناعي في الخادم تتحقق من هوية المالك قبل استخدام المفتاح', () => {
  const dir = path.join(ROOT, 'functions');
  if (!fs.existsSync(dir)) test.skip();
  const offenders = [];
  for (const f of files(dir)) {
    const t = fs.readFileSync(f, 'utf8');
    // المكتبات (بلا onRequest) لا يصلها أحد من الخارج؛ نفحص المسارات التي تستعمل المفتاح مباشرة أو عبرها
    if (/export\s+(async\s+)?function\s+onRequest/.test(t) && /env\.GEMINI_API_KEY|geminiMeta/.test(t) && !/verifyUser\s*\(/.test(t)) offenders.push(rel(f));
  }
  expect(offenders).toEqual([]);
});

test('أوامر المهام التلقائية مرفوضة بلا هوية، ومقبولة من مهمة مستودع الموقع فقط', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fn-'));
  fs.cpSync(path.join(ROOT, 'functions'), tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  const { onRequest } = await import(pathToFileURL(path.join(tmp, 'api/oauth/[[path]].js')).href);

  const pair = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const github = pair(), stranger = pair();
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = (claims = {}, key = github.privateKey) => {
    const data = b64({ alg: 'RS256', kid: 'k1' }) + '.' + b64({ iss: 'https://token.actions.githubusercontent.com', aud: 'https://cesar-alcham.com',
      repository: 'caysaralsham/cesaralsham', ref: 'refs/heads/main', exp: Date.now() / 1000 + 300, ...claims });
    return data + '.' + crypto.sign('RSA-SHA256', Buffer.from(data), key).toString('base64url');
  };
  const realFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ keys: [{ ...github.publicKey.export({ format: 'jwk' }), kid: 'k1' }] }));
  const env = { GEMINI_API_KEY: 'x', SOCIAL_KV: { get: async () => null, put: async () => {}, delete: async () => {} } };
  const call = async (name, auth) => (await onRequest({ env, params: { path: [name] },
    request: new Request('https://cesar-alcham.com/api/oauth/' + name, { method: 'POST', body: '{}', headers: auth ? { authorization: 'Bearer ' + auth } : {} }) })).status;
  try {
    for (const name of ['ytq-run', 'ytq-wide-next', 'ytq-wide-apply', 'gbp-run', 'pin-run', 'ytq-mirror-next', 'ytq-mirror-done', 'ytq-heal', 'ytq-retitle-next', 'ytq-retitle', 'enc-retry', 'enc-next', 'enc-done']) {
      expect(await call(name), name).toBe(401);
    }
    const fb = (await import(pathToFileURL(path.join(tmp, 'api/fb-lib.js')).href)).onRequest;
    expect((await fb({ env, request: new Request('https://cesar-alcham.com/api/fb-lib?cron=1', { method: 'POST' }) })).status).toBe(401);
    expect(await call('enc-next', token())).toBe(200);
    expect(await call('enc-next', token({ repository: 'someone/else' }))).toBe(401);
    expect(await call('enc-next', token({ ref: 'refs/heads/other' }))).toBe(401);
    expect(await call('enc-next', token({ aud: 'https://other.example' }))).toBe(401);
    expect(await call('enc-next', token({ exp: Date.now() / 1000 - 3600 }))).toBe(401);
    expect(await call('enc-next', token({}, stranger.privateKey))).toBe(401);
  } finally {
    global.fetch = realFetch;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('ترويسات الأمان موجودة في _headers', () => {
  const p = path.join(ROOT, '_headers');
  if (!fs.existsSync(p)) test.skip();
  const h = fs.readFileSync(p, 'utf8');
  expect(h).toMatch(/Strict-Transport-Security/);
  expect(h).toMatch(/X-Content-Type-Options:\s*nosniff/);
  expect(h).toMatch(/frame-ancestors/);
});

test.describe('الفهرسة في غوغل', () => {
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

  test('خريطة الموقع: كل الروابط نهائية (https، بدون www، بدون .html) وكلها موجودة', () => {
    const locs = [...read('sitemap.xml').matchAll(/<url>\s*<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    expect(locs.length).toBeGreaterThan(10);
    const bad = [];
    for (const u of locs) {
      if (!u.startsWith('https://cesar-alcham.com/')) bad.push(`ليس النطاق النهائي: ${u}`);
      if (/\.html($|\?)|\/index$/.test(u)) bad.push(`رابط يُعاد توجيهه: ${u}`);
      const p = u.replace('https://cesar-alcham.com/', '');
      const file = p === '' || p.endsWith('/') ? p + 'index.html' : p + '.html';
      if (!fs.existsSync(path.join(ROOT, file))) bad.push(`صفحة غير موجودة: ${u}`);
    }
    expect(bad).toEqual([]);
  });

  test('الرابط الأساسي (canonical) لكل صفحة عامة نهائي وبدون .html', () => {
    const pages = ['index.html', 'works.html', 'videos.html', 'fr/index.html', 'fr/works.html', 'fr/videos.html',
      ...fs.readdirSync(ROOT).filter(f => /^a3mal-.*\.html$/.test(f))];
    const bad = [];
    for (const f of pages) {
      const c = (read(f).match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
      if (!c || !c.startsWith('https://cesar-alcham.com/') || /\.html$/.test(c)) bad.push(`${f}: ${c}`);
    }
    expect(bad).toEqual([]);
  });

  test('robots.txt لا يحجب صفحات عليها noindex (حتى لا تظهر «مفهرسة رغم حظرها»)', () => {
    expect(read('robots.txt')).not.toMatch(/^Disallow:\s*\/\S/m);
  });

  test('الأدوات الخاصة مخفية بترويسة X-Robots-Tag', () => {
    const h = read('_headers');
    for (const p of ['/my/*', '/studio-q7m4/*', '/admin-works*', '/links/admin-settings*']) {
      expect(h).toMatch(new RegExp(p.replace(/[*/]/g, '\\$&') + '\\s*\\n\\s*X-Robots-Tag: noindex'));
    }
  });
});
