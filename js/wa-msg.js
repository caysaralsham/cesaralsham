// رسالة «اطلب السعر» الموحّدة في كل الموقع: اسم العمل + رابط قصير للموديل (‎/m/1039) + ما نحتاجه من الزبون.
// يستعملها الموقع وأداة البناء tools/build-seo.mjs (الدالة قائمة بذاتها لأنها تُنسخ داخل الصفحات الثابتة).
(function(g){
  g.waPriceMsg=function(name,link,fr){
    name=String(name||'').split('|')[0].replace(/\*/g,'').trim();
    var m=name.match(/(?:موديل|mod[eè]le)\s*([0-9]+)/i), u=m?'https://cesar-alcham.com/m/'+m[1]+(fr?'?l=fr':''):String(link||'');
    return (fr?'Bonjour, je souhaite connaître le prix de ce travail :':'السلام عليكم، أريد سعر هذا العمل:')+'\n*'+name+'*'+(u?'\n'+u:'')
      +(fr?'\n\nWilaya ou ville : \nDimensions ou quantité : ':'\n\nالولاية: \nالمقاس أو العدد: ');
  };
})(typeof window!=='undefined'?window:globalThis);
