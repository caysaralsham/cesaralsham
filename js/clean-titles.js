// تنظيف عرض العناوين وأسماء الأقسام (البيانات نفسها لا تتغيّر). يستعمله الموقع وأداة البناء tools/build-seo.mjs
(function(g){
  var C='(?:و?(?:أبيض|أسود|بيج|بني|رمادي|أخضر|أحمر|كريمي|فحمي)(?:\\s+(?:غامق|داكن|فاتح))?\\s+)';
  var MIX=new RegExp('^\\s*منوع\\s+(?:متعدد الألوان\\s+|'+C+'+)?');
  g.cleanTitle=function(t){
    if(!t) return t;
    var s=String(t).replace(/^(\s*\**\s*)فيديو\s+(?=\S)/,'$1');
    if(MIX.test(s)){
      s=s.replace(MIX,'');
      if(/^(ب(مرآة|لوحة|زخرفة|زخارف|قوس|سطح|حافة|تطعيم|أرضية|تصميم|نمط)|منقوش|لدرج)/.test(s)) s='عمل '+s;
    }
    return s;
  };
  // مفتاح ثابت للفيديو من رابطه: نسخ الملف نفسه (sm- و wd-) تعطي المفتاح ذاته
  g.videoKey=function(u){
    var f=String(u||'').split('?')[0]; try{ f=decodeURIComponent(f); }catch(e){}
    f=f.split('/').pop().replace(/\.[a-z0-9]+$/i,'').replace(/^(wd-|sm-)+/,'');
    var m=f.match(/\d{13}-\d+/)||f.match(/^[0-9a-f]{18}(?=-)/);
    return m?m[0]:f.replace(/-m$/,'');
  };
  // اسم القسم المعروض للزائر
  g.catName=function(c){ var a=String(c||'').replace(/\*\*/g,'').split('|')[0].trim(); return a==='منوع'?'أعمال مميزة':a; };
})(typeof window!=='undefined'?window:globalThis);
