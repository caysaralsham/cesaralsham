// سلوك الترويسة الموحّدة في الصفحات غير الرئيسية: تصغير عند النزول + زر القائمة بالجوال
(function(){
  var h=document.querySelector('header'); if(!h) return;
  window.addEventListener('scroll',function(){ if(window.scrollY>80) h.classList.add('scrolled'); else if(window.scrollY<20) h.classList.remove('scrolled'); },{passive:true});
  var b=document.getElementById('burgerBtn'), n=document.getElementById('navRow');
  if(b&&n) b.addEventListener('click',function(){ n.classList.toggle('open'); b.setAttribute('aria-expanded',n.classList.contains('open')?'true':'false'); });
})();
