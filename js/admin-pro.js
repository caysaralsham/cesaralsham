/* لوحة الموقع — الأقسام المتقدمة:
   صحة الموقع، الإحصائيات، الموديلات، مركز SEO، المساحة والتكاليف، النسخ الاحتياطي، سجل التغييرات (مع تراجع).
   بيشتغل فوق admin-works.html وبيستعمل متغيراتها: db, items, videos, workKey, groupWorks, sortCat, saveItemsBatch, saveFresh, toast… */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const REPO = 'caysaralsham/cesaralsham';
  const RAW = 'https://raw.githubusercontent.com/' + REPO;
  const nf = n => Number(n || 0).toLocaleString('en-US');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const arT = t => String(t || '').split('|')[0].replace(/\*\*/g, '').trim();
  const frT = t => (String(t || '').split('|')[1] || '').trim();
  const gb = b => (b / 1e9).toFixed(b > 1e10 ? 1 : 2) + ' GB';
  const mb = b => b > 1e9 ? gb(b) : (b / 1e6).toFixed(0) + ' MB';
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = iso => { const s = (Date.now() - new Date(iso)) / 1000; if (!(s >= 0)) return ''; if (s < 90) return 'قبل دقيقة'; if (s < 3600) return 'قبل ' + Math.round(s / 60) + ' دقيقة'; if (s < 86400 * 1.5) return 'قبل ' + Math.round(s / 3600) + ' ساعة'; return 'قبل ' + Math.round(s / 86400) + ' يوم'; };
  const when = iso => { try { const d = new Date(iso); return ymd(d) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } catch (e) { return ''; } };
  const I = () => (typeof items !== 'undefined' ? items : []);
  const V = () => (typeof videos !== 'undefined' ? videos : []);
  const user = () => firebase.auth().currentUser;
  async function api(path, body) {
    const u = user(); if (!u) throw new Error('login');
    const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + await u.getIdToken(), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return r.json().catch(() => ({ ok: false }));
  }
  // مصغّرة WebP اللي بيصنعها build-seo (نفس المفتاح: sha1 للرابط بلا ?token)
  const thumbCache = new Map();
  async function thumbOf(u) {
    if (!u) return '';
    if (thumbCache.has(u)) return thumbCache.get(u);
    let t = u;
    try { const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(String(u).split('?')[0])); t = '/img/w/' + [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16) + '.webp'; } catch (e) {}
    thumbCache.set(u, t); return t;
  }
  window.__proThumbErr = (img) => { const f = img.dataset.full; if (f && img.src.indexOf(f) < 0) img.src = f; else img.style.visibility = 'hidden'; };
  const imgTag = (src, full, alt, cls) => `<img class="${cls || ''}" src="${esc(src)}" data-full="${esc(full)}" alt="${esc(alt || '')}" loading="lazy" decoding="async" onerror="__proThumbErr(this)">`;

  // ================= التنسيق =================
  const css = document.createElement('style');
  css.textContent = `
  .pro-strip{display:flex;align-items:center;gap:14px;padding:14px 18px;border-radius:14px;margin-bottom:18px;font-size:14px;border:1px solid var(--line);background:#fff}
  .pro-strip b{font-size:15px}.pro-strip .dot{width:12px;height:12px;border-radius:50%;flex:none}
  .pro-strip.ok .dot{background:#1F8F55}.pro-strip.warn .dot{background:#D08A1C}.pro-strip.bad{background:#FBEDEB;border-color:#E8C2BD}.pro-strip.bad .dot{background:#A6453D;box-shadow:0 0 0 4px rgba(166,69,61,.18)}
  .pro-strip .sp{flex:1}.pro-strip small{color:var(--text-dim)}
  .tab .nb{display:inline-block;min-width:8px;height:8px;border-radius:50%;background:#A6453D;margin-inline-start:6px;vertical-align:middle}
  .pro-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
  .pro-kpi{background:var(--cream-2);border-radius:12px;padding:12px 14px}.pro-kpi span{display:block;font-size:12px;color:var(--text-dim)}.pro-kpi b{display:block;font-size:22px;font-weight:800;margin-top:2px;font-variant-numeric:tabular-nums}.pro-kpi small{font-size:11.5px;color:var(--text-dim)}
  .pro-prob{border:1px solid var(--line);border-inline-start:4px solid #D08A1C;border-radius:10px;padding:12px 14px;margin-bottom:10px;background:#fff}
  .pro-prob.bad{border-inline-start-color:#A6453D}.pro-prob h3{margin:0 0 4px;font-size:14px}.pro-prob p{margin:0 0 4px;font-size:13px;color:#444;line-height:1.7}.pro-prob .fix{color:#1F5F3A}
  .pro-bars{display:flex;flex-direction:column;gap:6px}.pro-bar{display:grid;grid-template-columns:minmax(90px,170px) 1fr 56px;gap:8px;align-items:center;font-size:13px}
  .pro-bar i{display:block;height:10px;border-radius:5px;background:var(--gold);min-width:2px}.pro-bar .lb{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}.pro-bar .lb:hover{white-space:normal}.pro-bar b{text-align:left;font-variant-numeric:tabular-nums}
  .pro-chart{display:flex;align-items:flex-end;gap:2px;height:120px;padding:4px 0;border-bottom:1px solid var(--line)}
  .pro-chart div{flex:1;background:#E9DCC3;border-radius:3px 3px 0 0;position:relative;min-height:1px}.pro-chart div.u{background:var(--gold)}
  .pro-chart div:hover::after{content:attr(data-t);position:absolute;bottom:100%;right:50%;transform:translateX(50%);background:var(--ink);color:#fff;font-size:11px;padding:3px 7px;border-radius:6px;white-space:nowrap;z-index:3}
  .pro-grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:860px){.pro-grid2{grid-template-columns:1fr}}
  .pro-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.pro-tools input[type=search]{flex:1;min-width:200px;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;font:inherit;font-size:14px}.pro-tools input[type=search]:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px rgba(154,106,58,.18)}
  .pro-chip{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}.pro-chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}
  .pro-mgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:12px}
  .pro-m{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;cursor:pointer;position:relative;display:flex;flex-direction:column}
  .pro-m:focus-visible{outline:3px solid var(--gold)}.pro-m .ph{aspect-ratio:4/3;background:#EFE6D6;position:relative}.pro-m .ph img{width:100%;height:100%;object-fit:cover;display:block}
  .pro-m .n{position:absolute;bottom:6px;left:6px;background:rgba(17,17,17,.75);color:#fff;font-size:11px;border-radius:6px;padding:1px 6px}
  .pro-m .bd{padding:8px 10px;display:flex;flex-direction:column;gap:4px}.pro-m .t{font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pro-m .mt{display:flex;gap:8px;font-size:11.5px;color:var(--text-dim);white-space:nowrap}.pro-m .flag{color:#A0640C}
  .pro-m.drag{opacity:.4}.pro-m.over{outline:3px dashed var(--gold)}
  .pro-m .mv{position:absolute;top:6px;right:6px;display:flex;gap:4px}.pro-m .mv button{background:rgba(255,255,255,.92);border:0;border-radius:6px;width:26px;height:26px;cursor:pointer;font-size:13px}
  .pro-drawer{position:fixed;inset:0 0 0 auto;width:min(560px,100%);background:#fff;z-index:150;box-shadow:-20px 0 60px rgba(0,0,0,.25);overflow:auto;padding:20px;transform:translateX(105%);transition:transform .22s ease}
  [dir=rtl] .pro-drawer{inset:0 auto 0 0;transform:translateX(-105%)}.pro-drawer.on{transform:none}
  .pro-shade{position:fixed;inset:0;background:rgba(17,17,17,.4);z-index:149;display:none}.pro-shade.on{display:block}
  .pro-drawer h3{margin:0 0 12px;font-size:16px;line-height:1.5}.pro-pics{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:14px}
  .pro-pics figure{margin:0;position:relative}.pro-pics img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;display:block}.pro-pics figure.c img{outline:3px solid var(--gold)}
  .pro-pics button{position:absolute;bottom:4px;right:4px;font-size:11px;border:0;border-radius:6px;background:rgba(255,255,255,.92);padding:2px 6px;cursor:pointer}
  .pro-f{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pro-f label{font-size:12px;font-weight:700;color:var(--text-dim);display:flex;flex-direction:column;gap:4px}.pro-f .w{grid-column:1/-1}
  .pro-f input{border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;font-size:13.5px}
  .pro-table{width:100%;border-collapse:collapse;font-size:12.5px}.pro-table td,.pro-table th{padding:8px 6px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
  .pro-table td.w{white-space:nowrap;max-width:320px;overflow:hidden;text-overflow:ellipsis;cursor:pointer}.pro-table td.w.open{white-space:normal}
  .pro-score{display:inline-block;min-width:42px;text-align:center;border-radius:8px;padding:2px 6px;font-weight:800;font-variant-numeric:tabular-nums}
  .s-g{background:#DDF0E4;color:#1F5F3A}.s-m{background:#FCEBD9;color:#8A560B}.s-b{background:#F6DEDB;color:#8E3A33}
  .pro-big{font-size:46px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
  .pro-log{border-bottom:1px solid var(--line);padding:10px 0;display:flex;gap:12px;align-items:center;font-size:13px}.pro-log .sp{flex:1}.pro-log small{color:var(--text-dim);white-space:nowrap}.pro-log.undone{opacity:.55}
  .pro-note{font-size:12.5px;color:var(--text-dim);line-height:1.7;margin:6px 0 0}
  .pro-modal{position:fixed;inset:0;background:rgba(17,17,17,.5);z-index:300;display:flex;align-items:center;justify-content:center;padding:16px}
  .pro-modal>div{background:#fff;border-radius:14px;max-width:520px;width:100%;padding:22px;max-height:90vh;overflow:auto}.pro-modal h3{margin:0 0 10px}.pro-modal input{width:100%;border:1.5px solid var(--line);border-radius:10px;padding:10px;font:inherit;margin:8px 0}
  @media (prefers-reduced-motion:reduce){.pro-drawer{transition:none}}
.tab[data-view="health"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 12h4l3-8 4 16 3-8h4'/%3E%3C/svg%3E");}
.tab[data-view="stats"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20V10M10 20V4M16 20v-7M22 20H2'/%3E%3C/svg%3E");}
.tab[data-view="models"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='3' width='8' height='8' rx='1.5'/%3E%3Crect x='13' y='3' width='8' height='8' rx='1.5'/%3E%3Crect x='3' y='13' width='8' height='8' rx='1.5'/%3E%3Cpath d='M17 13v8M13 17h8'/%3E%3C/svg%3E");}
.tab[data-view="seo"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='M21 21l-5-5M8 11l2 2 4-4'/%3E%3C/svg%3E");}
.tab[data-view="costs"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cellipse cx='12' cy='6' rx='8' ry='3'/%3E%3Cpath d='M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6'/%3E%3C/svg%3E");}
.tab[data-view="backup"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3v12M7 10l5 5 5-5M4 21h16'/%3E%3C/svg%3E");}
.tab[data-view="log"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 3'/%3E%3C/svg%3E");}

  `;
  document.head.appendChild(css);

  // ================= التبويبات الجديدة =================
  const VIEWS = {
    review: ['مراجعة المحتوى', 'العناوين والأوصاف والصور والفيديوهات التي تحتاج إلى تعديل، بطاقة بعد بطاقة.'],
    health: ['صحة الموقع', 'فحص تلقائي كل 3 ساعات للصور والفيديوهات والصفحات وحساب الدفع في غوغل، مع تنبيه بالبريد الإلكتروني.'],
    stats: ['الإحصائيات', 'الزوار ومصادرهم، والصفحات والموديلات الأكثر مشاهدة، وطلبات السعر.'],
    models: ['الموديلات', 'كل موديل في بطاقة واحدة: صوره وتفاصيله ومشاهداته وطلبات سعره. اسحب البطاقات لترتيبها.'],
    seo: ['مركز SEO', 'علامة لكل صفحة، وقائمة بالمشكلات التي تؤخّر ظهورك في غوغل، مع طريقة إصلاحها.'],
    costs: ['المساحة والتكاليف', 'حجم صور وفيديوهات الموقع، والمصاريف الشهرية عند Google.'],
    backup: ['النسخ الاحتياطي', 'نسخة الآن، تنزيل نسخة، واسترجاع الموقع لتاريخ سابق.'],
    log: ['سجل التغييرات', 'كل تعديل أجريته على الصور مع زر «تراجع».']
  };
  Object.entries(VIEWS).forEach(([k, m]) => { try { VIEW_META[k] = m; } catch (e) {} });
  const main = document.querySelector('main.main');
  const anchorView = $('view-settings');
  Object.keys(VIEWS).forEach(k => { const s = document.createElement('section'); s.className = 'view'; s.id = 'view-' + k; main.insertBefore(s, anchorView); });
  const nav = document.querySelector('nav.tabs');
  const mkTab = (k) => { const t = document.createElement('div'); t.className = 'tab'; t.dataset.view = k; t.setAttribute('role', 'button'); t.tabIndex = 0; t.textContent = VIEWS[k][0]; return t; };
  const afterEl = (ref, el) => ref.parentNode.insertBefore(el, ref.nextSibling);
  const homeTab = nav.querySelector('.tab[data-view="home"]');
  afterEl(homeTab, mkTab('stats')); afterEl(homeTab, mkTab('health'));
  const contentH = [...nav.querySelectorAll('.nav-h')].find(h => h.textContent.trim() === 'المحتوى');
  afterEl(contentH, mkTab('models')); afterEl(contentH, mkTab('review'));
  const siteH = [...nav.querySelectorAll('.nav-h')].find(h => h.textContent.trim() === 'الموقع');
  const upd = nav.querySelector('.tab[data-view="updates"]');
  let ref = siteH; ['seo', 'costs', 'backup', 'log'].forEach(k => { const t = mkTab(k); afterEl(ref, t); ref = t; });
  // السلوك نفسه متل التبويبات الأصلية
  const LOAD = { review: () => window.openReview($('view-review')) };
  nav.querySelectorAll('.tab[data-view]').forEach(tab => {
    if (!VIEWS[tab.dataset.view]) return;
    tab.addEventListener('click', () => {
      nav.querySelectorAll('.tab[data-view]').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      tab.classList.add('active'); $('view-' + tab.dataset.view).classList.add('active');
      showViewMeta(tab.dataset.view);
      const f = LOAD[tab.dataset.view]; if (f) f();
    });
    tab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tab.click(); } });
  });
  const go = v => { const t = nav.querySelector('.tab[data-view="' + v + '"]'); if (t) t.click(); };
  window.__proGo = go;
  const whenReady = () => new Promise(res => { const chk = () => (user() && I().length) ? res() : setTimeout(chk, 400); chk(); });

  // ================= صحة الموقع =================
  let HEALTH = null;
  async function fetchHealth() {
    try { const r = await fetch(RAW + '/status/health.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' }); if (r.ok) HEALTH = await r.json(); } catch (e) {}
    return HEALTH;
  }
  function stripHTML(h) {
    if (!h) return `<div class="pro-strip warn"><span class="dot"></span><b>لم يُجرَ أول فحص تلقائي بعد</b><span class="sp"></span><button class="btn btn-sm" data-pro="hc-run">افحص الآن</button></div>`;
    const t = h.level === 'ok' ? 'الموقع سليم — كل الصور والفيديوهات والصفحات تعمل' : h.level === 'bad' ? (h.problems[0] || {}).title || 'توجد مشكلة في الموقع' : (h.problems.length + ' ملاحظة بسيطة في الموقع');
    return `<div class="pro-strip ${h.level}" role="status"><span class="dot"></span><div><b>${esc(t)}</b><br><small>آخر فحص ${ago(h.at)} · ${nf(h.stats.filesOk)} من ${nf(h.stats.files)} ملف · ${nf(h.stats.pages - h.stats.pagesBad)} من ${nf(h.stats.pages)} صفحة</small></div><span class="sp"></span><button class="btn btn-ghost btn-sm" data-pro="go-health">التفاصيل</button></div>`;
  }
  function paintStrip() {
    let s = $('proStrip'); if (!s) { s = document.createElement('div'); s.id = 'proStrip'; $('view-home').prepend(s); }
    s.innerHTML = stripHTML(HEALTH);
    const tab = nav.querySelector('.tab[data-view="health"]'); const dot = tab.querySelector('.nb');
    if (HEALTH && HEALTH.level === 'bad') { if (!dot) tab.insertAdjacentHTML('beforeend', '<span class="nb" aria-label="توجد مشكلة"></span>'); } else if (dot) dot.remove();
  }
  async function renderHealth() {
    const el = $('view-health'); el.innerHTML = '<div class="panel">جارٍ جلب نتيجة آخر فحص…</div>';
    const h = await fetchHealth(); paintStrip();
    if (!h) { el.innerHTML = stripHTML(null) + '<div class="panel"><p class="pro-note">يعمل الفحص التلقائي كل 3 ساعات. اضغط «افحص الآن» وستظهر النتيجة هنا خلال دقيقتين تقريبًا.</p></div>'; return; }
    const hist = (h.history || []).slice(0, 56).reverse();
    const lvlTxt = { ok: 'سليم', warn: 'ملاحظات', bad: 'مشكلة' };
    el.innerHTML = stripHTML(h) + `
      <div class="panel"><div class="pro-tools"><h2 style="margin:0;flex:1">نتيجة آخر فحص <small style="font-weight:400;color:var(--text-dim)">${when(h.at)}</small></h2>
        <button class="btn btn-sm" data-pro="hc-run">افحص الآن</button></div><div id="hcRunNote" class="pro-note"></div>
        ${h.problems.length ? h.problems.map(p => `<div class="pro-prob ${p.level}"><h3>${p.level === 'bad' ? '🔴' : '🟠'} ${esc(p.title)}</h3><p>${esc(p.detail)}</p><p class="fix"><b>الحل:</b> ${esc(p.fix)}</p></div>`).join('') : '<p style="margin:0">✓ لا توجد أي مشكلة. ستصلك رسالة بريد من GitHub إذا ظهرت مشكلة في أي فحص قادم.</p>'}
      </div>
      <div class="pro-grid2">
        <div class="panel"><h2>آخر الفحوصات</h2>
          <div class="pro-chart" aria-label="نتيجة آخر الفحوصات">${hist.map(x => `<div style="height:100%;background:${x.level === 'ok' ? '#BFE0CB' : x.level === 'bad' ? '#E3A79F' : '#F2CF9B'}" data-t="${when(x.at)} — ${lvlTxt[x.level]}${x.broken ? ' — ' + x.broken + ' ملف' : ''}"></div>`).join('')}</div>
          <p class="pro-note">كل عمود = فحص (كل 3 ساعات). أخضر سليم، برتقالي ملاحظات، أحمر مشكلة.</p></div>
        <div class="panel"><h2>ماذا يفحص؟</h2><p class="pro-note" style="margin:0">• كل صورة وفيديو في مخزن الموقع (${nf(h.stats.files)} ملف) — ويكتشف فورًا توقّف حساب الدفع في غوغل.<br>• كل صفحة في خريطة الموقع (${nf(h.stats.pages)} صفحة).<br>• أن بيانات الموقع تُقرأ، وأن الصفحة الرئيسية تحتوي المحتوى.<br>• صور بلا قسم.<br>إذا وجد مشكلة: يرسل إليك بريدًا من GitHub بالمشكلة والحل، ويغلقها تلقائيًا عند حلّها.</p></div>
      </div>
      ${(h.broken || []).length ? `<div class="panel"><div class="pro-tools"><h2 style="margin:0;flex:1">ملفات لا تُفتح (${nf(h.broken.length)})</h2>${h.broken.some(b => !b.video) ? '<button class="btn btn-sm" data-pro="repair">استرجع الصور من النسخة الاحتياطية</button>' : ''}</div><div id="repNote" class="pro-note"></div><table class="pro-table"><tr><th>الملف</th><th>النوع</th><th>الرمز</th><th></th></tr>${h.broken.slice(0, 100).map(b => `<tr><td class="w" onclick="this.classList.toggle('open')">${esc(b.title || b.id)}</td><td>${b.video ? 'فيديو' : 'صورة'}</td><td>${esc(b.status)}</td><td>${b.video ? '' : `<button class="btn btn-ghost btn-sm" data-pro="edit" data-id="${esc(b.id)}">فتح</button>`}</td></tr>`).join('')}</table></div>` : ''}
      ${(h.pagesBad || []).length ? `<div class="panel"><h2>صفحات لا تُفتح</h2>${h.pagesBad.map(p => `<div><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.url)}</a> — ${esc(p.status)}</div>`).join('')}</div>` : ''}`;
  }
  async function runHealthNow(btn) {
    btn.disabled = true; const before = HEALTH && HEALTH.at; const note = $('hcRunNote');
    const d = await api('/api/gh-run', { wf: 'health' }).catch(() => ({}));
    if (!d.ok) { btn.disabled = false; if (note) note.textContent = d.code === 'no_token' ? 'لا يوجد مفتاح GitHub (GH_TOKEN) في Cloudflare — الفحص التلقائي كل 3 ساعات يعمل بشكل طبيعي.' : 'تعذّر تشغيل الفحص الآن — حاول بعد دقيقة.'; return; }
    if (note) note.textContent = '⏳ الفحص جارٍ… يستغرق من دقيقتين إلى 5 دقائق. ابقَ في الصفحة.';
    for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 20000)); const h = await fetchHealth(); if (h && h.at !== before) { renderHealth(); toast('✓ انتهى الفحص'); return; } }
    btn.disabled = false; if (note) note.textContent = 'لم ينتهِ الفحص بعد — عُد بعد قليل.';
  }
  // ترجيع صور مفقودة من مخزن Firebase من النسخة الاحتياطية الأسبوعية (فرع gallery-backup)
  async function repairFromBackup(btn) {
    const note = $('repNote'); btn.disabled = true;
    const ids = new Set((HEALTH.broken || []).filter(b => !b.video).map(b => b.id));
    const list = I().filter(x => ids.has(x.id) && x.img);
    note.textContent = 'جارٍ جلب فهرس النسخة الاحتياطية…';
    let idx = {}; try { idx = await (await fetch(RAW + '/gallery-backup/files-index.json')).json(); } catch (e) { note.textContent = 'تعذّرت قراءة النسخة الاحتياطية.'; btn.disabled = false; return; }
    const map = {}; let ok = 0, miss = 0, k = 0;
    for (const it of list) {
      k++; note.textContent = 'جارٍ استرجاع ' + k + ' من ' + list.length + '…';
      try {
        const m = /\/o\/([^?]+)/.exec(it.img); const p = m && decodeURIComponent(m[1]); const rel = p && idx[p];
        if (!rel) { miss++; continue; }
        const r = await fetch(RAW + '/gallery-backup/' + rel.split('/').map(encodeURIComponent).join('/')); if (!r.ok) { miss++; continue; }
        const blob = await r.blob(); const ref = storage.ref(p);
        await ref.put(blob, { contentType: /^image\//.test(blob.type) ? blob.type : (/\.png$/i.test(p) ? 'image/png' : /\.webp$/i.test(p) ? 'image/webp' : 'image/jpeg') });
        map[it.id] = { ...it, img: await ref.getDownloadURL() }; ok++;
      } catch (e) { console.warn(e); miss++; }
    }
    if (ok) { applyLocal(map); await saveItemsBatch(map); }
    note.textContent = '✓ استُرجعت ' + ok + ' صورة' + (miss ? ' — ولم أجد ' + miss + ' في النسخة' : '') + '. اضغط «افحص الآن» للتأكد.'; btn.disabled = false;
  }
  LOAD.health = renderHealth;

  // ================= الإحصائيات =================
  let statDays = 30, statCache = {};
  async function readRange(col, days) {
    const k = col + days; if (statCache[k] && Date.now() - statCache[k].t < 120000) return statCache[k].d;
    const from = new Date(); from.setDate(from.getDate() - days + 1);
    const snap = await db.collection(col).where(firebase.firestore.FieldPath.documentId(), '>=', ymd(from)).where(firebase.firestore.FieldPath.documentId(), '<=', ymd(new Date())).get();
    const d = {}; snap.forEach(x => d[x.id] = x.data()); statCache[k] = { t: Date.now(), d }; return d;
  }
  const sumMaps = (docs, f) => { const o = {}; Object.values(docs).forEach(d => Object.entries(d[f] || {}).forEach(([k, n]) => o[k] = (o[k] || 0) + (n || 0))); return o; };
  const bars = (obj, lim, lab) => { const e = Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, lim || 10); const mx = e.length ? e[0][1] : 1;
    return e.length ? `<div class="pro-bars">${e.map(([k, n]) => `<div class="pro-bar"><span class="lb" title="${esc(lab ? lab(k) : k)}">${esc(lab ? lab(k) : k)}</span><span><i style="width:${Math.max(1, n / mx * 100)}%"></i></span><b>${nf(n)}</b></div>`).join('')}</div>` : '<p class="pro-note">لا توجد بيانات بعد.</p>'; };
  const searchTerms = (works, pre) => Object.fromEntries(Object.entries(works).filter(([k]) => k.startsWith(pre)).map(([k, n]) => [k.slice(pre.length), n]));
  const workIndex = () => { const m = {}; groupWorks(I()).forEach(e => e.pics.forEach(p => m[p.id] = e)); return m; };
  const countryAr = c => { try { const t = new Intl.DisplayNames(['ar'], { type: 'region' }).of(String(c).toUpperCase()); return t && t !== c ? t : c; } catch (e) { return c; } };
  const pageAr = p => { if (p === '/' || p === '_') return 'الرئيسية'; const s = String(p).replace(/^_/, '/'); try { const sl = s.replace(/^\/(fr\/)?/, ''); const c = Object.entries(SLUGS || {}).find(([, v]) => v === sl); if (c) return (s.startsWith('/fr') ? '🇫🇷 ' : '') + arT(c[0]); } catch (e) {} return s; };
  let SLUGS = null; fetch('/tools/seo-slugs.json').then(r => r.ok ? r.json() : null).then(j => SLUGS = j).catch(() => {});
  async function renderStats() {
    const el = $('view-stats');
    el.innerHTML = `<div class="pro-tools">${[7, 30, 90].map(d => `<button class="pro-chip${d === statDays ? ' on' : ''}" data-pro="days" data-d="${d}">آخر ${d} يوم</button>`).join('')}</div><div id="stBody"><div class="panel">جارٍ جلب الأرقام…</div></div>`;
    let hits = {}, visits = {}, wa = {}, hitsErr = '';
    try { [visits, wa] = await Promise.all([readRange('cesar_stats', statDays), readRange('cesar_price_clicks', statDays)]); } catch (e) { console.warn(e); }
    try { hits = await readRange('cesar_hits', statDays); } catch (e) { hitsErr = /permission/i.test(e.code || e.message || '') ? 'perm' : 'err'; }
    const days = []; for (let i = statDays - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(ymd(d)); }
    const tv = days.reduce((a, d) => a + ((visits[d] || {}).count || 0), 0), tu = days.reduce((a, d) => a + ((hits[d] || {}).uniq || 0), 0);
    const tpv = days.reduce((a, d) => a + ((hits[d] || {}).views || 0), 0);
    const waU = days.reduce((a, d) => a + ((wa[d] || {}).uniq || 0), 0), waC = days.reduce((a, d) => a + ((wa[d] || {}).count || 0), 0);
    const hd = days.filter(d => (hits[d] || {}).uniq), tuDays = hd.length, waUh = hd.reduce((a, d) => a + ((wa[d] || {}).uniq || 0), 0);
    const mx = Math.max(1, ...days.map(d => Math.max((visits[d] || {}).count || 0, (hits[d] || {}).views || 0)));
    const wIdx = workIndex(); const works = sumMaps(hits, 'works'); const byWork = {};
    Object.entries(works).forEach(([id, n]) => { if (/^q0?:/.test(id)) return; const e = wIdx[id]; const k = e ? e.it.id : id; byWork[k] = (byWork[k] || 0) + n; });
    const topW = Object.entries(byWork).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const topWHtml = await Promise.all(topW.map(async ([id, n]) => { const it = I().find(x => x.id === id); if (!it) return ''; const t = await thumbOf(it.img);
      return `<div class="pro-log" style="cursor:pointer" data-pro="model" data-id="${esc(id)}">${imgTag(t, it.img, '', '')}<span class="sp" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(arT(it.title) || it.category)}</span><b>${nf(n)}</b></div>`; }));
    $('stBody').innerHTML = `
      ${hitsErr === 'perm' ? `<div class="pro-prob"><h3>عدّاد المصادر والموديلات لم يعمل بعد</h3><p>يحتاج إلى قاعدة صلاحيات جديدة في Firebase (cesar_hits). وإلى أن تُنشر، تظهر الزيارات وطلبات واتساب فقط.</p></div>` : ''}
      <div class="pro-kpis">
        <div class="pro-kpi"><span>زيارات</span><b>${nf(tv)}</b><small>آخر ${statDays} يوم</small></div>
        <div class="pro-kpi"><span>زوار مختلفون</span><b>${hitsErr ? '—' : nf(tu)}</b><small>مرة واحدة يوميًا لكل زائر</small></div>
        <div class="pro-kpi"><span>صفحات فُتحت</span><b>${hitsErr ? '—' : nf(tpv)}</b><small>${tu ? (tpv / tu).toFixed(1) + ' صفحة لكل زائر' : ''}</small></div>
        <div class="pro-kpi"><span>طلبوا السعر عبر واتساب</span><b>${nf(waU)}</b><small>${nf(waC)} نقرة${tuDays >= 7 && tu ? ' · ' + (waUh / tu * 100).toFixed(1) + '% من الزوار' : ''}</small></div>
      </div>
      <div class="panel"><h2>الزيارات يومًا بيوم</h2>
        <div class="pro-chart">${days.map(d => { const v = (visits[d] || {}).count || 0, p = (hits[d] || {}).views || 0, w = (wa[d] || {}).uniq || 0; return `<div class="${w ? 'u' : ''}" style="height:${Math.max(v, p) / mx * 100}%" data-t="${d}: ${nf(v)} زيارة${p ? ' · ' + nf(p) + ' صفحة' : ''}${w ? ' · ' + w + ' طلب سعر' : ''}"></div>`; }).join('')}</div>
        <p class="pro-note">الأعمدة الذهبية = أيام فيها طلب سعر عبر واتساب. مرّر الفأرة على العمود لترى الأرقام.</p></div>
      <div class="pro-grid2">
        <div class="panel"><h2>مصادر الزوار</h2>${hitsErr ? '<p class="pro-note">يبدأ التسجيل بعد تفعيل العدّاد.</p>' : bars(sumMaps(hits, 'refs'), 12)}</div>
        <div class="panel"><h2>من أي دولة</h2>${bars(sumMaps(visits, 'countries'), 10, countryAr)}</div>
        <div class="panel"><h2>الصفحات الأكثر فتحًا</h2>${hitsErr ? '<p class="pro-note">يبدأ التسجيل بعد تفعيل العدّاد.</p>' : bars(sumMaps(hits, 'pages'), 12, pageAr)}</div>
        <div class="panel"><h2>الموديلات الأكثر مشاهدة</h2>${hitsErr ? '<p class="pro-note">يبدأ التسجيل بعد تفعيل العدّاد.</p>' : (topWHtml.join('') || '<p class="pro-note">لم يفتح أحد أي موديل في هذه الفترة.</p>')}</div>
        <div class="panel"><h2>ماذا يبحث الزبائن</h2>${bars(searchTerms(works, 'q:'), 12)}</div>
        <div class="panel"><h2>بحثوا ولم يجدوا</h2>${bars(searchTerms(works, 'q0:'), 12)}</div>
        <div class="panel" style="grid-column:1/-1"><h2>الأكثر طلبًا للسعر</h2>${bars(sumMaps(wa, 'cats'), 12)}</div>
      </div>`;
    $('stBody').querySelectorAll('.pro-log img').forEach(i => { i.style.cssText = 'width:44px;height:44px;object-fit:cover;border-radius:8px'; });
  }
  LOAD.stats = renderStats;

  // ================= الموديلات =================
  const MS = { q: '', cat: '', f: '', sort: 'site' };
  let modelStats = null;
  async function loadModelStats() {
    if (modelStats) return modelStats;
    modelStats = { views: {}, wa: {} };
    try { const h = await readRange('cesar_hits', 30); modelStats.views = sumMaps(h, 'works'); } catch (e) {}
    try { const w = await readRange('cesar_price_clicks', 30); modelStats.wa = sumMaps(w, 'cats'); } catch (e) {}
    return modelStats;
  }
  const waKey = t => String(t || '').split('|')[0].replace(/\*\*/g, '').replace(/[`.\[\]*~\/\\#$]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  function workRows() {
    const st = modelStats || { views: {}, wa: {} };
    const cats = {}; I().forEach(it => { const c = (it.category || '').trim(); (cats[c] = cats[c] || []).push(it); });
    const rows = [];
    Object.entries(cats).forEach(([c, arr]) => groupWorks(sortCat(arr)).forEach((e, pos) => {
      const it = e.it; const views = e.pics.reduce((a, p) => a + (st.views[p.id] || 0), 0); const wa = st.wa[waKey(it.title)] || 0;
      rows.push({ e, it, cat: c, pos, views, wa, price: String(it.price || '').trim(), fr: !!frT(it.title), alt: !!it.aiAltAr });
    }));
    return rows;
  }
  async function renderModels() {
    const el = $('view-models');
    if (!el.dataset.on) {
      el.dataset.on = 1;
      el.innerHTML = `<div class="panel"><div class="pro-tools"><input type="search" id="mQ" placeholder="ابحث بالاسم أو القسم أو اللون أو القياس…  (اختصار: /)" aria-label="البحث في الموديلات">
        <select id="mCat" aria-label="القسم"><option value="">كل الأقسام</option></select>
        <select id="mSort" aria-label="الترتيب"><option value="site">ترتيب الموقع</option><option value="new">الأحدث</option><option value="views">الأكثر مشاهدة</option><option value="wa">الأكثر طلبًا للسعر</option><option value="pics">الأكثر صور</option></select></div>
        <div class="pro-tools" id="mFlags">${[['', 'الكل'], ['noprice', 'بلا سعر'], ['one', 'صورة واحدة'], ['nofr', 'بلا عنوان فرنسي'], ['noalt', 'بلا وصف للصور'], ['nocat', 'بلا قسم']].map(([k, t]) => `<button class="pro-chip${MS.f === k ? ' on' : ''}" data-pro="mflag" data-f="${k}">${t}</button>`).join('')}</div>
        <div id="mInfo" class="pro-note" style="margin:0 0 10px"></div><div id="mGrid" class="pro-mgrid"></div></div>`;
      $('mQ').addEventListener('input', e => { MS.q = e.target.value; paintModels(); });
      $('mCat').addEventListener('change', e => { MS.cat = e.target.value; paintModels(); });
      $('mSort').addEventListener('change', e => { MS.sort = e.target.value; if (MS.sort === 'views' || MS.sort === 'wa') loadModelStats().then(paintModels); else paintModels(); });
      document.addEventListener('keydown', e => { if (e.key === '/' && $('view-models').classList.contains('active') && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); $('mQ').focus(); } });
    }
    const cs = [...new Set(I().map(x => (x.category || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    $('mCat').innerHTML = '<option value="">كل الأقسام</option>' + cs.map(c => `<option value="${esc(c)}"${c === MS.cat ? ' selected' : ''}>${esc(arT(c))}</option>`).join('');
    paintModels(); loadModelStats().then(paintModels);
  }
  let paintT = 0;
  function paintModels() {
    clearTimeout(paintT); paintT = setTimeout(async () => {
      let rows = workRows(); const q = MS.q.trim().toLowerCase();
      if (MS.cat) rows = rows.filter(r => r.cat === MS.cat);
      if (q) rows = rows.filter(r => [r.it.title, r.cat, r.it.size, r.it.color, r.it.type, r.price].join(' ').toLowerCase().includes(q));
      const F = { noprice: r => !r.price, one: r => r.e.pics.length < 2, nofr: r => !r.fr, noalt: r => !r.alt, nocat: r => !r.cat };
      if (F[MS.f]) rows = rows.filter(F[MS.f]);
      const S = { new: (a, b) => (b.it.createdAt || 0) - (a.it.createdAt || 0), views: (a, b) => b.views - a.views, wa: (a, b) => b.wa - a.wa, pics: (a, b) => b.e.pics.length - a.e.pics.length };
      if (S[MS.sort]) rows.sort(S[MS.sort]); else rows.sort((a, b) => a.cat.localeCompare(b.cat, 'ar') || a.pos - b.pos);
      const canDrag = MS.cat && MS.sort === 'site' && !q && !MS.f;
      $('mInfo').textContent = nf(rows.length) + ' موديل' + (canDrag ? ' — اسحب أي بطاقة إلى مكان آخر لتغيير ترتيبها في الموقع (أو استخدم ↑↓)' : (MS.cat ? '' : ' — اختر قسمًا لتتمكّن من ترتيب الموديلات بالسحب'));
      const shown = rows.slice(0, 240);
      const cards = await Promise.all(shown.map(async r => { const t = await thumbOf(r.it.img);
        return `<div class="pro-m" tabindex="0" role="button" data-pro="model" data-id="${esc(r.it.id)}"${canDrag ? ' draggable="true"' : ''}>
          <div class="ph">${imgTag(t, r.it.img, '', '')}${r.e.pics.length > 1 ? `<span class="n">${r.e.pics.length} صور</span>` : ''}
          ${canDrag ? `<div class="mv"><button data-pro="mv" data-d="-1" data-id="${esc(r.it.id)}" aria-label="إلى الأمام" title="إلى الأمام">↑</button><button data-pro="mv" data-d="1" data-id="${esc(r.it.id)}" aria-label="إلى الخلف" title="إلى الخلف">↓</button></div>` : ''}</div>
          <div class="bd"><div class="t" title="${esc(arT(r.it.title))}">${esc(arT(r.it.title) || 'بلا عنوان')}</div>
          <div class="mt"><span>${r.price ? esc(r.price) : '<span class="flag">بلا سعر</span>'}</span><span>👁 ${nf(r.views)}</span><span>💬 ${nf(r.wa)}</span></div></div></div>`; }));
      $('mGrid').innerHTML = cards.join('') + (rows.length > shown.length ? `<p class="pro-note">أعرض أول ${shown.length} — استخدم البحث أو القسم لرؤية الباقي.</p>` : '') || '<div class="empty-state">لا توجد موديلات بهذا الفلتر.</div>';
      if (canDrag) bindDrag();
    }, 60);
  }
  function bindDrag() {
    let from = null;
    $('mGrid').querySelectorAll('.pro-m[draggable]').forEach(c => {
      c.addEventListener('dragstart', e => { from = c.dataset.id; c.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
      c.addEventListener('dragend', () => c.classList.remove('drag'));
      c.addEventListener('dragover', e => { e.preventDefault(); c.classList.add('over'); });
      c.addEventListener('dragleave', () => c.classList.remove('over'));
      c.addEventListener('drop', e => { e.preventDefault(); c.classList.remove('over'); if (from && from !== c.dataset.id) reorder(from, c.dataset.id); });
    });
  }
  async function reorder(fromId, toId, dir) {
    const it = I().find(x => x.id === fromId); if (!it) return;
    const cat = (it.category || '').trim(), ws = groupWorks(sortCat(I().filter(x => (x.category || '').trim() === cat)));
    const i = ws.findIndex(e => e.pics.some(x => x.id === fromId)); if (i < 0) return;
    let j = dir ? i + dir : ws.findIndex(e => e.pics.some(x => x.id === toId)); if (j < 0 || j >= ws.length || i === j) return;
    const [m] = ws.splice(i, 1); ws.splice(j, 0, m);
    const map = {}; ws.flatMap(e => e.pics).forEach((x, k) => { if (x.order !== k || x.cover) map[x.id] = { ...x, order: k, cover: false }; });
    // صورة القسم (⭐) بتضل أول وحدة بالترتيب
    const first = ws[0].pics[0]; map[first.id] = { ...(map[first.id] || first), cover: true };
    applyLocal(map); await saveItemsBatch(map); paintModels(); toast('✓ حُفِظ الترتيب');
  }
  // درج الموديل
  const shade = document.createElement('div'); shade.className = 'pro-shade'; document.body.appendChild(shade);
  const drawer = document.createElement('aside'); drawer.className = 'pro-drawer'; drawer.setAttribute('aria-label', 'تفاصيل الموديل'); document.body.appendChild(drawer);
  const closeDrawer = () => { drawer.classList.remove('on'); shade.classList.remove('on'); };
  shade.onclick = closeDrawer; document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.classList.contains('on')) closeDrawer(); });
  async function openModel(id) {
    const it0 = I().find(x => x.id === id); if (!it0) return;
    await loadModelStats();
    const pics = albumOf(it0), it = pics[0], st = modelStats;
    const views = pics.reduce((a, p) => a + (st.views[p.id] || 0), 0), wa = st.wa[waKey(it.title)] || 0;
    const slug = SLUGS && SLUGS[(it.category || '').trim()];
    const th = await Promise.all(pics.map(p => thumbOf(p.img)));
    drawer.innerHTML = `<div class="pro-tools"><h3 style="flex:1;margin:0">${esc(arT(it.title) || 'موديل بلا عنوان')}</h3><button class="btn btn-ghost btn-sm" data-pro="close" aria-label="إغلاق">✕</button></div>
      <div class="pro-kpis"><div class="pro-kpi"><span>صور</span><b>${pics.length}</b></div><div class="pro-kpi"><span>مشاهدات (30 يوم)</span><b>${nf(views)}</b></div><div class="pro-kpi"><span>طلب سعر (30 يوم)</span><b>${nf(wa)}</b></div></div>
      <div class="pro-pics">${pics.map((p, k) => `<figure class="${k === 0 ? 'c' : ''}">${imgTag(th[k], p.img, '', '')}${k ? `<button data-pro="mcover" data-id="${esc(p.id)}">اجعلها الغلاف</button>` : ''}</figure>`).join('')}</div>
      <div class="pro-f">
        <label class="w">العنوان بالعربية<input id="mfAr" value="${esc(arT(it.title))}"></label>
        <label class="w">العنوان بالفرنسية<input id="mfFr" dir="ltr" value="${esc(frT(it.title))}"></label>
        <label>السعر<input id="mfPrice" value="${esc(it.price || '')}" placeholder="مثلًا: من 50,000 دج"></label>
        <label>القياس<input id="mfSize" value="${esc(it.size || '')}"></label>
        <label>اللون<input id="mfColor" value="${esc(it.color || '')}"></label>
        <label>نوع الحجر<input id="mfType" value="${esc(it.type || '')}"></label>
      </div>
      <p class="pro-note">القسم: ${esc(arT(it.category) || 'بلا قسم')} — يُطبَّق التعديل على كل صور الموديل.</p>
      <div class="pro-tools" style="margin-top:12px"><button class="btn" data-pro="msave" data-id="${esc(it.id)}">حفظ التعديلات</button>
        ${slug ? `<a class="btn btn-ghost" href="/${esc(slug)}" target="_blank" rel="noopener">فتح في الموقع ↗</a>` : ''}
        <button class="btn btn-ghost" data-pro="edit" data-id="${esc(it.id)}">تعديل متقدم</button></div>`;
    drawer.classList.add('on'); shade.classList.add('on'); setTimeout(() => $('mfAr') && $('mfAr').focus(), 50);
  }
  async function saveModel(id) {
    const it0 = I().find(x => x.id === id); if (!it0) return;
    const pics = albumOf(it0); const ar = $('mfAr').value.trim(), fr = $('mfFr').value.trim();
    const v = { price: $('mfPrice').value.trim(), size: $('mfSize').value.trim(), color: $('mfColor').value.trim(), type: $('mfType').value.trim() };
    const title = fr ? ar + ' | ' + fr : ar; const map = {};
    pics.forEach(p => { const u = { ...p, ...v }; if (ar) { u.title = title; if (p.title !== title) u.oldTitle = p.oldTitle || p.title || ''; } map[p.id] = u; });
    applyLocal(map); if (await saveItemsBatch(map)) { toast('✓ حُفِظ الموديل'); closeDrawer(); paintModels(); }
  }
  LOAD.models = () => whenReady().then(renderModels);

  // ================= مركز SEO =================
  async function renderSeo() {
    const el = $('view-seo'); el.innerHTML = '<div class="panel">جارٍ فحص الصور والصفحات…</div>';
    await whenReady();
    const its = I(), rows = workRows();
    const noAlt = its.filter(x => !x.aiAltAr).length, noFr = rows.filter(r => !r.fr).length;
    const tc = {}; rows.forEach(r => { const t = arT(r.it.title); if (t) tc[t] = (tc[t] || 0) + 1; });
    const dup = Object.values(tc).filter(n => n > 1).reduce((a, n) => a + n, 0);
    const cats = {}; rows.forEach(r => { if (r.cat) cats[r.cat] = (cats[r.cat] || 0) + 1; });
    const thin = Object.entries(cats).filter(([, n]) => n < 4);
    const short = rows.filter(r => arT(r.it.title).length < 15).length;
    const noCat = its.filter(x => !(x.category || '').trim()).length;
    const vNo = V().filter(v => !String(v.title || '').trim() || !String(v.category || '').trim()).length;
    const issues = [
      [noAlt, 'bad', 'صور بلا وصف (alt)', 'لا يعرف غوغل محتوى الصورة، فلا تظهر في البحث عن الصور.', 'من «أدوات الصيانة» ← «عناوين بالذكاء الاصطناعي» اضغط تشغيل: يكتب وصفًا لكل صورة ينقصها.', 'updates'],
      [noFr, 'warn', 'موديلات بلا عنوان فرنسي', 'تظهر الصفحات الفرنسية بعنوان عربي — وهذا خسارة لزوار فرنسا.', 'أداة العناوين بالذكاء نفسها تكتب الفرنسي، أو عدّل الموديل من «الموديلات».', 'models:nofr'],
      [dup, 'warn', 'موديلات بالعنوان نفسه', 'العناوين المكرّرة تجعل غوغل يعدّها الصفحة نفسها.', 'من «أدوات الصيانة» ← «رتّب أرقام الموديلات» يعطي كل موديل رقمًا مختلفًا.', 'updates'],
      [short, 'warn', 'عناوين قصيرة جدًا', 'العنوان الأقصر من 15 حرفًا لا يصف القطعة (اللون، الحجر، الشكل).', 'عدّلها من «الموديلات» أو بأداة العناوين بالذكاء.', 'models'],
      [thin.length, 'warn', 'أقسام فيها أقل من 4 موديلات', thin.map(([c, n]) => arT(c) + ' (' + n + ')').join('، '), 'أضف صورًا لهذه الأقسام — الصفحة ذات الموديلات القليلة تظهر أضعف في غوغل.', 'images'],
      [noCat, 'bad', 'صور بلا قسم', 'لا تظهر في أي صفحة من الموقع.', 'افتح «الصور» وضع لها قسمًا.', 'images'],
      [vNo, 'warn', 'فيديوهات بلا عنوان أو قسم', 'لا يعرف غوغل موضوع الفيديو.', 'افتح «الفيديوهات» وأكمِل العنوان والقسم.', 'videos'],
    ].filter(x => x[0]);
    el.innerHTML = `<div class="pro-grid2"><div class="panel"><h2>علامة الموقع</h2><div id="seoScore" class="pro-big">…</div><p class="pro-note">معدّل علامات كل الصفحات (من 100). ما فوق 85 ممتاز.</p></div>
      <div class="panel"><h2>مشاكل المحتوى</h2>${issues.length ? issues.map(([n, lv, t, d, f, g]) => `<div class="pro-prob ${lv}"><h3>${esc(t)}: ${nf(n)}</h3><p>${esc(d)}</p><p class="fix"><b>الحل:</b> ${esc(f)} <button class="btn btn-ghost btn-sm" data-pro="goto" data-v="${g}">افتح</button></p></div>`).join('') : '<p>✓ المحتوى نظيف.</p>'}</div></div>
      <div class="panel"><h2>علامة كل صفحة</h2><div id="seoPages" class="pro-note">جارٍ فحص الصفحات…</div></div>`;
    // فحص الصفحات نفسها
    let urls = [];
    try { const sm = await (await fetch('/sitemap.xml', { cache: 'no-store' })).text(); urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname); } catch (e) {}
    urls = [...new Set(urls)].slice(0, 120);
    const res = []; let k = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (urls.length) { const p = urls.shift(); k++; const s = $('seoPages'); if (s && !res.length) s.textContent = 'جارٍ فحص الصفحات… ' + k; res.push(await auditPage(p)); } }));
    res.sort((a, b) => a.score - b.score);
    const avg = res.length ? Math.round(res.reduce((a, r) => a + r.score, 0) / res.length) : 0;
    const cls = s => s >= 85 ? 's-g' : s >= 65 ? 's-m' : 's-b';
    $('seoScore').innerHTML = `<span class="pro-score ${cls(avg)}" style="font-size:42px;padding:6px 14px">${avg}</span>`;
    $('seoPages').innerHTML = res.length ? `<table class="pro-table"><tr><th>الصفحة</th><th>العلامة</th><th>ما الذي ينقص</th></tr>${res.map(r => `<tr><td><a href="${esc(r.p)}" target="_blank" rel="noopener">${esc(pageAr(r.p.replace(/\.html$/, '')))}</a></td><td><span class="pro-score ${cls(r.score)}">${r.score}</span></td><td class="w" onclick="this.classList.toggle('open')">${esc(r.notes.join('، ') || '✓ كاملة')}</td></tr>`).join('')}</table><p class="pro-note">تُبنى صفحات الأقسام تلقائيًا من صورك وعناوينك: عندما تصلح مشكلات المحتوى أعلاه، ترتفع علامتها في التحديث القادم (كل 3 ساعات).</p>` : 'تعذّرت قراءة خريطة الموقع.';
  }
  async function auditPage(p) {
    const notes = []; let score = 100;
    try {
      const r = await fetch(p, { cache: 'no-store' }); if (!r.ok) return { p, score: 0, notes: ['الصفحة لا تُفتح (' + r.status + ')'] };
      const d = new DOMParser().parseFromString(await r.text(), 'text/html');
      const t = (d.querySelector('title') || {}).textContent || '', md = (d.querySelector('meta[name="description"]') || {}).content || '';
      if (!t) { score -= 25; notes.push('بلا عنوان'); } else if (t.length < 25) { score -= 8; notes.push('العنوان قصير (' + t.length + ' حرف)'); } else if (t.length > 70) { score -= 6; notes.push('العنوان طويل (' + t.length + ' حرف)'); }
      if (!md) { score -= 20; notes.push('بلا وصف للبحث'); } else if (md.length < 70) { score -= 8; notes.push('الوصف قصير'); } else if (md.length > 170) { score -= 4; notes.push('الوصف طويل'); }
      const h1 = d.querySelectorAll('h1').length; if (h1 !== 1) { score -= 10; notes.push(h1 ? h1 + ' عناوين رئيسية (يجب أن يكون واحدًا)' : 'بلا عنوان رئيسي H1'); }
      if (!d.querySelector('link[rel="canonical"]')) { score -= 8; notes.push('بلا رابط أساسي (canonical)'); }
      if (!d.querySelector('meta[property="og:image"]')) { score -= 6; notes.push('بلا صورة للمشاركة'); }
      if (!d.querySelector('script[type="application/ld+json"]')) { score -= 6; notes.push('بلا بيانات منظّمة'); }
      if (!d.querySelector('link[hreflang]')) { score -= 4; notes.push('بلا ربط عربي/فرنسي'); }
      const imgs = [...d.querySelectorAll('img')], na = imgs.filter(i => !(i.getAttribute('alt') || '').trim()).length;
      if (na) { score -= Math.min(15, na * 2); notes.push(na + ' صورة بلا وصف'); }
      const words = (d.body ? d.body.textContent : '').trim().split(/\s+/).length; if (words < 150) { score -= 8; notes.push('نص قليل (' + words + ' كلمة)'); }
    } catch (e) { return { p, score: 0, notes: ['تعذّرت قراءة الصفحة'] }; }
    return { p, score: Math.max(0, score), notes };
  }
  LOAD.seo = renderSeo;

  // ================= المساحة والتكاليف =================
  async function renderCosts() {
    const el = $('view-costs'); el.innerHTML = '<div class="panel">جارٍ جلب الأرقام…</div>';
    const h = await fetchHealth(); const s = (h && h.stats) || null;
    let ai = null; try { ai = await api('/api/ai-post?stats=1'); } catch (e) {}
    const tot = s ? s.imgBytes + s.vidBytes : 0, free = 5e9;
    const est = Math.max(0, (tot - free) / 1e9) * 0.026;
    const hist = ((h && h.history) || []).filter(x => x.bytes).slice(0, 60).reverse(); const mx = Math.max(1, ...hist.map(x => x.bytes));
    el.innerHTML = `<div class="pro-kpis">
        <div class="pro-kpi"><span>حجم المخزن</span><b>${s ? gb(tot) : '—'}</b><small>${s ? nf(s.files) + ' ملف' : 'بعد أول فحص'}</small></div>
        <div class="pro-kpi"><span>الصور</span><b>${s ? mb(s.imgBytes) : '—'}</b><small>${s ? nf(s.images) + ' صورة' : ''}</small></div>
        <div class="pro-kpi"><span>الفيديوهات</span><b>${s ? mb(s.vidBytes) : '—'}</b><small>${s ? nf(s.videos) + ' فيديو' : ''}</small></div>
        <div class="pro-kpi"><span>تقدير كلفة المخزن</span><b>${s ? '$' + est.toFixed(2) : '—'}</b><small>شهريًا (أول 5 GB مجانية عادةً)</small></div>
        <div class="pro-kpi"><span>اقتراحات المنشورات بالذكاء</span><b>${ai && ai.ok ? '€' + Number(ai.eur || 0).toFixed(2) : '—'}</b><small>${ai && ai.ok ? nf(ai.n) + ' اقتراح هذا الشهر' : ''}</small></div>
      </div>
      <div class="panel"><h2>حجم المخزن مع الوقت</h2>${hist.length ? `<div class="pro-chart">${hist.map(x => `<div style="height:${x.bytes / mx * 100}%" data-t="${when(x.at)} — ${gb(x.bytes)}"></div>`).join('')}</div>` : '<p class="pro-note">يبدأ التسجيل مع الفحص التلقائي.</p>'}</div>
      <div class="panel"><h2>الكلفة الحقيقية والحدود</h2><p class="pro-note" style="margin:0">
        • <b>Google Cloud / Firebase</b> (المخزن وقاعدة البيانات): يُخصم من البطاقة 2324 كل شهر. الفاتورة الحقيقية: <a href="https://console.cloud.google.com/billing" target="_blank" rel="noopener">console.cloud.google.com/billing</a><br>
        • <b>Gemini</b> (العناوين والمنشورات بالذكاء): مسبق الدفع، وسقفه 5$ شهريًا — <a href="https://aistudio.google.com/usage" target="_blank" rel="noopener">aistudio.google.com/usage</a><br>
        • <b>Cloudflare Pages</b> (استضافة الموقع): مجاني.<br>
        • <b>GitHub</b> (النسخ الاحتياطية والفحص): مجاني.<br>
        التقدير أعلاه تقريبي من حجم الملفات — المرجع هو فاتورة Google.</p></div>`;
  }
  LOAD.costs = renderCosts;

  // ================= النسخ الاحتياطي =================
  async function allDocs() { const snap = await db.collection(FS_COLLECTION).get(); const o = {}; snap.forEach(d => { if (d.id !== 'admin_log') o[d.id] = d.data(); }); return o; }
  function download(obj, name) { const b = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  async function renderBackup() {
    const el = $('view-backup');
    el.innerHTML = `<div class="pro-grid2"><div class="panel"><h2>نسخة الآن</h2><p class="pro-note" style="margin:0 0 10px">تُحفظ كل الصور والفيديوهات والعناوين والأقسام في نسخة على GitHub (وتلقائيًا كل جمعة أيضًا).</p>
        <div class="pro-tools"><button class="btn" data-pro="bk-run">أنشئ نسخة الآن</button><button class="btn btn-ghost" data-pro="bk-dl">نزّل البيانات إلى جهازي</button></div><div id="bkNote" class="pro-note"></div></div>
      <div class="panel"><h2>استرجاع من ملف</h2><p class="pro-note" style="margin:0 0 10px">ملف النسخة اليومية الذي يُنزَّل تلقائيًا في مجلد التنزيلات (qaysar-alsham-backup…json) أو الذي نزّلته من هنا.</p>
        <input type="file" id="bkFile" accept=".json,application/json"></div></div>
      <div class="panel"><h2>النسخ المحفوظة</h2><div id="bkList" class="pro-note">جارٍ جلب القائمة…</div></div>`;
    $('bkFile').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); restoreFlow(fromFile(j), 'الملف ' + f.name); } catch (x) { toast('الملف ليس نسخة صالحة'); } e.target.value = ''; });
    try {
      const r = await fetch(RAW + '/status/backups.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' }); const cs = r.ok ? await r.json() : [];
      $('bkList').innerHTML = Array.isArray(cs) && cs.length ? cs.map(c => `<div class="pro-log"><span class="sp">${when(c.at)} <small>${ago(c.at)}</small></span><button class="btn btn-ghost btn-sm" data-pro="bk-restore" data-sha="${esc(c.sha)}">استرجع الموقع إلى هذه النسخة</button></div>`).join('') : 'تظهر القائمة بعد الفحص التلقائي القادم (كل 3 ساعات).';
    } catch (e) { $('bkList').textContent = 'تعذّر جلب القائمة.'; }
  }
  function fromFile(j) {
    if (j && j.type === 'qaysar-alsham-backup') return { items: j.items || [], videos: j.videos || [], faq: j.faq, reviews: j.reviews, settings: j.settings };
    if (j && j.main) return docsToState(j); // data.json أو ملف من «نزّل البيانات»
    if (j && j.docs) return docsToState(j.docs);
    throw new Error('bad');
  }
  function docsToState(d) {
    const its = [], vs = [], seen = new Set(), sv = new Set();
    Object.keys(d).sort().forEach(k => { if (k.startsWith('items_')) (d[k].items || []).forEach(x => { if (x && x.id && !seen.has(x.id)) { seen.add(x.id); its.push(x); } }); else if (k.startsWith('videos_')) (d[k].items || []).forEach(x => { if (x && x.id && !sv.has(x.id)) { sv.add(x.id); vs.push(x); } }); });
    return { items: its, videos: vs, faq: d.site_faq, reviews: d.site_reviews, settings: d.main && d.main.settings };
  }
  function modal(html) { const m = document.createElement('div'); m.className = 'pro-modal'; m.innerHTML = '<div role="dialog" aria-modal="true">' + html + '</div>'; document.body.appendChild(m); m.addEventListener('click', e => { if (e.target === m) m.remove(); }); return m; }
  function restoreFlow(st, label) {
    const m = modal(`<h3>استرجاع الموقع من ${esc(label)}</h3><p class="pro-note">النسخة فيها: <b>${nf(st.items.length)}</b> صورة و<b>${nf(st.videos.length)}</b> فيديو${st.settings ? '، والنصوص والإعدادات' : ''}${st.faq ? '، والأسئلة' : ''}${st.reviews ? '، والآراء' : ''}.<br>يحتوي الموقع الآن على: ${nf(I().length)} صورة و${nf(V().length)} فيديو.<br>قبل الاسترجاع تُنزَّل نسخة من الوضع الحالي إلى جهازك (احتياطًا).</p>
      <label class="pro-note">لتأكيد الاسترجاع اكتب: <b>استرجع</b><input id="rsOk" autocomplete="off"></label>
      <div class="pro-tools" style="justify-content:flex-end"><button class="btn btn-ghost" data-x>إلغاء</button><button class="btn btn-danger" id="rsGo" disabled>استرجع</button></div><div id="rsNote" class="pro-note"></div>`);
    m.querySelector('[data-x]').onclick = () => m.remove();
    const ok = m.querySelector('#rsOk'), btn = m.querySelector('#rsGo'); ok.focus();
    ok.addEventListener('input', () => { btn.disabled = ok.value.trim() !== 'استرجع'; });
    btn.onclick = async () => {
      btn.disabled = true; const note = m.querySelector('#rsNote');
      try {
        note.textContent = 'جارٍ تنزيل نسخة من الوضع الحالي…'; download({ docs: await allDocs(), exportedAt: new Date().toISOString() }, 'qaysar-before-restore-' + ymd(new Date()) + '.json');
        note.textContent = 'جارٍ الاسترجاع…'; await writeState(st);
        note.textContent = '✓ عاد الموقع إلى النسخة. تتحدّث صفحات الأقسام خلال دقائق.'; toast('✓ استُرجع الموقع'); requestSiteRebuild(); setTimeout(() => m.remove(), 2500);
      } catch (e) { console.error(e); note.textContent = 'تعذّر التنفيذ: ' + (e.message || e) + ' — لم يتغيّر إلا ما كُتب. النسخة الاحتياطية للوضع القديم في مجلد التنزيلات.'; }
    };
  }
  async function writeState(st) {
    const chunks = (arr) => { const out = [[]]; let sz = 2; arr.forEach(x => { const b = JSON.stringify(x).length + 1; if (sz + b > 800000 && out[out.length - 1].length) { out.push([]); sz = 2; } out[out.length - 1].push(x); sz += b; }); return out; };
    const snap = await db.collection(FS_COLLECTION).get(); const old = snap.docs.map(d => d.id);
    const ic = chunks(st.items), vc = chunks(st.videos);
    for (let i = 0; i < ic.length; i++) await db.collection(FS_COLLECTION).doc('items_' + i).set({ items: ic[i] });
    for (let i = 0; i < vc.length; i++) await db.collection(FS_COLLECTION).doc('videos_' + i).set({ items: vc[i] });
    for (const id of old) { const m = /^(items|videos)_(\d+)$/.exec(id); if (m && (m[1] === 'items' ? +m[2] >= ic.length : +m[2] >= vc.length)) await db.collection(FS_COLLECTION).doc(id).delete(); else if (/^(items|videos)_/.test(id) && !m) await db.collection(FS_COLLECTION).doc(id).delete(); }
    if (st.faq) await db.collection(FS_COLLECTION).doc('site_faq').set(st.faq);
    if (st.reviews) await db.collection(FS_COLLECTION).doc('site_reviews').set(st.reviews);
    if (st.settings) await db.collection(FS_COLLECTION).doc('main').set({ settings: st.settings }, { merge: true });
  }
  LOAD.backup = renderBackup;

  // ================= سجل التغييرات + تراجع =================
  const LOG_DOC = 'admin_log', LOG_MAX = 650000;
  const DESC_F = { title: 'العنوان', category: 'القسم', price: 'السعر', size: 'القياس', color: 'اللون', type: 'النوع', grp: 'الضم بموديل', gi: 'ترتيب صور الموديل', order: 'الترتيب', cover: 'صورة القسم', img: 'الصورة', aiAltAr: 'الوصف' };
  function describe(before, map, isVid) {
    const ids = Object.keys(map); const del = ids.filter(id => map[id] === null).length; const f = new Set();
    ids.forEach(id => { const a = before[id] || {}, b = map[id]; if (!b) return; Object.keys(DESC_F).forEach(k => { if (JSON.stringify(a[k]) !== JSON.stringify(b[k]) && (k in b)) f.add(DESC_F[k]); }); });
    const what = isVid ? 'فيديو' : 'صورة';
    if (del && del === ids.length) return 'حذف ' + del + ' ' + what;
    return 'تعديل ' + ids.length + ' ' + what + (f.size ? ' (' + [...f].slice(0, 4).join('، ') + ')' : '') + (del ? ' وحذف ' + del : '');
  }
  function cloudItem(id, isVid) { const cache = isVid ? (typeof videoChunkCache !== 'undefined' ? videoChunkCache : {}) : (typeof chunkCache !== 'undefined' ? chunkCache : {}); for (const c of Object.keys(cache)) { const x = (cache[c] || []).find(y => y && y.id === id); if (x) return JSON.parse(JSON.stringify(x)); } return null; }
  let logQ = Promise.resolve();
  function record(map, isVid) {
    try {
      const before = {}; Object.keys(map).forEach(id => before[id] = cloudItem(id, isVid));
      const entry = { at: Date.now(), by: (user() || {}).email || '', vid: !!isVid, sum: describe(before, map, isVid), n: Object.keys(map).length, before };
      logQ = logQ.then(async () => {
        const ref = db.collection(FS_COLLECTION).doc(LOG_DOC); const d = await ref.get(); let es = (d.exists && d.data().entries) || [];
        let e2 = entry; if (JSON.stringify(entry).length > LOG_MAX) e2 = { ...entry, before: null, big: true };
        es = [e2, ...es].slice(0, 60); while (es.length > 1 && JSON.stringify(es).length > LOG_MAX) { const i = es.map(x => !!x.before).lastIndexOf(true); if (i > 0) es[i] = { ...es[i], before: null, big: true }; else es.pop(); }
        await ref.set({ entries: es });
      }).catch(e => console.warn('log', e));
    } catch (e) { console.warn(e); }
  }
  if (typeof saveItemsBatch === 'function') { const o = saveItemsBatch; window.saveItemsBatch = saveItemsBatch = async function (map) { if (!window.__proNoLog) record(map, false); return o.apply(this, arguments); }; }
  if (typeof saveFresh === 'function') { const o = saveFresh; window.saveFresh = saveFresh = async function (map, prefix) { if (!window.__proNoLog) record(map, prefix === VCHUNK_PREFIX); return o.apply(this, arguments); }; }
  async function undoEntry(i) {
    const ref = db.collection(FS_COLLECTION).doc(LOG_DOC); const d = await ref.get(); const es = (d.exists && d.data().entries) || []; const e = es[i];
    if (!e || !e.before || e.undone) return toast('لا يمكن التراجع عن هذا التعديل');
    const prefix = e.vid ? VCHUNK_PREFIX : CHUNK_PREFIX; const snap = await db.collection(FS_COLLECTION).get();
    const docs = snap.docs.filter(x => x.id.startsWith(prefix)).map(x => ({ id: x.id, items: (x.data().items || []).slice() }));
    if (!docs.length) docs.push({ id: prefix + '0', items: [] });
    const touched = new Set();
    Object.entries(e.before).forEach(([id, old]) => {
      let found = false;
      docs.forEach(c => { const k = c.items.findIndex(x => x && x.id === id); if (k >= 0) { found = true; touched.add(c.id); if (old) c.items[k] = old; else c.items.splice(k, 1); } });
      if (!found && old) { const c = docs.reduce((a, b) => JSON.stringify(a.items).length <= JSON.stringify(b.items).length ? a : b); c.items.push(old); touched.add(c.id); }
    });
    for (const c of docs) if (touched.has(c.id)) await db.collection(FS_COLLECTION).doc(c.id).set({ items: c.items });
    es[i] = { ...e, undone: Date.now() }; await ref.set({ entries: es });
    toast('↩ عاد كما كان'); requestSiteRebuild(); renderLog();
  }
  async function renderLog() {
    const el = $('view-log'); el.innerHTML = '<div class="panel">جارٍ جلب السجل…</div>';
    let es = []; try { const d = await db.collection(FS_COLLECTION).doc(LOG_DOC).get(); es = (d.exists && d.data().entries) || []; } catch (e) {}
    el.innerHTML = `<div class="panel"><h2>آخر التعديلات</h2>${es.length ? es.map((e, i) => `<div class="pro-log${e.undone ? ' undone' : ''}"><span class="sp">${esc(e.sum)}${e.undone ? ' — <b>أُلغي</b>' : ''}</span><small>${when(new Date(e.at).toISOString())}</small>${e.before && !e.undone ? `<button class="btn btn-ghost btn-sm" data-pro="undo" data-i="${i}">تراجع</button>` : (e.big ? '<small>أكبر من أن يُتراجع عنه</small>' : '')}</div>`).join('') : '<p class="pro-note">لا توجد تعديلات مسجّلة بعد — كل تعديل قادم على الصور والفيديوهات يظهر هنا.</p>'}
      <p class="pro-note">التراجع يعيد الصور التي تغيّرت بهذا التعديل إلى حالتها السابقة. تبقى آخر 60 تعديلًا محفوظة.</p></div>`;
  }
  LOAD.log = renderLog;

  // ================= الأزرار =================
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-pro]'); if (!b) return;
    const a = b.dataset.pro;
    if (a === 'go-health') go('health');
    else if (a === 'hc-run') runHealthNow(b);
    else if (a === 'repair') repairFromBackup(b);
    else if (a === 'days') { statDays = +b.dataset.d; renderStats(); }
    else if (a === 'mflag') { MS.f = b.dataset.f; document.querySelectorAll('#mFlags .pro-chip').forEach(c => c.classList.toggle('on', c === b)); paintModels(); }
    else if (a === 'mv') { e.stopPropagation(); reorder(b.dataset.id, null, +b.dataset.d); }
    else if (a === 'model') { if (e.target.closest('[data-pro="mv"]')) return; openModel(b.dataset.id); }
    else if (a === 'close') closeDrawer();
    else if (a === 'mcover') { await setAlbumCover(b.dataset.id); openModel(b.dataset.id); paintModels(); }
    else if (a === 'msave') saveModel(b.dataset.id);
    else if (a === 'edit') { closeDrawer(); if (typeof openEditItem === 'function') openEditItem(b.dataset.id); }
    else if (a === 'goto') { const [v, f] = b.dataset.v.split(':'); if (f) MS.f = f; go(v); }
    else if (a === 'undo') { b.disabled = true; undoEntry(+b.dataset.i).catch(x => { toast('تعذّر التراجع'); console.error(x); b.disabled = false; }); }
    else if (a === 'bk-run') { b.disabled = true; const d = await api('/api/gh-run', { wf: 'backup' }).catch(() => ({})); $('bkNote').textContent = d.ok ? '⏳ جارٍ إنشاء النسخة على GitHub — تظهر في القائمة بعد الفحص القادم.' : d.code === 'no_token' ? 'يحتاج هذا الزر إلى مفتاح GitHub (GH_TOKEN) في Cloudflare. النسخة التلقائية كل جمعة تعمل بشكل طبيعي، ويمكنك الضغط على «نزّل البيانات إلى جهازي».' : 'تعذّر بدء النسخة الآن.'; setTimeout(() => b.disabled = false, 60000); }
    else if (a === 'bk-dl') { b.disabled = true; try { download({ docs: await allDocs(), exportedAt: new Date().toISOString() }, 'qaysar-alsham-data-' + ymd(new Date()) + '.json'); toast('✓ نُزِّل الملف'); } catch (x) { toast('تعذّر التنفيذ'); } b.disabled = false; }
    else if (a === 'bk-restore') { b.disabled = true; try { const j = await (await fetch(RAW + '/' + b.dataset.sha + '/data.json')).json(); restoreFlow(docsToState(j), 'نسخة ' + b.closest('.pro-log').querySelector('.sp').firstChild.textContent.trim()); } catch (x) { toast('تعذّرت قراءة النسخة'); } b.disabled = false; }
  });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pro-m')) { e.preventDefault(); openModel(e.target.dataset.id); } });

  // ================= البداية =================
  fetchHealth().then(paintStrip);
  setInterval(() => fetchHealth().then(paintStrip), 15 * 60000);
  const h = (location.hash || '').slice(1); if (VIEWS[h]) setTimeout(() => go(h), 300);
})();
