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
  // اسم القسم المعروض للزائر
  g.catName=function(c){ var a=String(c||'').replace(/\*\*/g,'').split('|')[0].trim(); return a==='منوع'?'أعمال مميزة':a; };
})(typeof window!=='undefined'?window:globalThis);
