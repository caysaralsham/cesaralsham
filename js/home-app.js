const localDate = (d=new Date()) => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); // تاريخ الجزائر وليس غرينتش
// كود الصفحة الرئيسية (Firebase، المعرض، لوحة الإعدادات...)
// يُحمَّل بعد اكتمال ظهور الصفحة عبر المحمِّل الموجود في آخر index.html
const firebaseConfig = {
  apiKey: "AIzaSyDi1Pn7guMnyc0CetV8Z9IUC-k0gtav2_8",
  authDomain: "basel-7b29b.firebaseapp.com",
  projectId: "basel-7b29b",
  storageBucket: "basel-7b29b.firebasestorage.app",
  messagingSenderId: "1025769465563",
  appId: "1:1025769465563:web:53b5c9949dbb26364d8efe"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// عدّاد زيارات بسيط: كل ما حدا يفتح الصفحة، بنزيد عدّاد يوم اليوم بـ Firestore
(function trackVisit(){
  // العدّاد بيُرسل بطلب HTTP عادي (REST) بدل اتصال Firestore المفتوح،
  // حتى ما يضل اتصال معلّق يسبب أخطاء ERR_TIMED_OUT في PageSpeed.
  const today = localDate(); // YYYY-MM-DD بتوقيت الجهاز
  const ROOT = 'projects/' + firebaseConfig.projectId + '/databases/(default)/documents';
  const URL = 'https://firestore.googleapis.com/v1/' + ROOT + ':commit?key=' + firebaseConfig.apiKey;
  const inc = firebase.firestore.FieldValue.increment;
  function viaSdk(data){ // احتياط: إذا فشل الطلب العادي نرجع للطريقة القديمة
    return db.collection('cesar_stats').doc(today).set(data, {merge:true}).catch(()=>{});
  }
  function send(fieldPath, sdkData){
    const body = {writes:[{
      update: {name: ROOT + '/cesar_stats/' + today, fields: {date: {stringValue: today}}},
      updateMask: {fieldPaths: ['date']},
      updateTransforms: [{fieldPath: fieldPath, increment: {integerValue: '1'}}]
    }]};
    return fetch(URL, {method:'POST', keepalive:true, headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)})
      .then(r => { if(!r.ok) return viaSdk(sdkData); })
      .catch(() => viaSdk(sdkData));
  }
  const pCount = send('count', {date: today, count: inc(1)});

  // تحديد الدولة من عنوان IP (خدمة مجانية بدون مفتاح API) — بحد أقصى 5 ثواني
  const ctl = ('AbortController' in window) ? new AbortController() : null;
  if(ctl) setTimeout(()=>ctl.abort(), 5000);
  const pGeo = fetch('https://ipwho.is/', ctl ? {signal: ctl.signal} : undefined)
    .then(r => r.json())
    .then(geo => {
      let code = (geo && geo.country_code) ? String(geo.country_code).toUpperCase() : 'XX';
      if(!/^[A-Z]{2}$/.test(code)) code = 'XX';
      return send('countries.' + code, {date: today, countries: {[code]: inc(1)}});
    })
    .catch(()=>{ /* صامت إذا الخدمة ما ردّت أو تجاوزنا الحد المجاني */ });
  window.__visitDone = Promise.all([pCount, pGeo]);
})();
const FS_COLLECTION = 'cesar_website';
const FS_DOC = 'main';
// الصور تتخزن بمستندات منفصلة (items_0, items_1...) بدل مستند واحد كبير،
// لأن Firestore بيرفض أي مستند أكبر من 1 ميجابايت — هيك نتجنب هالحد
// حتى لو صار عندنا مئات الصور بدقة عالية.
const LOGO_SRC = "/img/site/243fa7c39e4b.jpg";
const CHUNK_PREFIX = 'items_';
const VCHUNK_PREFIX = 'videos_';
const CHUNK_MAX_BYTES = 850000;
let chunkCache = {};
let chunkOf = {};
let videos = [];

const DEFAULT_ITEMS = [
  {id:'seed1', title:'شمينه رخام كارارا', size:'2.10 × 1.20 م', color:'أبيض', type:'رخام كارارا', price:'', img:'/img/site/77c326af3e6f.jpg'},
  {id:'seed2', title:'مغسلة رخام', size:'1.80 × 0.60 م', color:'رمادي مموج', type:'رخام', price:'', img:'/img/site/6020303a9a12.jpg'},
  {id:'seed3', title:'أرضية موزاييك دائري', size:'قطر 1.20 م', color:'بيج وأسود', type:'رخام مقطّع', price:'', img:'/img/site/86867476d217.jpg'},
  {id:'seed4', title:'عمود منحوت — ريشة', size:'3.00 م ارتفاع', color:'بيج', type:'حجر طبيعي', price:'', img:'/img/site/133257570835.jpg'},
  {id:'seed5', title:'حائط منحوت زخرفي', size:'2.40 × 1.80 م', color:'بيج فاتح', type:'حجر منحوت', price:'', img:'/img/site/ea4bf2bd4987.jpg'}
];
const DEFAULT_SETTINGS = {
  facebook:'', instagram:'', tiktok:'', whatsapp:'213541737888', domainExpiry:'',
  heroTitleMain:'أرقى أنواع',
  heroTitleAccent:'الحجر والرخام',
  heroSubtitle:'تصاميم ونحت وتركيب الرخام والحجر الطبيعي بخبرة عالية — من دالي إبراهيم، الجزائر، لمشاريع فاخرة بتفاصيل مميزة. Conception, sculpture et pose de marbre et pierre naturelle avec expertise — à Dely Ibrahim, Alger, pour des projets élégants et haut de gamme.',
  aboutTitle:'من نحن',
  aboutText:'قيصر الشام للحجر والرخام — شركة جزائرية متخصصة في تصميم ونحت وتركيب الحجر والرخام بأعلى معايير الجودة، من المداخن والمغاسل إلى الأعمدة والحوائط المنحوتة. نجمع بين الحرفية التقليدية والدقة الحديثة لنقدم قطعاً تدوم.',
  contactTagline:'لأي استفسار أو طلب عرض سعر، نحن في خدمتكم دائمًا'
};

let items = [];
let hiddenIds = new Set(); // الصور المكررة المخفية (نفس ما بتعمله صفحات الأقسام)
let settings = {...DEFAULT_SETTINGS};
const SETTINGS_CACHE_KEY = 'cesar_settings_cache_v1';
let fbReady = false;

function toast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 2600);
}

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

const SOCIAL_SVG = {
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.14h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.37c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.55-3.7 8.22-8.24 8.22zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.17.24-.64.81-.78.97-.14.17-.29.19-.53.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.24-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.16 0-.43.06-.65.31-.23.24-.85.83-.85 2.03 0 1.19.87 2.34.99 2.51.12.16 1.71 2.61 4.14 3.66.58.25 1.03.4 1.38.51.58.18 1.11.16 1.53.1.47-.07 1.47-.6 1.68-1.18.2-.58.2-1.08.14-1.18-.06-.1-.22-.16-.47-.28z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.23.2 2.23.2v2.45h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99C18.34 21.13 22 16.99 22 12z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor" stroke="none"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 2h-3.2v13.6a2.9 2.9 0 1 1-2.06-2.78V9.6a6.1 6.1 0 1 0 5.26 6.05V8.32a7.6 7.6 0 0 0 4.5 1.46V6.6a4.4 4.4 0 0 1-4.5-4.6z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.5V8.5L15.8 12l-6.2 3.5z"/></svg>'
};
function renderSocialIcons(){
  const links = [
    {url: settings.whatsapp ? `https://wa.me/${settings.whatsapp.replace(/[^0-9]/g,'')}` : '', icon:SOCIAL_SVG.whatsapp, label:'واتساب'},
    {url: settings.facebook, icon:SOCIAL_SVG.facebook, label:'فيسبوك'},
    {url: settings.instagram, icon:SOCIAL_SVG.instagram, label:'انستغرام'},
    {url: settings.tiktok, icon:SOCIAL_SVG.tiktok, label:'تيك توك'},
    {url: settings.youtube, icon:SOCIAL_SVG.youtube, label:'يوتيوب'}
  ].filter(l => l.url);
  const html = links.map(l => `<a href="${l.url}" target="_blank" title="${l.label}">${l.icon}</a>`).join('');
  document.getElementById('headerSocial').innerHTML = html;
  document.getElementById('footerSocial').innerHTML = html;
  document.getElementById('contactWhatsapp').href = `https://wa.me/${(settings.whatsapp||'213541737888').replace(/[^0-9]/g,'')}`;
  renderBusinessSchema();
}

function renderBusinessSchema(){
  // البيانات الكاملة (الولايات الـ69، أوقات العمل…) مكتوبة في index.html — هنا منحدّث روابط الحسابات بس
  const el = document.getElementById('businessSchema');
  if(!el) return;
  let schema;
  try { schema = JSON.parse(el.textContent); } catch(e){ return; }
  const sameAs = [settings.facebook, settings.instagram, settings.tiktok, settings.youtube].filter(Boolean);
  if(sameAs.length) schema.sameAs = sameAs;
  el.textContent = JSON.stringify(schema);
}

let activeCategory = 'all';

function renderCategoryFilters(){
  const cats = [...new Set(items.map(it => (it.category||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));

  const newOpt = '<option value="__new__">➕ قسم جديد...</option>';
  const catOpts = cats.map(c => `<option value="${c}">${c}</option>`).join('');
  ['upCategorySelect','editCategorySelect'].forEach(id=>{
    const sel = document.getElementById(id);
    if(sel){ const cur = sel.value; sel.innerHTML = newOpt + catOpts; if(cats.includes(cur)) sel.value = cur; }
  });

  // تعبئة قائمة الأقسام المنسدلة تحت "أعمالنا" بالقائمة العلوية — بتوديك لصفحة أعمالنا الكاملة مفلترة
  const nd = document.getElementById('navCategoryDropdown');
  if(nd){
    if(cats.length){
      nd.innerHTML = `<a href="/works" style="display:block; padding:8px 12px; color:#E6D6BC; font-size:14px; border-radius:6px;">كل الأقسام</a>` +
        cats.map(c => `<a href="/works?category=${encodeURIComponent(c)}" style="display:block; padding:8px 12px; color:#E6D6BC; font-size:14px; border-radius:6px;">${c}</a>`).join('');
    } else {
      nd.innerHTML = '';
    }
  }

}

async function askAboutItem(id){
  const it = items.find(x => x.id === id);
  if(!it) return;
  const waText = `مرحباً، أنا مهتم بـ "${it.title || 'هذه القطعة'}" التي شاهدتها في موقعكم — هل يمكنني معرفة السعر والتفاصيل؟`;

  // على الهاتف: نحاول نفتح قائمة مشاركة حقيقية فيها الصورة + النص مع بعض
  if(navigator.canShare){
    try{
      const res = await fetch(it.img);
      const blob = await res.blob();
      const file = new File([blob], (it.title || 'قطعة') + '.jpg', {type: blob.type || 'image/jpeg'});
      if(navigator.canShare({files:[file]})){
        await navigator.share({ files:[file], text: waText, title: it.title || 'قيصر الشام' });
        return;
      }
    }catch(e){ console.error(e); }
  }
  // بديل (كمبيوتر أو لو المشاركة مش مدعومة): واتساب بالنص + رابط الصورة
  const waTextWithLink = waText + `\n${it.img}`;
  window.open(`https://wa.me/${(settings.whatsapp||'213541737888').replace(/[^0-9]/g,'')}?text=${encodeURIComponent(waTextWithLink+'\n\nكتالوج أعمالنا (PDF): https://cesar-alcham.com/catalogue.pdf')}`, '_blank');
}

function openLightbox(imgUrl){
  document.getElementById('lightboxImg').src = imgUrl;
  document.getElementById('lightboxOverlay').style.display = 'flex';
}
function closeLightbox(){
  document.getElementById('lightboxOverlay').style.display = 'none';
}
document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
document.getElementById('lightboxOverlay').addEventListener('click', (e)=>{
  if(e.target.id === 'lightboxOverlay') closeLightbox();
});

window.addEventListener('scroll', ()=>{
  const h = document.querySelector('header');
  // فرق بين حد التصغير وحد الرجوع، حتى ما يرجف الهيدر لما يتغير طوله
  if(window.scrollY > 80) h.classList.add('scrolled');
  else if(window.scrollY < 20) h.classList.remove('scrolled');
}, {passive:true});
// ارتفاع الهيدر الثابت: حتى الروابط الداخلية (#works، #contact) ما تختبي تحته
(function(){ const h=document.querySelector('header'); if(!h) return; const set=()=>document.documentElement.style.setProperty('--hh', h.offsetHeight+'px'); set(); window.addEventListener('resize', set, {passive:true}); })();

if('IntersectionObserver' in window){
  const revealObserver = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {threshold:0.12});
  document.querySelectorAll('.reveal, .feature-card').forEach(el=> revealObserver.observe(el));

  // تحديد الرابط الفعّال في القائمة العلوية حسب القسم الظاهر توا بالشاشة
  const navLinksBySection = {};
  document.querySelectorAll('#navRow nav a[href^="#"]').forEach(a=>{
    navLinksBySection[a.getAttribute('href').slice(1)] = a;
  });
  const spySections = Object.keys(navLinksBySection).map(id=> document.getElementById(id)).filter(Boolean);
  if(spySections.length){
    const spyObserver = new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          Object.values(navLinksBySection).forEach(a=> a.classList.remove('active'));
          const link = navLinksBySection[entry.target.id];
          if(link) link.classList.add('active');
        }
      });
    }, {rootMargin:'-40% 0px -55% 0px', threshold:0});
    spySections.forEach(sec=> spyObserver.observe(sec));
  }
}

const burgerBtn = document.getElementById('burgerBtn');
const navRow = document.getElementById('navRow');
burgerBtn.addEventListener('click', ()=>{
  navRow.classList.toggle('open');
});
navRow.querySelectorAll('nav a[href^="#"]').forEach(a=>{
  a.addEventListener('click', (e)=>{
    e.preventDefault();
    navRow.classList.remove('open');
    const target = document.getElementById(a.getAttribute('href').slice(1));
    if(target) target.scrollIntoView({behavior:'smooth', block:'start'});
  });
});
document.querySelectorAll('a.btn[href^="#"]').forEach(a=>{
  a.addEventListener('click', (e)=>{
    e.preventDefault();
    const target = document.getElementById(a.getAttribute('href').slice(1));
    if(target) target.scrollIntoView({behavior:'smooth', block:'start'});
  });
});

// الزوار: قراءة واحدة ثم إغلاق اتصال Firestore (بدون اتصال مفتوح يسبب أخطاء ويبطئ الهاتف)
// لوحة الإعدادات (?panel=settings): مزامنة مباشرة كما كانت
// الإعدادات العامة صارت جوّا لوحة التحكم الموحّدة: الرابط القديم index.html?panel=settings بيوصل لهونيك
if(new URLSearchParams(location.search).get('panel') === 'settings') location.replace('/admin-works.html#settings');
const SYNC_LIVE = false;
function startSync(){
  const col = db.collection(FS_COLLECTION);
  if(SYNC_LIVE){ col.onSnapshot(handleSnap, (err)=>{ console.error(err); }); return; }
  col.get().then(handleSnap).catch((err)=>{ console.warn(err); })
    .finally(()=>{
      Promise.resolve(window.__visitDone).catch(()=>{})
        .finally(()=>{ db.terminate().catch(()=>{}); });
    });
}
async function handleSnap(snap){
  {
    let mainDoc = null;
    const itemChunks = {};
    const videoChunks = {};
    snap.forEach(doc=>{
      if(doc.id === FS_DOC) mainDoc = doc.data();
      else if(doc.id === 'site_faq') renderFaq(doc.data().items);
      else if(doc.id === 'site_reviews') renderReviews(doc.data().items);
      else if(doc.id === 'site_videos_deleted') SV_DEL = new Set(doc.data().keys||[]);
      else if(doc.id === 'site_hidden') hiddenIds = new Set(((doc.data().items)||[]).map(x=>x&&x.id));
      else if(doc.id.startsWith(VCHUNK_PREFIX)) videoChunks[doc.id] = doc.data().items || [];
      else if(doc.id.startsWith(CHUNK_PREFIX)) itemChunks[doc.id] = doc.data().items || [];
    });

    settings = {...DEFAULT_SETTINGS, ...((mainDoc && mainDoc.settings) || {})};
    try{ localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings)); }catch(e){}

    chunkCache = itemChunks;
    chunkOf = {};
    let combined = [];
    Object.keys(itemChunks).forEach(cid=>{
      itemChunks[cid].forEach(it=>{ chunkOf[it.id] = cid; combined.push(it); });
    });
    combined.sort((a,b)=> (b.createdAt||0) - (a.createdAt||0));
    items = combined.map(x => ({...x, title: cleanTitle(x.title)}));

    let combinedVideos = [];
    Object.keys(videoChunks).forEach(cid=>{
      videoChunks[cid].forEach(v=> combinedVideos.push(v));
    });
    combinedVideos = combinedVideos.filter(v=>!v.pubAt||v.pubAt<=Date.now());
    try{ if(typeof svMerge==='function') combinedVideos = svMerge(combinedVideos); }catch(e){}
    combinedVideos.sort((a,b)=> (b.createdAt||0) - (a.createdAt||0));
    videos = combinedVideos.map(x => ({...x, title: cleanTitle(x.title)}));

    renderCategoryFilters();
    renderSocialIcons();
    renderHeroSection();
    renderAboutSection();
    renderHomeShowcase();
    renderVideoShowcase();
    reScrollToHashIfNeeded();
  }
}

// الأسئلة الشائعة من لوحة التحكم (مستند site_faq)
function renderFaq(list){
  if(!Array.isArray(list)||!list.length) return;
  const e=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const sec=document.getElementById('faq'); if(!sec) return;
  sec.querySelectorAll('details').forEach(d=>d.remove());
  sec.insertAdjacentHTML('beforeend', list.filter(x=>x&&x.q&&x.a).map(x=>`<details><summary>${e(x.q)}</summary><p>${e(String(x.a).replace('تعبئة نموذج «اطلب عرض سعر» في هذه الصفحة، أو ','')).replace(/\n/g,'<br>')}</p></details>`).join(''));
}
// آراء غوغل الحقيقية (من /api/google-reviews) — إذا ما اشتغلت بتضل الآراء المكتوبة باليد
let googleReviewsOn=false;
// بطاقة رأي واحدة: الاسم والنص الطويل بسطر/أسطر محدودة، والضغط عليهم بيبيّن الباقي
function rvCard(name,stars,text,when,photo){
  const e=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const n=Math.max(1,Math.min(5,Math.round(+stars||5)));
  const av=photo?`<img class="rv-av" src="${e(photo)}" alt="" width="40" height="40" loading="lazy" referrerpolicy="no-referrer">`:`<span class="rv-av" aria-hidden="true">${e((String(name||'').trim()[0]||'★'))}</span>`;
  return `<div class="rv-card"><div class="rv-head">${av}<div class="rv-who"><b dir="auto" title="${e(name)}">${e(name)}</b>${when?`<small>${e(when)}</small>`:''}</div></div><span class="rv-stars" aria-label="${n} من 5">${'★'.repeat(n)}${'☆'.repeat(5-n)}</span><p dir="auto">${e(text)}</p></div>`;
}
document.addEventListener('click',ev=>{const x=ev.target.closest&&ev.target.closest('.rv-card p, .rv-who b'); if(x) x.classList.toggle('open');});
(function(){fetch('/api/google-reviews').then(r=>r.ok?r.json():null).then(d=>{if(!d||!d.ok||!d.reviews||!d.reviews.length)return;googleReviewsOn=true;
  try{if(d.rating&&d.count){var ls=document.createElement('script');ls.type='application/ld+json';ls.textContent=JSON.stringify({'@context':'https://schema.org','@type':'HomeAndConstructionBusiness','@id':'https://cesar-alcham.com/#business',aggregateRating:{'@type':'AggregateRating',ratingValue:String(d.rating),reviewCount:String(d.count),bestRating:'5',worstRating:'1'}});document.head.appendChild(ls)}}catch(_){}
  const e=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  if(d.rating){const g=document.getElementById('gRating');if(g)g.textContent=(+d.rating).toFixed(1)}
  if(d.count){const c=document.getElementById('gCount');if(c)c.textContent=' ('+d.count+' تقييم)'}
  const w=document.getElementById('reviewsList');if(!w)return;
  w.innerHTML=d.reviews.map(r=>rvCard(r.name,r.stars,r.text,r.when,r.photo)).join('')
    +`<div class="rv-foot">الآراء من <a href="${e(d.url||'https://www.google.com/maps?cid=9304963512715322872')}" target="_blank" rel="noopener" style="color:inherit;font-weight:700">غوغل</a></div>`;
}).catch(()=>{})})();
function renderReviews(list){
  if(googleReviewsOn) return;
  const w=document.getElementById('reviewsList'); if(!w||!Array.isArray(list)) return;
  const e=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  w.innerHTML=list.filter(r=>r&&r.text&&!r.hidden&&r.approved!==false).map(r=>rvCard(r.name,r.stars,r.text,r.date||'',r.photo||'')).join('');
}
let didInitialHashScroll = false;
function reScrollToHashIfNeeded(){
  if(didInitialHashScroll) return;
  const hash = location.hash.slice(1);
  if(!hash) return;
  const target = document.getElementById(hash);
  if(!target) return;
  didInitialHashScroll = true;
  setTimeout(()=> target.scrollIntoView({behavior:'smooth', block:'start'}), 50);
  // نشيل #contact من الرابط بعد النزول، ليرجع الرابط نظيف
  try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}
}

// نغيّر النص فقط إذا اختلف فعلاً: إعادة كتابة نفس النص تجعل Google يعتبر
// أن المحتوى الرئيسي ظهر متأخراً (بعد تحميل Firebase) فتنخفض نتيجة السرعة
function setTextIfChanged(id, txt){
  const el = document.getElementById(id);
  if(el && el.textContent !== txt) el.textContent = txt;
}
// الصفحة العربية بتعرض الجزء العربي بس من الوصف (الفرنسي إله صفحته /fr/) — النص المحفوظ بلوحة التحكم ما بيتغيّر
function arOnly(t){ return String(t||'').trim().split(/\s+(?=[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’ ,\-]{15,})/)[0].trim(); }
function renderHeroSection(){
  setTextIfChanged('heroTitleMain', settings.heroTitleMain || DEFAULT_SETTINGS.heroTitleMain);
  setTextIfChanged('heroTitleAccent', settings.heroTitleAccent || DEFAULT_SETTINGS.heroTitleAccent);
  setTextIfChanged('heroSubtitle', arOnly(settings.heroSubtitle || DEFAULT_SETTINGS.heroSubtitle));
}

const sortCat=arr=>arr.slice().sort((a,b)=>(b.cover?1:0)-(a.cover?1:0)||((a.order??1e9)-(b.order??1e9))||((b.createdAt||0)-(a.createdAt||0)));
// «أحدث أعمالنا»: آخر 6 أعمال حقيقية (الأحدث أولاً)، كل وحدة بعنوانها وقسمها، والضغط بيفتح معرض صور القسم
function renderHomeShowcase(){
  const wrap = document.getElementById('homeShowcase');
  if(!wrap || !items.length) return;
  const e = t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const short = c => catName(c);
  // نفس العمل ممكن يكون محفوظ مرتين (نفس ملف الصورة أو نفس العنوان والقسم) — بيبين مرة وحدة بس
  // صور نفس العمل (ألبوم: نفس grp) بتبين مرة وحدة وبصورة الغلاف — نفس منطق js/album.js
  const workKey=it=>(it.grp||it.id)+'|'+(it.category||'').trim();
  const coverOfWork=it=>{ if(!it.grp && !items.some(x=>x.grp===it.id)) return it;
    const k=workKey(it); return items.filter(x=>x.img && workKey(x)===k && !hiddenIds.has(x.id)).sort((a,b)=>((a.gi??1e9)-(b.gi??1e9))||((a.createdAt||0)-(b.createdAt||0)))[0] || it; };
  const seen=new Set();
  const latest = items.filter(it=>it.img && (it.category||'').trim() && !hiddenIds.has(it.id))
    .sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))
    .map(coverOfWork).filter(it=>{const k0='w:'+workKey(it), k1=String(it.img).split('?')[0], k2=short(it.title)+'|'+(it.category||'').trim();if(seen.has(k0)||seen.has(k1)||(short(it.title)&&seen.has(k2)))return false;seen.add(k0);seen.add(k1);seen.add(k2);return true}).slice(0,6);
  if(!latest.length) return;
  wrap.innerHTML = latest.map(it => { const cat=(it.category||'').trim(), t=short(it.title)||short(cat); return `
    <a class="sc-item" href="/works?category=${encodeURIComponent(cat)}">
      <img src="${e(it.img)}" loading="lazy" decoding="async" width="600" height="450" alt="${e(it.aiAltAr||t)} - قيصر الشام">
      <span><b>${e(t)}</b>${t!==short(cat)?`<small>${e(short(cat))}</small>`:''}</span>
    </a>`; }).join('');
  if(window.__motionShowcase) window.__motionShowcase();
  renderHomeCats();
  const old = document.getElementById('homeLatest'); if(old) old.remove(); // اندمجت بـ«أحدث أعمالنا»
}
// روابط الأقسام: من البيانات الحية — أي قسم جديد بيبين فوراً (مش بس بعد تحديث الصفحات كل 3 ساعات)
function renderHomeCats(){
  const box = document.querySelector('.sc-cats'); if(!box || !items.length) return;
  const cats = [...new Set(items.map(it=>(it.category||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  const shown = new Set([...box.querySelectorAll('a')].map(a=>a.textContent.trim()));
  const short = c => catName(c);
  cats.filter(c=>!shown.has(short(c))).forEach(c=>{ const a=document.createElement('a'); a.href='/works?category='+encodeURIComponent(c); a.textContent=short(c); box.appendChild(a); });
}
// «أحدث الإضافات»: آخر الأعمال اللي انضافت (آخر 30 يوم)، كل وحدة مع اسم قسمها ورابط القسم نفسه
function renderHomeLatest(){
  const wrap = document.getElementById('homeShowcase'); if(!wrap) return;
  let sec = document.getElementById('homeLatest');
  const short = c => catName(c);
  const fresh = items.filter(it=>it.img && (it.category||'').trim() && (Date.now()-(it.createdAt||0)) < 30*864e5)
    .sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,6);
  if(!fresh.length){ if(sec) sec.remove(); return; }
  if(!sec){ sec = document.createElement('div'); sec.id='homeLatest'; sec.innerHTML='<h3 class="sc-title" style="font-size:1.15em;margin-top:22px">🆕 أحدث الإضافات</h3><div class="sc-latest" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px"></div>';
    const cats = document.querySelector('.sc-cats'); (cats||wrap).insertAdjacentElement('afterend', sec); }
  sec.querySelector('.sc-latest').innerHTML = fresh.map(it=>{ const c=(it.category||'').trim(); return `
    <a class="sc-item" href="/works?category=${encodeURIComponent(c)}">
      <img src="${it.img}" loading="lazy" alt="${(it.aiAltAr||it.title||short(c))} - قيصر الشام">
      <span>${short(c)}</span>
    </a>`; }).join('');
}

function renderVideoShowcase(){
  const section = document.getElementById('videosSection');
  const wrap = document.getElementById('videoShowcase');
  const title = document.getElementById('videosSectionTitle');
  if(!wrap || !section) return;
  if(!videos.length){ wrap.innerHTML = ''; if(title) title.style.display = 'none'; return; }
  if(title) title.style.display = '';

  const grouped = new Map(); // اسم القسم -> قائمة فيديوهات
  videos.forEach(v=>{
    const cat = (v.category||'').trim() || 'فيديوهات عامة';
    if(!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat).push(v);
  });

  const videoCard = (v)=>`
    <div style="border-radius:10px; overflow:hidden; box-shadow:var(--shadow); aspect-ratio:16/9; background:#000;">
      <video src="${v.url}" controls preload="metadata" style="width:100%; height:100%; object-fit:contain; background:#000; display:block;"></video>
      ${v.title ? `<div style="padding:8px 10px; font-size:13px; color:var(--ink); background:#fff;">${v.title}</div>` : ''}
    </div>`;

  wrap.innerHTML = [...grouped.entries()].map(([cat, vids])=>`
    <div style="grid-column:1/-1; margin-top:18px; font-size:16px; font-weight:700; color:var(--gold-deep); border-bottom:1px solid var(--line); padding-bottom:8px;">${cat}</div>
    ${vids.map(videoCard).join('')}
  `).join('');
}

function renderAboutSection(){
  document.getElementById('aboutTitle').textContent = settings.aboutTitle || DEFAULT_SETTINGS.aboutTitle;
  document.getElementById('aboutText').textContent = settings.aboutText || DEFAULT_SETTINGS.aboutText;
  document.getElementById('contactTagline').textContent = settings.contactTagline || DEFAULT_SETTINGS.contactTagline;
  const img = document.getElementById('aboutImg');
  if(settings.aboutImg){
    img.src = settings.aboutImg;
    img.parentElement.style.display = '';
  } else {
    img.parentElement.style.display = 'none';
  }
}

// القراءة مفتوحة للجميع حسب قواعد Firestore، فما في داعي لتسجيل دخول anonymous
// حتى تظهر المعرض للزوار. التسجيل الحقيقي (Email/Password) بيصير بس لما
// الأدمن يفتح لوحة الإدارة.
fbReady = true;

// عرض فوري من آخر نسخة محفوظة بالمتصفح (لو موجودة) قبل ما نستنى Firestore،
// هذا يمنع "الومضة" (النص/الأيقونات الفارغة تتغير فجأة) عند أي زيارة بعد الأولى.
try{
  const cached = localStorage.getItem(SETTINGS_CACHE_KEY);
  if(cached){
    settings = {...DEFAULT_SETTINGS, ...JSON.parse(cached)};
    renderSocialIcons();
    renderHeroSection();
    renderAboutSection();
  }
}catch(e){}

startSync();

// ---------- overlay open/close ----------
document.querySelectorAll('[data-close]').forEach(btn=>{
  btn.addEventListener('click', ()=> document.getElementById(btn.dataset.close).classList.remove('show'));
});
document.querySelectorAll('.overlay').forEach(ov=>{
  ov.addEventListener('click', (e)=>{ if(e.target === ov) ov.classList.remove('show'); });
});

// نموذج طلب عرض السعر: بيفتح واتساب برسالة جاهزة
(function(){
  const f=document.getElementById('quoteForm'); if(!f) return;
  f.addEventListener('submit',async e=>{
    e.preventDefault(); const d=Object.fromEntries(new FormData(f).entries());
    const lines=['السلام عليكم، أرغب في الحصول على عرض سعر من قيصر الشام للحجر والرخام:','الاسم: '+d.name,'الهاتف: '+d.phone,'نوع العمل: '+d.type];
    if(d.place) lines.push('المنطقة: '+d.place); if(d.size) lines.push('القياسات: '+d.size); if(d.msg) lines.push('التفاصيل: '+d.msg);
    lines.push('(سأرسل صور المكان في هذه المحادثة)');
    window.open('https://wa.me/213541737888?text='+encodeURIComponent(lines.join('\n')+'\n\nكتالوج أعمالنا (PDF): https://cesar-alcham.com/catalogue.pdf'),'_blank');
  });
})();

/* فيديوهات النشر التلقائي: يضيفها الخادم عند حلول موعدها بلا حاجة لدخول المالك */
var SV_EXTRA=[];
var SV_DEL=new Set(); // مفاتيح الفيديوهات المحذوفة من اللوحة: لا تعود من قائمة النشر
function svMerge(list){const have=new Set(list.map(v=>videoKey(v.url))),cats=new Map();
  list.forEach(v=>{const c=String(v.category||'').trim();if(c)cats.set(c.split('|')[0].trim(),c)});
  const tt=new Set(list.map(v=>String(v.title||'').trim())),add=SV_EXTRA.filter(v=>{const t=String(v.title||'').trim();if(have.has(videoKey(v.url))||SV_DEL.has(videoKey(v.url))||tt.has(t)||(v.pubAt&&v.pubAt>Date.now()))return false;tt.add(t);return true}).map(v=>({...v,category:cats.get(v.category)||v.category}));
  return list.concat(add)}
fetch('/api/oauth/site-videos').then(r=>r.json()).then(d=>{SV_EXTRA=(d&&d.items)||[]; if(typeof window.__svRe==='function') window.__svRe();}).catch(()=>{});
