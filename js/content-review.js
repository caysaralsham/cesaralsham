/* مراجعة المحتوى: بطاقة لكل عمل فيه مشكلة (عنوان، وصف، صورة، فيديو) مع نص مقترح وتعديل سريع.
   يعمل فوق admin-works.html ويستعمل متغيراتها: db, items, videos, groupWorks, saveFresh, toast, TT. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const half = s => { const p = String(s || '').replace(/\*\*/g, '').split('|').map(x => x.trim()); return [p[0] || '', p.slice(1).join(' | ')]; };
  const NUM_AR = /\s*—\s*(موديل|عمل)\s*[0-9٠-٩]+/g, NUM_FR = /\s*—\s*(mod[eè]le|réalisation)\s*[0-9]+/gi;
  const bare = t => { const [a, f] = half(t); return [a.replace(NUM_AR, '').trim(), f.replace(NUM_FR, '').trim()]; };
  const PHRASES = [['حسب الطلب', 'sur mesure'], ['بنحت CNC', 'sculpté en CNC'], ['تركيب في كل الولايات', 'pose dans toutes les wilayas'], ['رخام طبيعي', 'marbre naturel']];
  const KINDS = [['all','الكل'],['title','العناوين'],['desc','الوصف'],['img','الصور'],['video','الفيديو']];
  const S = {kind:'all', list:[], i:0, skip:new Set(), ok:new Set(), undo:[], scan:{}, scanning:false, busy:false, el:null, sugg:0, sel:new Set()};

  // ---------- الفحص ----------
  function units() {
    const out = groupWorks(items.filter(x => ((x.category || '').trim() || x.img) && !hiddenMap[x.id])).map(w => ({id:w.it.id, it:w.it, pics:w.pics, video:false}));
    return out.concat(videos.map(v => ({id:v.id, it:v, pics:[v], video:true})));
  }
  function problems(u, dup) {
    const it = u.it, p = [], [a, f] = bare(it.title), add = (k, t) => p.push({k, t});
    const vk = u.video ? 'video' : null;
    if (!a) add(vk || 'title', 'العنوان فارغ'); else if (a.length < 12) add(vk || 'title', 'العنوان قصير جدًا');
    if (a && !f) add(vk || 'title', 'العنوان بلا فرنسية');
    if (!(it.category || '').trim()) add(vk || 'img', 'بلا قسم');
    if (u.video) {
      if (!it.poster) add('video', 'الفيديو بلا غلاف');
    } else {
      const d = String(it.aiAltAr || '').trim();
      if (!d) add('desc', 'الوصف فارغ'); else if (dup.get(d) > 1) add('desc', 'الوصف مكرر في ' + dup.get(d) + ' أعمال');
      if (d && !String(it.aiAltFr || '').trim()) add('desc', 'الوصف بلا فرنسية');
      if (it.aiKindOk === false) add('img', 'قد تكون في غير قسمها');
    }
    u.pics.forEach(x => (S.scan[x.id] || []).forEach(t => { if (!p.some(q => q.t === t)) add(u.video ? 'video' : 'img', t); }));
    return p;
  }
  function compute() {
    const us = units(), dup = new Map();
    us.forEach(u => { const d = String(u.it.aiAltAr || '').trim(); if (!u.video && d) dup.set(d, (dup.get(d) || 0) + 1); });
    return us.map(u => Object.assign(u, {p: problems(u, dup)})).filter(u => u.p.length && !S.ok.has(u.id));
  }
  const inKind = (u, k) => k === 'all' || u.p.some(q => q.k === k);
  function refresh(keep) {
    const cur = keep && S.list[S.i] && S.list[S.i].id;
    S.all = compute();
    S.list = S.all.filter(u => inKind(u, S.kind) && !S.skip.has(u.id));
    const at = cur ? S.list.findIndex(u => u.id === cur) : -1;
    S.i = at >= 0 ? at : Math.min(S.i, Math.max(0, S.list.length - 1));
    paint();
  }

  // ---------- النصوص المقترحة ----------
  function suggestions(u) {
    const it = u.it, [cAr, cFr] = half(it.category), [a, f] = bare(it.title);
    const fr = cFr ? cFr.charAt(0).toUpperCase() + cFr.slice(1) : 'Réalisation en marbre';
    const det = [it.aiStoneAr, it.aiColorAr].filter(Boolean).join(' '), detF = [it.aiStoneFr, it.aiColorFr].filter(Boolean).join(' ');
    const base = (cAr && cAr !== 'منوع' && cAr !== 'أعمال مميزة') ? cAr : 'عمل من الرخام والحجر';
    const titles = [];
    if (it.aiDescAr) titles.push([base + ' ' + it.aiDescAr, fr + ' ' + (it.aiDescFr || '')]);
    if (a && !f) titles.push([a, fr + ' sur mesure']);
    const hasM = /رخام|حجر/.test(base), hasF = /marbre|pierre/i.test(fr);
    titles.push([base + (det && !hasM ? ' من ' + det : hasM ? ' بتشطيب فاخر' : ' من الرخام الطبيعي'), fr + (detF && !hasF ? ' en ' + detF : hasF ? ' de finition luxueuse' : ' en marbre naturel')]);
    titles.push([base + ' بتصميم حسب الطلب', fr + ' sur mesure']);
    titles.push([base + ' بتشطيب دقيق', fr + ' à finition soignée']);
    const nm = t => t[0].trim(), nmF = t => t[1].trim();
    return titles.map(t => ({ t: [nm(t), nmF(t)],
      d: [nm(t) + '، من أعمال قيصر الشام للحجر والرخام في دالي إبراهيم.', nmF(t) + ', réalisation Qaysar Alsham à Dely Ibrahim.'] }));
  }

  // ---------- الحفظ والتراجع ----------
  async function write(map, video) {
    if (!Object.keys(map).length) return;
    const n = await saveFresh(map, video ? VCHUNK_PREFIX : CHUNK_PREFIX);
    if (!n) throw new Error('لم يُعثر على العمل في السحابة');
    const list = video ? videos : items;
    list.forEach(x => { if (map[x.id]) Object.assign(x, map[x.id]); });
    if (video) { if (typeof renderVideosTable === 'function') renderVideosTable(); } else renderItemsTable();
  }
  function change(u, v) {
    const map = {}, [oa, of] = half(u.it.title);
    const na = (oa.match(NUM_AR) || [''])[0], nf = (of.match(NUM_FR) || [''])[0];
    const nNum = (na.match(/[0-9]+/) || [''])[0];
    const sfxA = na || (u.it.mn ? ' — موديل ' + u.it.mn : ''), sfxF = nf || (nNum || u.it.mn ? ' — ' + (u.video ? 'réalisation ' : 'modèle ') + (nNum || u.it.mn) : '');
    const title = v.ta ? (v.tf ? v.ta + sfxA + ' | ' + v.tf + sfxF : v.ta + sfxA) : u.it.title || '';
    u.pics.forEach(x => {
      const c = {};
      if (title !== (x.title || '')) { c.title = title; c.oldTitle = x.oldTitle || x.title || ''; }
      if (!u.video) {
        const main = x.id === u.id;
        if ((main || !x.aiAltAr) && v.da !== (x.aiAltAr || '')) c.aiAltAr = v.da;
        if ((main || !x.aiAltFr) && v.df !== (x.aiAltFr || '')) c.aiAltFr = v.df;
        if (v.cat && v.cat !== x.category) c.category = v.cat;
        if (v.cat && x.aiKindOk === false) c.aiKindOk = true;
      } else if (v.cat && v.cat !== x.category) c.category = v.cat;
      if (Object.keys(c).length) { c.manualText = true; map[x.id] = c; }
    });
    return map;
  }
  function before(map, video) {
    const old = {}, list = video ? videos : items;
    Object.keys(map).forEach(id => { const x = list.find(y => y.id === id); old[id] = {}; Object.keys(map[id]).forEach(k => { old[id][k] = x[k] === undefined ? (k === 'manualText' ? false : k === 'aiKindOk' ? null : '') : x[k]; }); });
    return old;
  }
  async function guard(fn) {
    if (S.busy) return; S.busy = true; S.el.classList.add('busy');
    try { await fn(); } catch (e) { console.error(e); toast('تعذّر التنفيذ: ' + (e.message || e)); }
    finally { S.busy = false; S.el.classList.remove('busy'); }
  }
  const okRef = () => db.collection(FS_COLLECTION).doc('review_ok');

  // ---------- الإجراءات ----------
  const val = id => { const e = S.el.querySelector('#' + id); return e ? e.value.trim() : ''; };
  async function approve() {
    const u = S.list[S.i]; if (!u) return;
    const map = change(u, {ta:val('rvTa'), tf:val('rvTf'), da:val('rvDa'), df:val('rvDf'), cat:val('rvCat')});
    await guard(async () => {
      if (Object.keys(map).length) { const old = before(map, u.video); await write(map, u.video); S.undo.push({map:old, video:u.video}); toast('✓ حُفظ'); }
      else toast('لا يوجد تغيير');
      S.skip.add(u.id); S.sugg = 0; refresh();
    });
  }
  async function undo() {
    const last = S.undo.pop(); if (!last) return;
    if (last.hide) return guard(async () => { await unhide(last.hide); S.skip.clear(); toast('✓ عادت إلى الموقع'); refresh(); });
    await guard(async () => { await write(last.map, last.video); Object.keys(last.map).forEach(id => { S.skip.delete(id); }); S.skip.clear(); toast('✓ تراجعت عن آخر تعديل'); refresh(); });
  }
  async function markOk() {
    const u = S.list[S.i]; if (!u) return;
    await guard(async () => { await okRef().set({ids: firebase.firestore.FieldValue.arrayUnion(u.id)}, {merge:true}); S.ok.add(u.id); refresh(); });
  }
  function fill(sg, which) {
    const set = (id, v) => { const e = S.el.querySelector('#' + id); if (e) e.value = v; };
    if (which !== 'd') { set('rvTa', sg.t[0]); set('rvTf', sg.t[1]); }
    if (which !== 't') { set('rvDa', sg.d[0]); set('rvDf', sg.d[1]); }
  }
  // يملأ الحقول الناقصة أو المكررة فقط، ولا يمسّ الموجود السليم
  function autofill(u, sg) {
    const [a, f] = bare(u.it.title), has = t => u.p.some(q => q.t.indexOf(t) === 0);
    const v = {ta:a, tf:f, da:String(u.it.aiAltAr || ''), df:String(u.it.aiAltFr || ''), cat:u.it.category || ''};
    if (!a || has('العنوان قصير')) { v.ta = sg.t[0]; v.tf = sg.t[1]; } else if (!f) v.tf = sg.t[1];
    if (!u.video) { if (!v.da || has('الوصف مكرر')) { v.da = sg.d[0]; v.df = sg.d[1]; } else if (!v.df) v.df = sg.d[1]; }
    return v;
  }
  // النواقص البسيطة: فرنسية العنوان الناقصة، والوصف الفارغ
  function bulkPlan() {
    return S.all.filter(u => inKind(u, S.kind)).map(u => {
      const [a, f] = bare(u.it.title), sg = suggestions(u);
      const own = sg.find(x => x.t[0] === a) || sg[0];
      const v = {ta:a, tf:f, da:String(u.it.aiAltAr || ''), df:String(u.it.aiAltFr || ''), cat:''};
      if (a && !f) v.tf = own.t[1];
      if (!u.video && a && !v.da) { v.da = a + '، من أعمال قيصر الشام للحجر والرخام في دالي إبراهيم.'; v.df = (v.tf || own.t[1]) + ', réalisation Qaysar Alsham à Dely Ibrahim.'; }
      const changed = v.tf !== f || (!u.video && v.da !== String(u.it.aiAltAr || ''));
      return changed ? {u, v} : null;
    }).filter(Boolean);
  }
  async function bulkApply() {
    const plan = bulkPlan();
    await guard(async () => {
      for (const video of [false, true]) {
        const map = {}; plan.filter(x => x.u.video === video).forEach(x => Object.assign(map, change(x.u, x.v)));
        if (Object.keys(map).length) { const old = before(map, video); await write(map, video); S.undo.push({map:old, video}); }
      }
      toast('✓ أُكملت نواقص ' + plan.length + ' عمل'); S.preview = false; refresh();
    });
  }
  async function fromImage() {
    const u = S.list[S.i]; if (!u || !window.aiAnalyze) return;
    await guard(async () => {
      toast('جارٍ تحليل الصورة...');
      const d = await window.aiAnalyze(u.it), tmp = Object.assign({}, u.it, d);
      const sg = suggestions({it:tmp})[0];
      if (d.aiAltAr) sg.d = [d.aiAltAr, d.aiAltFr || sg.d[1]];
      if (S.list[S.i] === u) fill(sg);
    });
  }

  // ---------- الحذف والإخفاء ----------
  const modelOf = u => u.it.mn ? 'موديل ' + u.it.mn : (half(u.it.title)[0].match(/(موديل|عمل)\s*[0-9]+/) || [''])[0];
  const picked = u => u.pics.filter(x => S.sel.has(x.id));
  const what = (u, list) => (u.video ? 'هذا الفيديو' : u.pics.length === 1 ? 'هذه الصورة' : list.length === u.pics.length ? 'العمل كله (عدد الصور: ' + list.length + ')' : 'الصور المحددة (عددها: ' + list.length + ')') + (modelOf(u) ? '، ' + modelOf(u) : '');
  const hiddenRef = () => db.collection(FS_COLLECTION).doc('site_hidden');
  // لا يبقى في «تراجع» ما يشير إلى عنصر محذوف
  function forget(ids) {
    S.undo.forEach(u => ids.forEach(id => { if (u.map) delete u.map[id]; if (u.hide) u.hide = u.hide.filter(x => x !== id); }));
    S.undo = S.undo.filter(u => u.hide ? u.hide.length : Object.keys(u.map).length);
  }
  async function remove(all) {
    const u = S.list[S.i]; if (!u) return;
    const list = all || u.pics.length === 1 ? u.pics : picked(u);
    if (!list.length) return toast('اضغط على الصور التي تريد حذفها أولًا');
    if (!confirm('حذف ' + what(u, list) + ' نهائيًا؟ لا يمكن استرجاعه.')) return;
    const ids = list.map(x => x.id);
    await guard(async () => {
      if (u.video) {
        const t = u.it;
        if (await removeVideoCloud(t.id) < 0) return;
        videos = videos.filter(v => v.id !== t.id);
        renderVideosTable(); forget(ids); refresh(true);
        // نسجّل المحذوف حتى لا يعيده النشر التلقائي إلى الموقع
        try { if (t.url) await db.collection(FS_COLLECTION).doc('site_videos_deleted').set({keys: firebase.firestore.FieldValue.arrayUnion(videoKey(t.url))}, {merge:true}); }
        catch (e) { console.error(e); return toast('⚠️ حُذف الفيديو، لكن قد يعيده النشر التلقائي إلى الموقع'); }
        try { if (t.ext) await storage.ref('gallery/' + t.id + '.' + t.ext).delete(); } catch (e) {}
        return toast('تم الحذف ✓');
      }
      ids.forEach(id => pendingDel.add(id));
      try {
        if (await removeIdsCloud(ids, CHUNK_PREFIX) < 0) return toast('⚠️ تعذر الحذف من السحابة — تأكد من الإنترنت وحاول مرة أخرى');
        items = items.filter(x => !ids.includes(x.id));
        ids.forEach(id => { selected.delete(id); S.sel.delete(id); });
        renderItemsTable(); forget(ids); refresh(true);
        for (const x of list) {
          await safeDelFile('gallery/' + x.id + '.jpg');
          for (const url of [x.img, x.oldImg]) if (url && /firebasestorage/.test(url)) await safeDelFile(url);
        }
        toast('تم الحذف ✓');
      } finally { ids.forEach(id => pendingDel.delete(id)); }
    });
  }
  async function hide() {
    const u = S.list[S.i]; if (!u || u.video) return;
    const sel = picked(u), list = sel.length ? sel : u.pics, ids = list.map(x => x.id);
    if (!confirm('إخفاء ' + what(u, list) + ' من الموقع؟ تستطيع إظهارها لاحقًا.')) return;
    await guard(async () => {
      const add = list.map(x => ({id:x.id, img:x.img || '', title:x.title || '', at:Date.now()}));
      await db.runTransaction(async t => { const d = await t.get(hiddenRef()); const arr = ((d.exists && d.data().items) || []).filter(x => x && !ids.includes(x.id)); t.set(hiddenRef(), {items: arr.concat(add)}); });
      add.forEach(x => { hiddenMap[x.id] = x; });
      S.undo.push({hide:ids}); S.sel.clear(); renderItemsTable(); refresh(true); toast('✓ أُخفيت من الموقع');
    });
  }
  async function unhide(ids) {
    await db.runTransaction(async t => { const d = await t.get(hiddenRef()); const arr = (d.exists && d.data().items) || []; t.set(hiddenRef(), {items: arr.filter(x => x && !ids.includes(x.id))}); });
    ids.forEach(id => delete hiddenMap[id]); renderItemsTable();
  }

  // ---------- فحص الملفات (يفتح كل صورة وفيديو) ----------
  const loadImg = src => new Promise(res => { const im = new Image(), t = setTimeout(() => res(null), 25000); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = src; });
  const loadVid = src => new Promise(res => { const v = document.createElement('video'), t = setTimeout(() => done(false), 20000); const done = ok => { clearTimeout(t); v.removeAttribute('src'); v.load(); res(ok); }; v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => done(true); v.onerror = () => done(false); v.src = src; });
  function hash(im) {
    const c = document.createElement('canvas'); c.width = 17; c.height = 16; const x = c.getContext('2d', {willReadFrequently:true}); x.drawImage(im, 0, 0, 17, 16);
    const d = x.getImageData(0, 0, 17, 16).data, g = i => d[i*4]*3 + d[i*4+1]*6 + d[i*4+2]; let h = '';
    for (let y = 0; y < 16; y++) for (let k = 0; k < 16; k++) h += g(y*17+k) > g(y*17+k+1) ? '1' : '0';
    return h;
  }
  async function scan() {
    if (S.scanning) { S.scanning = false; return; }
    S.scanning = true; S.scan = {}; const hashes = new Map();
    const all = items.filter(x => x.img).map(x => ({x, v:false})).concat(videos.filter(x => x.url).map(x => ({x, v:true})));
    let n = 0; const note = t => { const e = S.el.querySelector('#rvScanNote'); if (e) e.textContent = t; };
    const flag = (id, t) => (S.scan[id] = S.scan[id] || []).push(t);
    const one = async ({x, v}) => {
      if (v) { if (!(await loadVid(x.url))) flag(x.id, 'الفيديو لا يعمل'); }
      else {
        const im = await loadImg('/img-proxy?u=' + encodeURIComponent(x.img));
        if (!im) flag(x.id, 'الصورة لا تفتح');
        else {
          if (Math.max(im.naturalWidth, im.naturalHeight) < 700) flag(x.id, 'الصورة ضعيفة الدقة');
          try { const h = hash(im); (hashes.get(h) || hashes.set(h, []).get(h)).push(x.id); } catch (e) {}
        }
      }
      note('جارٍ الفحص ' + (++n) + ' من ' + all.length);
    };
    let q = 0; await Promise.all(Array.from({length:5}, async () => { while (q < all.length && S.scanning) await one(all[q++]); }));
    hashes.forEach(ids => { if (ids.length > 1) ids.forEach(id => flag(id, 'صورة مكررة')); });
    const stopped = !S.scanning; S.scanning = false; refresh(true);
    toast(stopped ? 'أُوقف الفحص' : '✓ انتهى فحص الملفات');
  }

  // ---------- العرض ----------
  const css = document.createElement('style');
  css.textContent = `
  .tab[data-view="review"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9'/%3E%3C/svg%3E")}
  .rv{max-width:620px;margin:0 auto}.rv.busy{opacity:.6;pointer-events:none}
  .rv-bar{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px}.rv-bar button{flex:none}
  .rv-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;font-size:13px;color:var(--text-dim)}.rv-top b{font-size:26px;color:var(--ink);font-variant-numeric:tabular-nums;margin-inline-end:6px}
  .rv-card{background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden}
  .rv-media{background:#221a12;display:flex;justify-content:center;position:relative}.rv-media img,.rv-media video{max-width:100%;height:min(38vh,340px);object-fit:contain;display:block}
  .rv-body{padding:12px 14px;display:flex;flex-direction:column;gap:10px}
  .rv-tags{display:flex;flex-wrap:wrap;gap:6px}.rv-tags span{background:#FBF0DC;color:#7A4B08;border-radius:6px;padding:3px 9px;font-size:12.5px;font-weight:700;white-space:nowrap}
  .rv label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:var(--text-dim)}
  .rv textarea,.rv input,.rv select{font:inherit;font-size:16px;color:var(--ink);border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;width:100%;box-sizing:border-box;background:#fff;resize:vertical}
  .rv textarea:focus,.rv input:focus,.rv select:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px rgba(154,106,58,.18)}
  .rv-sugg{background:var(--cream-2);border-radius:12px;padding:10px 12px;font-size:13.5px;line-height:1.8}.rv-sugg div[dir=ltr]{color:var(--text-dim);text-align:left}
  .rv-row{display:flex;gap:6px;flex-wrap:wrap}
  .rv .pro-chip[data-danger]{color:#8f1d1d;border-color:#d9a3a3;background:#fdf1f1}.rv .pro-chip:disabled{opacity:.45}
  .rv-hint{font-size:12px;color:var(--text-dim);margin-bottom:4px}
  .rv-thumbs{display:flex;gap:6px;overflow-x:auto;padding:2px}.rv-thumbs button{flex:none;width:64px;height:64px;padding:0;border:3px solid transparent;border-radius:10px;overflow:hidden;background:var(--cream-2);cursor:pointer}
  .rv-thumbs button[aria-pressed="true"]{border-color:#8f1d1d}.rv-thumbs img{width:100%;height:100%;object-fit:cover;display:block}
  .rv-act{position:sticky;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 14px calc(10px + env(safe-area-inset-bottom));display:grid;grid-template-columns:2fr 1fr 1fr;gap:8px}
  .rv-act .btn,.rv-act .pro-chip{justify-content:center;min-height:44px}
  .rv-empty{text-align:center;padding:40px 16px;line-height:2}.rv-list{max-height:52vh;overflow:auto;font-size:13px;line-height:1.8}.rv-list div{border-bottom:1px solid var(--line);padding:8px 0}`;
  document.head.appendChild(css);

  const chip = (a, t, on, extra) => `<button type="button" class="pro-chip${on ? ' on' : ''}" data-rv="${a}"${extra || ''}>${t}</button>`;
  const catOptions = (cur) => { const cats = [...new Set(items.concat(videos).map(x => (x.category || '').trim()).filter(Boolean))];
    return (cur ? '' : '<option value="">اختر القسم</option>') + cats.map(c => `<option value="${esc(c)}"${c === cur ? ' selected' : ''}>${esc(half(c)[0])}</option>`).join(''); };
  function card(u) {
    const it = u.it, v = autofill(u, suggestions(u)[0]), sg = suggestions(u)[S.sugg % suggestions(u).length];
    const media = u.video ? `<video src="${esc(it.url)}" poster="${esc(it.poster || '')}" controls playsinline preload="metadata"></video>` : `<img src="${esc(it.img)}" alt="">`;
    const [a] = bare(it.title), num = it.mn ? 'موديل ' + it.mn : (half(it.title)[0].match(/(موديل|عمل)\s*[0-9]+/) || [''])[0];
    const many = u.pics.length > 1;
    const n = picked(u).length;
    const thumbs = many ? `<div><div class="rv-hint">اضغط على الصور لتحديدها</div><div class="rv-thumbs">${u.pics.map((x, i) => `<button type="button" data-rv="pick" data-id="${esc(x.id)}" aria-pressed="${S.sel.has(x.id)}" aria-label="صورة ${i + 1}"><img src="${esc(x.img)}" alt="" loading="lazy"></button>`).join('')}</div></div>` : '';
    const del = `<div class="rv-row">${many ? chip('del', n ? 'حذف المحددة (' + n + ')' : 'حذف المحددة', false, ' data-danger' + (n ? '' : ' disabled')) + chip('delall', 'حذف العمل كله', false, ' data-danger') : chip('del', 'حذف', false, ' data-danger')}${u.video ? '' : chip('hide', n ? 'إخفاء المحددة من الموقع' : 'إخفاء من الموقع')}</div>`;
    return `<div class="rv-card"><div class="rv-media">${media}</div><div class="rv-body">${thumbs}${del}
      <div class="rv-tags">${u.p.map(q => `<span>${esc(q.t)}</span>`).join('')}</div>
      <div style="font-size:12.5px;color:var(--text-dim)">${esc(half(it.category)[0] || 'بلا قسم')}${num ? '، ' + esc(num) : ''}${u.pics.length > 1 ? '، عدد الصور: ' + u.pics.length : ''}</div>
      <div class="rv-sugg"><strong>نص مقترح</strong><div>${esc(sg.t[0])}</div><div dir="ltr">${esc(sg.t[1])}</div>
        <div class="rv-row" style="margin-top:6px">${chip('use','استعمله')}${chip('next','اقتراح آخر')}${!u.video && window.aiAnalyze ? chip('ai','اقتراح من الصورة') : ''}</div></div>
      <label>العنوان بالعربية<input id="rvTa" value="${esc(v.ta)}"></label>
      <label>العنوان بالفرنسية<input id="rvTf" dir="ltr" value="${esc(v.tf)}"></label>
      ${u.video ? '' : `<label>الوصف بالعربية<textarea id="rvDa" rows="3">${esc(v.da)}</textarea></label>
      <label>الوصف بالفرنسية<textarea id="rvDf" rows="3" dir="ltr">${esc(v.df)}</textarea></label>
      <div class="rv-row">${PHRASES.map((p, i) => chip('ph', '+ ' + p[0], false, ` data-i="${i}"`)).join('')}</div>`}
      <label>القسم<select id="rvCat">${catOptions((it.category || '').trim())}</select></label>
      <div class="rv-row">${chip('ok','سليم، لا تعرضه ثانية')}</div>
    </div><div class="rv-act"><button type="button" class="btn" data-rv="save">اعتماد وحفظ</button>${chip('skip','تخطي')}${chip('undo','تراجع', false, S.undo.length ? '' : ' disabled')}</div></div>`;
  }
  function paint() {
    const el = S.el; if (!el) return;
    const count = k => S.all.filter(u => inKind(u, k)).length;
    let body;
    if (S.preview) {
      const plan = bulkPlan();
      body = plan.length ? `<p>سيُكمل هذا <b>${plan.length}</b> عمل: فرنسية العنوان الناقصة والوصف الفارغ. الموجود لا يتغيّر.</p>
        <div class="rv-list">${plan.slice(0, 30).map(x => `<div>${esc(x.v.ta)}<br><span dir="ltr" style="color:var(--text-dim)">${esc(x.v.tf)}</span></div>`).join('')}</div>
        <div class="rv-row" style="margin-top:12px"><button type="button" class="btn" data-rv="bulkgo">اعتماد الكل</button>${chip('back','رجوع')}</div>`
        : `<p>لا توجد نواقص بسيطة للإكمال.</p>${chip('back','رجوع')}`;
    } else if (S.list.length) body = card(S.list[S.i]);
    else body = `<div class="rv-empty"><b>${S.skip.size ? 'انتهت البطاقات' : 'لا توجد مشاكل هنا ✓'}</b><br>${S.skip.size ? chip('again','أعد عرض المتخطاة') : ''} ${S.undo.length ? chip('undo','تراجع') : ''}</div>`;
    el.innerHTML = `<div class="rv-bar">${KINDS.map(([k, t]) => chip('kind', t + ' ' + count(k), S.kind === k, ` data-k="${k}"`)).join('')}</div>
      <div class="rv-top"><span><b>${S.list.length}</b>بطاقة متبقية</span><span class="rv-row">${chip('bulk','إكمال النواقص')}${chip('scan', S.scanning ? 'إيقاف الفحص' : 'فحص الملفات')}</span></div>
      <div id="rvScanNote" style="font-size:12.5px;color:var(--text-dim);margin-bottom:8px"></div>${body}`;
  }
  function onClick(e) {
    const b = e.target.closest('[data-rv]'); if (!b) return;
    const a = b.dataset.rv, u = S.list[S.i];
    if (a === 'kind') { S.kind = b.dataset.k; S.i = 0; S.sugg = 0; S.preview = false; S.skip.clear(); refresh(); }
    else if (a === 'save') approve();
    else if (a === 'skip') { S.skip.add(u.id); S.sugg = 0; refresh(); }
    else if (a === 'again') { S.skip.clear(); S.i = 0; refresh(); }
    else if (a === 'undo') undo();
    else if (a === 'ok') markOk();
    else if (a === 'pick') { const id = b.dataset.id; S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); b.setAttribute('aria-pressed', S.sel.has(id)); const n = picked(u).length;
      const d = S.el.querySelector('[data-rv="del"]'); d.disabled = !n; d.textContent = n ? 'حذف المحددة (' + n + ')' : 'حذف المحددة'; S.el.querySelector('[data-rv="hide"]').textContent = n ? 'إخفاء المحددة من الموقع' : 'إخفاء من الموقع'; }
    else if (a === 'del') remove(false);
    else if (a === 'delall') remove(true);
    else if (a === 'hide') hide();
    else if (a === 'use') { const l = suggestions(u); fill(l[S.sugg % l.length]); }
    else if (a === 'next') { S.sugg++; const l = suggestions(u), sg = l[S.sugg % l.length], box = S.el.querySelector('.rv-sugg'); box.children[1].textContent = sg.t[0]; box.children[2].textContent = sg.t[1]; }
    else if (a === 'ai') fromImage();
    else if (a === 'ph') { const p = PHRASES[+b.dataset.i]; [['rvDa', p[0], '، '], ['rvDf', p[1], ', ']].forEach(([id, t, sep]) => { const x = S.el.querySelector('#' + id); if (x && x.value.indexOf(t) < 0) x.value = x.value.replace(/[.\s]+$/, '') + (x.value.trim() ? sep : '') + t + '.'; }); }
    else if (a === 'bulk') { S.preview = true; paint(); }
    else if (a === 'back') { S.preview = false; paint(); }
    else if (a === 'bulkgo') bulkApply();
    else if (a === 'scan') { scan(); if (S.scanning) b.textContent = 'إيقاف الفحص'; }
  }
  window.openReview = async function (host) {
    if (!S.el) { S.el = document.createElement('div'); S.el.className = 'rv'; host.appendChild(S.el); S.el.addEventListener('click', onClick); }
    if (!items.length) { S.el.innerHTML = '<p class="rv-empty">جارٍ تحميل الأعمال، افتح القسم مرة أخرى بعد لحظات.</p>'; return; }
    try { const d = await okRef().get(); S.ok = new Set((d.exists && d.data().ids) || []); } catch (e) {}
    refresh(true);
  };
})();
