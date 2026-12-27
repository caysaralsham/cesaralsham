// عدّاد «طلب السعر عبر واتساب»: كل ما زائر يكبس على زر واتساب أو «اطلب السعر» بالموقع
// بنزيد عدّاد اليوم بـ 1 (ومرة وحدة باليوم لعدّ الزوار المختلفين)، مع اسم العمل/القسم.
// ما في اسم ولا رقم ولا أي بيانات شخصية. القراءة بس لصاحب الموقع (قاعدة cesar_price_clicks).
// ملاحظة: هيك منعرف مين فتح واتساب ليطلب، مش مين بعت الرسالة فعلاً (هاد بدو ربط رسمي مع واتساب).
(function(){
  if(/^\/(my|studio-q7m4|links\/admin|admin-works|logo-tool|qs-home|home)/.test(location.pathname)) return; // الأدوات الخاصة ما بتنعد
  var P='basel-7b29b', KEY='AIzaSyDi1Pn7guMnyc0CetV8Z9IUC-k0gtav2_8';
  var ROOT='projects/'+P+'/databases/(default)/documents', API='https://firestore.googleapis.com/v1/'+ROOT+':commit?key='+KEY;
  function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function catKey(t){ // اسم العمل/القسم كمفتاح قصير (بلا رموز ممنوعة بأسماء الحقول)
    t=String(t||'').split('|')[0].replace(/\*\*/g,'').replace(/[`.\[\]*~\/\\#$]/g,' ').replace(/\s+/g,' ').trim().slice(0,40);
    return t||'عام';
  }
  var last=0;
  function hit(what){
    var now=Date.now(); if(now-last<1500) return; last=now; // ضغطة مزدوجة = وحدة
    var day=today(), first=false;
    try{ if(localStorage.getItem('wa_seen')!==day){ localStorage.setItem('wa_seen',day); first=true; } }catch(e){}
    var k=catKey(what);
    var tr=[{fieldPath:'count',increment:{integerValue:'1'}},{fieldPath:'uniq',increment:{integerValue:first?'1':'0'}},{fieldPath:'cats.`'+k.replace(/`/g,'')+'`',increment:{integerValue:'1'}}];
    var body={writes:[{update:{name:ROOT+'/cesar_price_clicks/'+day,fields:{date:{stringValue:day}}},updateMask:{fieldPaths:['date']},updateTransforms:tr}]};
    try{ fetch(API,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(function(){}); }catch(e){}
  }
  window.__waHit=hit;
  // عدّاد الصفحات ومصادر الزوار وفتح الموديلات (cesar_hits/اليوم) — بلا أي بيانات شخصية
  function key(t){ return String(t||'').replace(/[`.\[\]*~\/\\#$]/g,'_').slice(0,60)||'_'; }
  function hitDoc(tr){
    var day=today(),body={writes:[{update:{name:ROOT+'/cesar_hits/'+day,fields:{date:{stringValue:day}}},updateMask:{fieldPaths:['date']},updateTransforms:tr}]};
    try{ fetch(API,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(function(){}); }catch(e){}
  }
  function source(){
    var q=location.search, r=document.referrer||'', h='';
    if(/[?&]gclid=|[?&]gad_source=|utm_source=google_ads|utm_medium=cpc/i.test(q)) return 'إعلان جوجل';
    var u=(q.match(/[?&]utm_source=([^&]+)/i)||[])[1]; if(u) r='https://'+decodeURIComponent(u).toLowerCase()+'.utm/';
    if(/[?&]fbclid=/.test(q)&&!r) r='https://facebook.com/';
    try{ h=new URL(r).hostname.replace(/^www\.|^m\.|^l\.|^lm\./,''); }catch(e){ h=''; }
    if(!h||h===location.hostname) return 'مباشر';
    if(/google\./.test(h)) return /maps/.test(r)?'خرائط جوجل':'بحث جوجل';
    if(/facebook|fb\.com|fb\.me/.test(h)) return 'فيسبوك';
    if(/instagram/.test(h)) return 'إنستغرام';
    if(/tiktok/.test(h)) return 'تيك توك';
    if(/youtube|youtu\.be/.test(h)) return 'يوتيوب';
    if(/pinterest|pin\.it/.test(h)) return 'بنترست';
    if(/whatsapp|wa\.me/.test(h)) return 'واتساب';
    if(/bing|yahoo|duckduckgo|yandex|ecosia|qwant/.test(h)) return 'محركات بحث أخرى';
    if(/ouedkniss/.test(h)) return 'واد كنيس';
    if(/chatgpt|openai|perplexity|claude|gemini|copilot/.test(h)) return 'الذكاء الاصطناعي';
    return 'مواقع أخرى';
  }
  try{
    if(!/bot|crawl|spider|lighthouse|headless/i.test(navigator.userAgent)){
      var day=today(), first=false; try{ if(localStorage.getItem('hit_seen')!==day){ localStorage.setItem('hit_seen',day); first=true; } }catch(e){}
      var pg=location.pathname.replace(/\.html$/,'').replace(/\/$/,'')||'/';
      var tr=[{fieldPath:'views',increment:{integerValue:'1'}},{fieldPath:'uniq',increment:{integerValue:first?'1':'0'}},{fieldPath:'pages.`'+key(pg)+'`',increment:{integerValue:'1'}}];
      if(first) tr.push({fieldPath:'refs.`'+key(source())+'`',increment:{integerValue:'1'}});
      setTimeout(function(){ hitDoc(tr); },1200);
    }
  }catch(e){}
  // فتح موديل بنافذة الصور (album.js بينادي هاد) — المفتاح رقم الصورة الأولى
  window.__workHit=function(src,cap){
    var m=String(src||'').match(/gallery%2F([A-Za-z0-9_-]+)/), k=m?m[1]:key(String(cap||'').split('|')[0].trim().slice(0,40));
    if(k) hitDoc([{fieldPath:'works.`'+key(k)+'`',increment:{integerValue:'1'}}]);
  };
  // كلمات البحث في الموقع (js/search.js) — تُحفظ ضمن works بمفتاح يبدأ بـ q: (أو q0: إذا بلا نتائج)
  window.__searchHit=function(q,n){ hitDoc([{fieldPath:'works.`'+key((n?'q:':'q0:')+q)+'`',increment:{integerValue:'1'}}]); };
  // روابط واتساب العادية (الهيدر، الفوتر، صفحات الأقسام، زر السعر بالمعرض)
  document.addEventListener('click',function(e){
    var a=e.target&&e.target.closest&&e.target.closest('a[href*="wa.me/"],a[href*="api.whatsapp.com"],a[href*="whatsapp://"]'); if(!a) return;
    var what=a.getAttribute('data-work')||'';
    if(!what){ try{ var t=new URL(a.href,location.href).searchParams.get('text')||''; var m=t.match(/:\s*([^\n]+)/); what=m?m[1]:''; }catch(_){} }
    if(!what){ var h=document.querySelector('h1'); what=(location.pathname.indexOf('/a3mal-')>=0||location.pathname.indexOf('/fr/a3mal-')>=0)&&h?h.textContent:'واتساب عام'; }
    hit(what);
  },true);
  // زر «اطلب السعر» اللي بيفتح واتساب بنافذة (price-req.js)
  var wrap=function(){ if(window.askPrice&&!window.askPrice.__counted){ var o=window.askPrice; window.askPrice=function(name){ hit(name); return o.apply(this,arguments); }; window.askPrice.__counted=true; } };
  wrap(); document.addEventListener('DOMContentLoaded',wrap); window.addEventListener('load',wrap);
})();
