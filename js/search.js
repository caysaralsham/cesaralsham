// بحث الموقع: برقم الموديل أو بالاسم، بالعربية والفرنسية. الفهرس data/search.json يبنيه tools/build-seo.mjs
// ويُحمَّل فقط عند فتح البحث. رابط مباشر: ‎/?q=100
(function(){
  if(window.__qsSearch) return; window.__qsSearch=1;
  var fr=(document.documentElement.lang||'').slice(0,2)==='fr';
  var L=fr?{open:'Rechercher',ph:'Numéro du modèle ou nom : 100, cheminée…',x:'Fermer',hint:'Saisissez le numéro du modèle ou le nom de l’ouvrage, ou choisissez une catégorie.',
      none:'Aucun modèle ne correspond. Envoyez-nous la photo de ce que vous cherchez.',wa:'Envoyer sur WhatsApp',price:'💬 Demander le prix sur WhatsApp',more:'Afficher plus',load:'Chargement…',
      err:'La recherche n’a pas pu être chargée. Vérifiez la connexion puis réessayez.',retry:'Réessayer',model:'Modèle',count:function(n){return n+' résultat'+(n>1?'s':'')},
      ask:'Bonjour, je souhaite connaître le prix de cet ouvrage : ',askNone:'Bonjour, je cherche : ',cat:'\n\nNotre catalogue (PDF) : https://cesar-alcham.com/catalogue.pdf'}
    :{open:'بحث',ph:'رقم الموديل أو الاسم: 100، شمينه…',x:'إغلاق',hint:'اكتب رقم الموديل أو اسم العمل، أو اختر قسمًا.',
      none:'لم نجد موديلًا مطابقًا. أرسل لنا صورة ما تريد.',wa:'أرسل عبر واتساب',price:'💬 اطلب السعر على واتساب',more:'عرض المزيد',load:'جارٍ التحميل…',
      err:'تعذّر تحميل البحث. تحقق من الاتصال ثم أعد المحاولة.',retry:'إعادة المحاولة',model:'موديل',count:function(n){return 'النتائج: '+n},
      ask:'السلام عليكم، أريد معرفة سعر هذا العمل: ',askNone:'السلام عليكم، أبحث عن: ',cat:'\n\nكتالوج أعمالنا (PDF): https://cesar-alcham.com/catalogue.pdf'};
  var WA='https://wa.me/213541737888?text=';

  function norm(s){
    return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'')
      .replace(/[\u0660-\u0669]/g,function(d){return d.charCodeAt(0)-0x660}).replace(/[\u06f0-\u06f9]/g,function(d){return d.charCodeAt(0)-0x6f0})
      .replace(/ٱ/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[^a-z0-9\u0621-\u064a]+/g,' ').trim();
  }
  // مرادفات: كلمة الزبون من أي مجموعة تطابق كل كلمات المجموعة (مكتوبة بعد التوحيد)
  var GROUPS=[
    'شمين شومين مدفا مدفي مدافي cheminee','جرن جرون اجران vasque bassin','مغسل مغاسل لافابو lavabo evier','نافور نوافير فسقي fontaine',
    'سبال سبيل سبل sabil','شلال cascade','واجه واجهات facade','تابلو ارضيه ارضيات tableau','عمود اعمده colonne','درابزين درابزون برامق balustrade',
    'طاول table','نافذ نوافذ شباك شبابيك fenetre','مسجد مساجد محراب mosquee','حمام salle hammam','حائط حوائط حيط جدار جداري mur','رخام مرمر marbre','حجر pierre',
    'ابيض blanc','اسود noir','بيج beige','رمادي gris','اخضر vert','احمر rouge','بني marron brun','كرارا carrare carrara','درج سلم escalier'
  ].map(function(g){return norm(g).split(' ')});
  var SKIP={'موديل':1,'الموديل':1,'رقم':1,'modele':1,'model':1,'numero':1,'n':1,'في':1,'من':1,'de':1,'en':1,'la':1,'le':1,'les':1,'des':1};
  function variants(tok){
    var t=tok.length>3?tok.replace(/^(وال|بال|ال)/,''):tok, out=[t];
    GROUPS.forEach(function(g){
      if(g.some(function(w){return t===w||(w.length>=3&&t.indexOf(w)===0&&t.length-w.length<=3)||(t.length>=4&&w.indexOf(t)===0)})) out=out.concat(g);
    });
    return out;
  }
  function find(q){
    var nums=[],words=[];
    norm(q).replace(/([0-9]+)/g,' $1 ').split(' ').forEach(function(t){
      if(!t||SKIP[t])return;
      if(/^[0-9]+$/.test(t))nums.push(+t);else words.push(variants(t));
    });
    if(!nums.length&&!words.length)return [];
    // ما يطابق اسم القسم نفسه يظهر أولًا (الشمينه قبل حائط فيه شمينه)
    var inCat=function(w){var c=DATA.c[w.c],h=' '+norm(c.ar+' '+c.fr);return words.some(function(v){return v.some(function(s){return h.indexOf(' '+s)>=0||h.indexOf(' ال'+s)>=0})})?0:1};
    var hits=DATA.w.filter(function(w){
      if(nums.length&&nums.indexOf(w.n)<0)return false;
      return words.every(function(v){return v.some(function(s){
        // كلمة قصيرة (حرفان أو أقل) تطابق أول الكلمة فقط
        return s.length<3?w.s.indexOf(' '+s)>=0:w.s.indexOf(s)>=0})});
    });
    return words.length?hits.sort(function(a,b){return inCat(a)-inCat(b)}):hits;
  }

  var CSS='.qs-btn{width:36px;height:36px;flex-shrink:0;border-radius:50%;border:1.5px solid #D9B98C;background:#D9B98C;color:#3B2414;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:.2s}'
    +'.qs-btn:hover{background:#fff;border-color:#fff}.qs-btn:focus-visible{outline:2px solid #E6C48F;outline-offset:3px}.qs-btn svg{width:19px;height:19px}'
    // الشريط العلوي ضيّق بين 821 و1380: نصغّر العناصر حتى يتّسع زر البحث دون إزاحة
    +'@media(min-width:821px) and (max-width:1380px){header .header-inner{gap:12px;padding-inline:16px}header .header-left{gap:8px}header .header-left .social-icons{gap:4px}header .header-left .social-icons a{width:29px;height:29px}header .header-left .social-icons a svg{width:15px;height:15px}header .header-left .header-phone{padding:4px 8px;font-size:12.5px}header .header-left .qs-btn{width:31px;height:31px}}'
    // الهيدر الفرنسي على الجوال: الزر بجانب زر القائمة حتى لا يضيف سطرًا
    +'@media(max-width:860px){header .hi{position:relative}header .hx .qs-btn{position:absolute;top:15px;right:68px}}'
    +'@media(max-width:359px){header .hi .brand span span{font-size:9.5px}header .hi .brand b{font-size:15px}}'
    +'html.qs-lock,html.qs-lock body{overflow:hidden!important}'
    +'.qs-ov{position:fixed;inset:0;z-index:300;background:rgba(32,20,11,.72);display:none;justify-content:center;align-items:flex-start;padding:5vh 14px;font-family:Cairo,Tahoma,Arial,sans-serif;line-height:1.6}'
    +'.qs-ov.on{display:flex}.qs-ov *{box-sizing:border-box}'
    +'.qs-box{width:100%;max-width:980px;max-height:90vh;display:flex;flex-direction:column;background:#FBF6EE;color:#3B2414;border-radius:18px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.45)}'
    +'.qs-top{display:flex;gap:10px;align-items:center;padding:14px;background:#3B2414}'
    +'.qs-in{flex:1;min-width:0;height:52px;border:2px solid #D9B98C;border-radius:12px;background:#fff;color:#2E1C10;font:700 18px Cairo,Tahoma,sans-serif;padding:0 16px;outline:none}'
    +'.qs-in::placeholder{color:#8a7563;font-weight:600;font-size:15px}.qs-in:focus{box-shadow:0 0 0 3px rgba(217,185,140,.45)}'
    +'.qs-x{width:44px;height:44px;flex-shrink:0;border:0;background:transparent;color:#F5ECDD;font-size:30px;line-height:1;cursor:pointer;border-radius:10px}.qs-x:hover{background:rgba(255,255,255,.1)}'
    +'.qs-chips{display:flex;gap:8px;overflow-x:auto;padding:12px 14px;border-bottom:1px solid #E6D6BC;flex:0 0 auto;scrollbar-width:thin}'
    +'.qs-chips button{flex:0 0 auto;white-space:nowrap;border:1.5px solid #D9C4A0;background:#fff;color:#3B2414;border-radius:999px;padding:5px 14px;font:700 13.5px Cairo,Tahoma,sans-serif;cursor:pointer}'
    +'.qs-chips button:hover,.qs-chips button[aria-pressed=true]{background:#3B2414;border-color:#3B2414;color:#F5ECDD}'
    // شريط التمرير على اليمين دائمًا: الحاوية ltr والمحتوى يأخذ اتجاه الصفحة
    +'.qs-scroll{direction:ltr;overflow-y:auto;flex:1 1 auto;min-height:220px;overscroll-behavior:contain}.qs-body{padding:14px}'
    +'.qs-status{margin:0 0 10px;font-size:13.5px;color:#6E4524;font-weight:700}'
    +'.qs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}'
    +'.qs-card{display:block;width:100%;min-width:0;padding:0;border:1px solid #E6D6BC;background:#fff;border-radius:12px;overflow:hidden;cursor:pointer;text-align:start;color:inherit;font-family:inherit}'
    +'.qs-card:hover{border-color:#9A6A3A}.qs-card:focus-visible{outline:3px solid #9A6A3A;outline-offset:2px}'
    +'.qs-im{position:relative;display:block;aspect-ratio:4/3;background:#EFE3CF}.qs-im img{width:100%;height:100%;object-fit:cover;display:block}'
    +'.qs-num{position:absolute;bottom:8px;inset-inline-start:8px;background:#3B2414;color:#F5ECDD;border:1.5px solid #D9B98C;border-radius:8px;padding:2px 10px;font-weight:900;font-size:17px;line-height:1.5;white-space:nowrap}'
    +'.qs-num small{font-size:11px;font-weight:700;color:#D9B98C;margin-inline-end:5px}'
    +'.qs-t{display:block;padding:8px 10px 0;font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'.qs-c{display:block;padding:0 10px 9px;font-size:12px;color:#7a5b40;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'.qs-act{display:block;margin:14px auto 0;border:1.5px solid #9A6A3A;background:#fff;color:#6E4524;border-radius:12px;padding:10px 26px;font:800 14px Cairo,Tahoma,sans-serif;cursor:pointer;width:max-content;text-decoration:none}'
    +'a.qs-act{background:#16774A;border-color:#16774A;color:#fff}'
    +'@media(max-width:600px){.qs-ov{padding:0}.qs-box{max-height:none;height:100%;border-radius:0}.qs-grid{grid-template-columns:repeat(2,1fr);gap:10px}.qs-body{padding:10px}.qs-in{font-size:16px}.qs-in::placeholder{font-size:13px}}';
  var ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>';
  var DATA=null,loading=null,ov,els,shown=48,res=[],opener,logT,logged={};
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function catName(w){var c=DATA.c[w.c]||{};return (fr?c.fr:c.ar)||c.ar||''}
  function title(w){return (fr?w.f:w.a)||w.a||catName(w)}

  function load(){
    if(DATA)return Promise.resolve();
    if(loading)return loading;
    loading=fetch('/data/search.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
      j.w.forEach(function(w){var c=j.c[w.c]||{};w.s=' '+norm([w.a,w.f,w.x,c.ar,c.fr].join(' '))});DATA=j;
    }).catch(function(e){loading=null;throw e});
    return loading;
  }
  function album(){
    if(window.Album)return Promise.resolve();
    return new Promise(function(ok,no){var s=document.createElement('script');s.src='/js/album.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  }
  function openWork(w){
    var name=title(w),wa=function(src){return WA+encodeURIComponent(L.ask+name+'\n'+new URL(src,location.href).href+L.cat)};
    log();
    album().then(function(){Album.open({pics:w.p.map(function(s){return {src:s,alt:name}}),cap:name,price:{label:L.price,base:wa(w.p[0]),href:wa}})})
      .catch(function(){location.href='/'+(fr?'fr/':'')+DATA.c[w.c].slug});
  }
  // كلمات البحث تظهر لصاحب الموقع في «الإحصائيات» (ضمن cesar_hits/works بمفتاح يبدأ بـ q:) — بلا أي بيانات شخصية
  function log(){
    clearTimeout(logT);
    var q=els&&norm(els.input.value);
    if(!q||logged[q]||q.length>30||/[0-9]{4}/.test(q)||Object.keys(logged).length>=8||!window.__searchHit)return;
    if(q.length<2&&!/[0-9]/.test(q))return;
    logged[q]=1;window.__searchHit(q,res.length);
  }

  function card(w,i){
    return '<button type="button" class="qs-card" data-i="'+i+'"><span class="qs-im"><img src="'+esc(w.t)+'" alt="" loading="lazy" width="400" height="300">'
      +(w.n!=null?'<span class="qs-num"><small>'+L.model+'</small>'+w.n+'</span>':'')+'</span><span class="qs-t">'+esc(title(w))+'</span><span class="qs-c">'+esc(catName(w))+'</span></button>';
  }
  function render(){
    var q=els.input.value.trim();
    [].forEach.call(els.chips.children,function(b){b.setAttribute('aria-pressed',q===b.textContent?'true':'false')});
    if(!DATA){els.body.innerHTML='<p class="qs-status">'+L.load+'</p>';return}
    if(!norm(q)){res=[];els.body.innerHTML='<p class="qs-status">'+L.hint+'</p>';return}
    var chip=DATA.c.filter(function(c){return ((fr?c.fr:c.ar)||c.ar)===q})[0];
    res=chip?DATA.w.filter(function(w){return DATA.c[w.c]===chip}):find(q);
    if(!res.length){els.body.innerHTML='<p class="qs-status">'+L.none+'</p><a class="qs-act" target="_blank" rel="nofollow noopener" href="'+WA+encodeURIComponent(L.askNone+q)+'">'+L.wa+'</a>';return}
    els.body.innerHTML='<p class="qs-status" aria-live="polite">'+L.count(res.length)+'</p><div class="qs-grid">'+res.slice(0,shown).map(card).join('')+'</div>'
      +(res.length>shown?'<button type="button" class="qs-act" data-more>'+L.more+'</button>':'');
  }
  function start(){
    render();
    load().then(function(){
      if(!els.chips.children.length)els.chips.innerHTML=DATA.c.map(function(c){return '<button type="button" aria-pressed="false">'+esc((fr?c.fr:c.ar)||c.ar)+'</button>'}).join('');
      render();
    }).catch(function(){els.body.innerHTML='<p class="qs-status">'+L.err+'</p><button type="button" class="qs-act" data-retry>'+L.retry+'</button>'});
  }
  function build(){
    if(ov)return;
    ov=document.createElement('div');ov.className='qs-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',L.open);
    ov.innerHTML='<div class="qs-box"><div class="qs-top"><input class="qs-in" type="search" enterkeyhint="search" autocomplete="off" aria-label="'+L.open+'" placeholder="'+L.ph+'"><button type="button" class="qs-x" aria-label="'+L.x+'">×</button></div>'
      +'<div class="qs-chips"></div><div class="qs-scroll"><div class="qs-body" dir="'+(fr?'ltr':'rtl')+'"></div></div></div>';
    ov.dir=fr?'ltr':'rtl';
    document.body.appendChild(ov);
    els={input:ov.querySelector('.qs-in'),chips:ov.querySelector('.qs-chips'),body:ov.querySelector('.qs-body'),scroll:ov.querySelector('.qs-scroll')};
    var t;
    els.input.addEventListener('input',function(){clearTimeout(t);clearTimeout(logT);t=setTimeout(function(){shown=48;els.scroll.scrollTop=0;render();logT=setTimeout(log,1800)},120)});
    els.input.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();render();log();els.input.blur()}});
    ov.addEventListener('click',function(e){
      if(e.target===ov||e.target.closest('.qs-x'))return close();
      var c=e.target.closest('.qs-chips button');if(c){els.input.value=c.getAttribute('aria-pressed')==='true'?'':c.textContent;shown=48;els.scroll.scrollTop=0;return render()}
      var k=e.target.closest('.qs-card');if(k)return openWork(res[+k.dataset.i]);
      if(e.target.closest('[data-more]')){shown+=48;return render()}
      if(e.target.closest('[data-retry]'))return start();
      if(e.target.closest('a.qs-act'))log();
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&ov.classList.contains('on')&&!document.querySelector('.alb-ov.on'))close();
    });
  }
  function open(q){
    build();opener=document.activeElement;
    if(q!=null)els.input.value=q;
    ov.classList.add('on');document.documentElement.classList.add('qs-lock');
    els.input.focus();start();
  }
  function close(){log();ov.classList.remove('on');document.documentElement.classList.remove('qs-lock');if(opener&&opener.focus)opener.focus({preventScroll:true})}

  function init(){
    var host=document.querySelector('header .header-left')||document.querySelector('header .hx');
    if(!host)return;
    var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
    var b=document.createElement('button');b.type='button';b.className='qs-btn';b.setAttribute('aria-label',L.open);b.title=L.open;b.innerHTML=ICON;
    b.addEventListener('click',function(){open()});
    host.insertBefore(b,host.querySelector('.burger'));
    var q=new URLSearchParams(location.search).get('q');if(q)open(q.slice(0,60));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
