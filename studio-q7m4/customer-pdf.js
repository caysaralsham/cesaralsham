/* ملف PDF للزبون: صفحة للمنظور وصفحة لأمام وجانب وأعلى. الصفحات تُرسم على لوحة ثم تُحفظ صوراً داخل PDF */
const W = 1240, H = 1754, BG = '#F5EEE0', DARK = '#3B2414', GOLD = '#E3B94F';
function crop(cv) {
  const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data, w = cv.width, h = cv.height;
  const r = d[0], g = d[1], b = d[2]; let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; if (Math.abs(d[k] - r) + Math.abs(d[k + 1] - g) + Math.abs(d[k + 2] - b) > 14) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; } }
  if (x1 <= x0 || y1 <= y0) return cv;
  const p = 12; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(w - 1, x1 + p); y1 = Math.min(h - 1, y1 + p);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
}
function fit(x, img, bx, by, bw, bh) { const s = Math.min(bw / img.width, bh / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, bx + (bw - w) / 2, by + (bh - h) / 2, w, h); }
function page(co) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = BG; x.fillRect(0, 0, W, H); x.fillStyle = DARK; x.fillRect(0, 0, W, 150);
  x.direction = 'rtl'; x.textBaseline = 'middle'; x.fillStyle = '#F5ECDD'; x.font = '800 54px Cairo,Tahoma,Arial,sans-serif'; x.textAlign = 'right'; x.fillText(co.name || '', W - 60, 75);
  x.fillStyle = GOLD; x.font = '800 46px Cairo,Tahoma,Arial,sans-serif'; x.textAlign = 'left'; x.direction = 'ltr'; x.fillText(co.phone || '', 60, 75);
  x.direction = 'rtl'; x.fillStyle = '#6B5A44'; x.font = '600 32px Cairo,Tahoma,Arial,sans-serif'; x.textAlign = 'center'; x.fillText(co.addr || '', W / 2, H - 50);
  return [c, x];
}
const t = (x, s, px, py, size, col, al, wt) => { x.direction = 'rtl'; x.fillStyle = col || DARK; x.font = (wt || 800) + ' ' + size + 'px Cairo,Tahoma,Arial,sans-serif'; x.textAlign = al || 'center'; x.fillText(s, px, py); };
const n = v => (+v).toFixed(0);
function wrap(x, s, mw) { const out = []; let line = ''; for (const w of String(s).split(' ')) { const t2 = line ? line + ' ' + w : w; if (line && x.measureText(t2).width > mw) { out.push(line); line = w; } else line = t2; } if (line) out.push(line); return out; }
const loadImg = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
async function headerPage(co, title) {
  const [logo, qr] = await Promise.all([loadImg(new URL('../img/katalog/logo-cream.jpg', import.meta.url).href), loadImg(new URL('../katalog/qr.svg', import.meta.url).href)]);
  const p1 = document.createElement('canvas'); p1.width = W; p1.height = H; const x1 = p1.getContext('2d');
  x1.fillStyle = BG; x1.fillRect(0, 0, W, H);
  x1.fillStyle = '#8A5A1E'; x1.fillRect(0, 0, W, 10); x1.fillRect(60, 322, W - 120, 3);
  if (logo) x1.drawImage(logo, W - 60 - 250, 40, 250, 250);
  if (qr) { x1.fillStyle = '#FFFDF8'; x1.fillRect(60, 40, 230, 230); x1.drawImage(qr, 70, 50, 210, 210); t(x1, 'امسح الرمز', 175, 296, 26, '#8A5A1E'); }
  t(x1, co.name || '', 610, 100, 50); t(x1, '36 الطريق الوطني، دالي إبراهيم', 610, 170, 30, '#6B5A44', 'center', 600); t(x1, 'الجزائر العاصمة', 610, 212, 30, '#6B5A44', 'center', 600); t(x1, '\u202D0541 73 78 88\u202C', 610, 262, 46, '#8A5A1E');
  t(x1, title, W / 2, 375, 52);
  return [p1, x1];
}
export async function buildPages(shots, sz, co, stats) {
  const d1 = v => (+v).toFixed(1), [p1, x1] = await headerPage(co, 'مجسّم ثلاثي الأبعاد');
  const rows = (stats || []).filter(r => r && r[1] && r[0] !== 'الارتفاع الكلي');
  rows.push(['المساقط', 'أمام: العرض ' + n(sz.x) + ' × الارتفاع ' + n(sz.y) + '، جانب: الطول ' + n(sz.z) + ' × الارتفاع ' + n(sz.y) + '، أعلى: العرض ' + n(sz.x) + ' × الطول ' + n(sz.z) + ' سم']);
  const short = r => String(r[1]).length <= 26;
  let top, fs = 36, lines, imgH = 470; const bot = H - 60;
  const mk = f2 => { x1.direction = 'rtl'; x1.font = '600 ' + f2 + 'px Cairo,Tahoma,Arial,sans-serif'; return rows.map(r => wrap(x1, r[1], W - 180)); };
  const fits = () => { top = 415 + imgH + 100; const h = lines.reduce((a, l, i) => a + (short(rows[i]) ? fs * 1.5 + 8 : (fs * 1.35) + l.length * fs * 1.4 + 14), 0); return top + h <= bot; };
  outer: for (; imgH >= 250; imgH -= 20) for (fs = 36; fs >= 28; fs -= 2) { lines = mk(fs); if (fits()) break outer; }
  if (imgH < 250) { imgH = 250; for (fs = 28; fs >= 22; fs -= 2) { lines = mk(fs); if (fits()) break; } }
  x1.fillStyle = '#F2E9D8'; x1.fillRect(60, 415, W - 120, imgH);
  fit(x1, crop(shots.iso), 90, 430, W - 180, imgH - 30);
  t(x1, 'الأبعاد الكلية (سم):  العرض ' + d1(sz.x) + '  ×  الطول ' + d1(sz.z) + '  ×  الارتفاع ' + d1(sz.y), W / 2, 415 + imgH + 75, 36);
  top = 415 + imgH + 100;
  let y = top + fs; lines = mk(fs);
  rows.forEach((r, i) => { if (short(r)) { t(x1, r[0] + ':', W - 70, y, fs + 2, '#8A5A1E', 'right'); x1.font = '800 ' + (fs + 2) + 'px Cairo,Tahoma,Arial,sans-serif'; const lw = x1.measureText(r[0] + ':').width; t(x1, String(r[1]), W - 70 - lw - 16, y, fs, DARK, 'right', 600); y += fs * 1.5 + 8; return; } t(x1, r[0], W - 70, y, fs + 2, '#8A5A1E', 'right'); y += fs * 1.35; x1.font = '600 ' + fs + 'px Cairo,Tahoma,Arial,sans-serif'; lines[i].forEach(l => { t(x1, l, W - 90, y, fs, DARK, 'right', 600); y += fs * 1.4; }); y += 14; });
  // الصفحة الثانية: صور فقط، بلا أي كلمة
  const p2 = document.createElement('canvas'); p2.width = W; p2.height = H; const x2 = p2.getContext('2d');
  x2.fillStyle = BG; x2.fillRect(0, 0, W, H);
  [shots.front, shots.side, shots.top].forEach((s, i) => { const y = 60 + i * 562; x2.fillStyle = '#F2E9D8'; x2.fillRect(60, y, W - 120, 542); fit(x2, crop(s), 90, y + 30, W - 180, 482); });
  return [p1, p2];
}
function b64bytes(u) { const s = atob(u.split(',')[1]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
export function toPDF(pages) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const add = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const obj = (id, fn) => { offs[id] = len; add(id + ' 0 obj\n'); fn(); add('\nendobj\n'); };
  const jp = pages.map(c => b64bytes(c.toDataURL('image/jpeg', 0.9))), N = pages.length;
  add('%PDF-1.4\n');
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add('<< /Type /Pages /Count ' + N + ' /Kids [' + pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>'));
  pages.forEach((c, i) => {
    const pg = 3 + i * 3, im = pg + 1, ct = pg + 2;
    obj(pg, () => add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>'));
    obj(im, () => { add('<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jp[i].length + ' >>\nstream\n'); add(jp[i]); add('\nendstream'); });
    const cs = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
    obj(ct, () => add('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream'));
  });
  const xr = len, tot = 3 + N * 3; add('xref\n0 ' + tot + '\n0000000000 65535 f \n');
  for (let i = 1; i < tot; i++) add(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  add('trailer\n<< /Size ' + tot + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF');
  const out = new Uint8Array(len); let p = 0; for (const b of parts) { out.set(b, p); p += b.length; } return out;
}

// نسخة عامة لكل أنواع المرسم: الصفحة الأولى فيها كل القياسات، والثانية صور فقط
export async function buildGeneric({ title, main, insets, stats, tables }, co) {
  const [p1, x1] = await headerPage(co, title);
  const rows = (stats || []).filter(r => r && r[1] !== '' && r[1] != null);
  let tbs = (tables || []).filter(tb => tb && tb.rows && tb.rows.length);
  const top0 = 415, bot = H - 50, setF = (s, w) => { x1.direction = 'rtl'; x1.font = (w || 600) + ' ' + s + 'px Cairo,Tahoma,Arial,sans-serif'; };
  const statLines = fs => { setF(fs); return rows.map(r => wrap(x1, r[1], W - 180)); };
  const need = (fs, sl) => { let h = 0; sl.forEach(l => { h += fs * 1.35 + l.length * fs * 1.4 + 12; }); tbs.forEach(tb => { h += fs * 1.8 + fs * 1.6 * (tb.rows.length + 1) + 16; }); return h; };
  let dh = 560, fs = 30, sl = statLines(fs);
  const fit0 = () => top0 + dh + 30 + need(fs, sl) <= bot;
  while (!fit0() && (dh > 240 || fs > 24)) { if (dh > 240) dh -= 20; else fs -= 1; sl = statLines(fs); }
  if (!fit0() && tbs.length) { tbs = []; dh = 560; fs = 30; sl = statLines(fs); while (!fit0() && (dh > 240 || fs > 22)) { if (dh > 240) dh -= 20; else fs -= 1; sl = statLines(fs); } }
  x1.fillStyle = '#F2E9D8'; x1.fillRect(60, top0, W - 120, dh); if (main) fit(x1, crop(main), 80, top0 + 12, W - 160, dh - 24);
  let y = top0 + dh + 30 + fs;
  rows.forEach((r, i) => { t(x1, r[0], W - 70, y, fs + 2, '#8A5A1E', 'right'); y += fs * 1.35; sl[i].forEach(l => { t(x1, l, W - 90, y, fs, DARK, 'right', 600); y += fs * 1.4; }); y += 12; });
  tbs.forEach(tb => {
    t(x1, String(tb.title).replace(/\s*\([^)]*\)\s*$/, ''), W - 70, y, fs + 2, '#8A5A1E', 'right'); y += fs * 1.8;
    const n = tb.head.length, cw = (W - 140) / n, rh = fs * 1.6, cell = (v, i, yy, wt, col) => { let s = fs - 2; setF(s, wt); while (x1.measureText(String(v)).width > cw - 14 && s > 11) { s--; setF(s, wt); } x1.fillStyle = col; x1.textAlign = 'right'; x1.fillText(String(v), W - 70 - i * cw - 8, yy); };
    x1.fillStyle = '#E9DEC8'; x1.fillRect(70, y - rh * .7, W - 140, rh); tb.head.forEach((h, i) => cell(h, i, y, 800, '#6B5A44')); y += rh;
    tb.rows.forEach(r => { x1.strokeStyle = '#D9CDB4'; x1.lineWidth = 1; x1.beginPath(); x1.moveTo(70, y + rh * .3); x1.lineTo(W - 70, y + rh * .3); x1.stroke(); r.cells.forEach((v, i) => cell(v, i, y, r.sel ? 800 : 600, r.sel ? '#8A5A1E' : DARK)); y += rh; });
    y += 16;
  });
  // الصفحة الثانية: صور فقط
  const p2 = document.createElement('canvas'); p2.width = W; p2.height = H; const x2 = p2.getContext('2d');
  x2.fillStyle = BG; x2.fillRect(0, 0, W, H);
  const imgs = [...(insets || [])].filter(Boolean); if (!imgs.length && main) imgs.push(main);
  const k = Math.min(imgs.length, 3), sh = (H - 120 - (k - 1) * 20) / k;
  imgs.slice(0, 3).forEach((im, i) => { const yy = 60 + i * (sh + 20); x2.fillStyle = '#F2E9D8'; x2.fillRect(60, yy, W - 120, sh); fit(x2, crop(im), 90, yy + 24, W - 180, sh - 48); });
  return [p1, p2];
}
