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
const t = (x, s, px, py, size, col, al) => { x.direction = 'rtl'; x.fillStyle = col || DARK; x.font = '800 ' + size + 'px Cairo,Tahoma,Arial,sans-serif'; x.textAlign = al || 'center'; x.fillText(s, px, py); };
const n = v => (+v).toFixed(0);
export function buildPages(shots, sz, co, inner) {
  const [p1, x1] = page(co);
  t(x1, 'مجسّم ثلاثي الأبعاد', W / 2, 230, 64);
  const fr = document.createElement('canvas'); fr.width = W - 120; fr.height = 1000; const fx = fr.getContext('2d'); fx.fillStyle = '#F2E9D8'; fx.fillRect(0, 0, fr.width, fr.height); x1.drawImage(fr, 60, 290);
  fit(x1, crop(shots.iso), 90, 320, W - 180, 940);
  t(x1, 'الأبعاد الكلية بالسنتيمتر', W / 2, 1360, 40, '#6B5A44');
  t(x1, 'العرض ' + n(sz.x) + '  ×  الطول ' + n(sz.z) + '  ×  الارتفاع ' + n(sz.y), W / 2, 1430, 56);
  if (inner) { t(x1, 'القياس الداخلي للحوض', W / 2, 1535, 40, '#6B5A44'); t(x1, inner, W / 2, 1605, 56); }
  const [p2, x2] = page(co);
  t(x2, 'المساقط', W / 2, 230, 64);
  const slots = [['أمام', shots.front, 'العرض ' + n(sz.x) + ' × الارتفاع ' + n(sz.y)], ['جانب', shots.side, 'الطول ' + n(sz.z) + ' × الارتفاع ' + n(sz.y)], ['أعلى', shots.top, 'العرض ' + n(sz.x) + ' × الطول ' + n(sz.z)]];
  slots.forEach((s, i) => { const y = 290 + i * 440; x2.fillStyle = '#F2E9D8'; x2.fillRect(60, y, W - 120, 420); fit(x2, crop(s[1]), 90, y + 50, W - 180, 350); t(x2, s[0], W - 90, y + 36, 40, DARK, 'right'); t(x2, s[2] + ' سم', 90, y + 36, 34, '#6B5A44', 'left'); });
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
