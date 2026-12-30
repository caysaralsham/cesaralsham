/* أرقام موديلات فريدة: لكل قسم نطاقه، والرقم المحذوف لا يُعاد استخدامه.
   رقم العمل محفوظ في الحقل mn، وعدّاد آخر رقم لكل قسم في cesar_website/model_numbers. */
(function (root) {
  var BASE = {'شمينه رخام':101,'حوائط رخام منحوتة':401,'واجهات منازل حجر':601,'تابلوهات أرضية رخام':801,'جرون حمامات رخام':1001,
    'نوافير رخام':1101,'مغاسل من الرخام الطبيعي':1201,'ديكورات مساجد':1301,'سبالات مياه رخام':1401,'أعمال مميزة':1501,'منوع':1501,
    'شلالات مياه':1601,'أعمدة ودرابزينات رخام':1701,'حمامات رخام':1801,'طاولات رخام':1901,'نوافذ رخام':2001};
  var SIZE = {101:300, 401:200, 601:200, 801:200};           // الباقي 100 رقم لكل قسم
  var AR = /(موديل|—\s*عمل)\s*[0-9٠-٩]+/g, FR = /(mod[eè]le|—\s*réalisation)\s*[0-9]+/gi;
  function half(s) { return String(s || '').replace(/\*\*/g, '').split('|').map(function (x) { return x.trim(); }); }
  function numOf(t) { var m = String(t || '').match(/(?:موديل|mod[eè]le)\s*([0-9]+)/i); return m ? +m[1] : 0; }
  function retitle(it, n) {
    var t = String(it.title || '').trim(), c = half(it.category);
    if (!t) return (c[0] || 'رخام وحجر') + ' — موديل ' + n + ' | ' + (c[1] || 'Marbre et pierre') + ' — modèle ' + n;
    var p = t.split('|').map(function (x) { return x.trim(); }), a = p[0], f = p.slice(1).join(' | ');
    a = a.match(AR) ? a.replace(AR, function (m, w) { return (w.charAt(0) === '—' ? '— موديل' : w) + ' ' + n; }) : a + ' — موديل ' + n;
    if (f) f = f.match(FR) ? f.replace(FR, function (m, w) { return (w.charAt(0) === '—' ? '— modèle' : w) + ' ' + n; }) : f + ' — modèle ' + n;
    return f ? a + ' | ' + f : a;
  }
  /* state = {last:{base:n}, extra:{cat:base}} أو null في أول مرة (نحافظ على الرقم القديم مضافًا إلى بداية القسم) */
  function plan(items, state) {
    var first = !state, last = Object.assign({}, state && state.last), extra = Object.assign({}, state && state.extra);
    var cats = {}, ids = new Set();
    items.forEach(function (it) {
      if (!it || !it.id || ids.has(it.id)) return; ids.add(it.id);   // نسخة مكررة من الصورة نفسها
      var cat = half(it.category)[0]; if (!cat) return;
      var works = cats[cat] || (cats[cat] = new Map()), k = it.grp || it.id;
      if (!works.has(k)) works.set(k, []);
      works.get(k).push(it);
    });
    var out = {};
    Object.keys(cats).forEach(function (cat) {
      var base = BASE[cat] || extra[cat];
      if (!base) base = extra[cat] = Math.max.apply(null, [2001].concat(Object.values(extra))) + 100;
      var end = base + (SIZE[base] || 100) - 1, taken = new Set(), works = [];
      var inRange = function (n) { return n >= base && n <= end; };
      cats[cat].forEach(function (pics) {
        pics.sort(function (x, y) { return ((x.gi == null ? 1e9 : x.gi) - (y.gi == null ? 1e9 : y.gi)) || ((x.createdAt || 0) - (y.createdAt || 0)); });
        works.push({pics: pics, t: Math.min.apply(null, pics.map(function (x) { return x.createdAt || 0; })), n: 0});
      });
      works.sort(function (x, y) { return x.t - y.t; });
      var claim = function (w, n) { if (!w.n && inRange(n) && !taken.has(n)) { w.n = n; taken.add(n); } };
      works.forEach(function (w) { w.pics.forEach(function (p) { claim(w, +p.mn); }); });
      if (first) works.forEach(function (w) { var o = numOf(w.pics[0].title); if (o) claim(w, base + o - 1); });
      var top = Math.max.apply(null, [last[base] || base - 1].concat(Array.from(taken)));
      works.forEach(function (w) {
        if (!w.n) { w.n = ++top; taken.add(w.n); }
        w.pics.forEach(function (p) {
          var title = retitle(p, w.n);
          if (+p.mn !== w.n || title !== p.title) out[p.id] = {mn: w.n, title: title, oldTitle: p.oldTitle || p.title || ''};
        });
      });
      last[base] = top;
    });
    return {out: out, state: {last: last, extra: extra}, changed: Object.keys(out).length};
  }
  root.ModelNumbers = {plan: plan};
  if (typeof module !== 'undefined') module.exports = root.ModelNumbers;
})(typeof window !== 'undefined' ? window : globalThis);
