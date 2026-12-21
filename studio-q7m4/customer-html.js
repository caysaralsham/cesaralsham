/* ملف HTML واحد للزبون: فيه المجسّم ومكتبة العرض، يعمل بدون إنترنت، ويحرّكه الزبون بإصبعه */
const esc = t => t.replace(/<\/script/gi, '<\\/script');
export async function buildCustomerHTML(model, mats, co, preview) {
  const [three, mesh] = await Promise.all([fetch('./vendor/three-bundle.min.js?v=186').then(r => r.text()), fetch('./mesh-export.js?v=3').then(r => r.text())]);
  const data = JSON.stringify({ model, mats, co }).replace(/</g, '\\u003c');
  const viewer = `
document.body.classList.add('js');
const D=JSON.parse(document.getElementById('d').textContent);
const U=id=>URL.createObjectURL(new Blob([document.getElementById(id).textContent.replace(/<\\\\\\/script/gi,'</script')],{type:'text/javascript'}));
(async()=>{
const T=await import(U('t3')),{buildMesh}=await import(U('m3'));
const cv=document.getElementById('c'),R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.outputColorSpace=T.SRGBColorSpace;
const S=new T.Scene(),C=new T.PerspectiveCamera(30,1,1,100000),O=new T.OrbitControls(C,cv);O.enableDamping=true;
S.add(new T.HemisphereLight(0xfff8ee,0x8a7a66,1.1));const sun=new T.DirectionalLight(0xfff3e0,2.4);sun.position.set(-300,600,400);S.add(sun);
const col=k=>new T.Color((D.mats[k]||D.mats.beigeL||{c:'#E9DCC1'}).c),g=new T.Group();
for(const m of buildMesh(D.model)){const p=[];for(const q of m.f){const a=m.v[q[0]],b=m.v[q[1]],c=m.v[q[2]],d=m.v[q[3]];for(const t of[[a,b,c],[a,c,d]])for(const v of t)p.push(v[0],v[2],-v[1])}
const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(p,3));G.computeVertexNormals();
g.add(new T.Mesh(G,new T.MeshStandardMaterial({color:col(/^(Pool|Base)/.test(m.name)?D.model.mat:(D.model.mat2||D.model.mat)),roughness:.42,metalness:.02,side:T.DoubleSide,flatShading:true})))}
S.add(g);const B=new T.Box3().setFromObject(g),c=B.getCenter(new T.Vector3()),z=B.getSize(new T.Vector3()),size=Math.max(z.x,z.y,z.z),dist=size/2/Math.tan(T.MathUtils.degToRad(C.fov/2))*1.5;
C.near=Math.max(.5,dist/300);C.far=dist*30;O.minDistance=dist*.15;O.maxDistance=dist*8;
document.getElementById('dim').textContent='العرض '+z.x.toFixed(0)+' × الطول '+z.z.toFixed(0)+' × الارتفاع '+z.y.toFixed(0)+' سم';
const view=k=>{const v={front:[0,.02,1],side:[1,.02,0],top:[0,1,.001],iso:[.55,.38,.75]}[k],d=new T.Vector3(...v).normalize().multiplyScalar(dist/Math.min(1,C.aspect));C.position.copy(c).add(d);O.target.copy(c);O.update()};
const rs=()=>{const w=cv.clientWidth,h=cv.clientHeight;R.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix()};rs();addEventListener('resize',rs);
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>view(b.dataset.v));view('iso');
(function L(){requestAnimationFrame(L);O.update();R.render(S,C)})();document.getElementById('ld').remove();document.getElementById('fb').remove();
})().catch(e=>{document.getElementById('ld').remove();document.body.classList.add('fail')});`;
  const name = co.name, phone = co.phone;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><title>${name} — مجسّم ثلاثي الأبعاد</title>
<style>*{box-sizing:border-box}html,body{margin:0;height:100%;font-family:Cairo,Tahoma,Arial,sans-serif;background:linear-gradient(#F7F1E6,#E8DCC6);color:#3B2414}body{display:flex;flex-direction:column}
.bar{background:#3B2414;color:#F5ECDD;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.bar b{font-size:16px}.bar a{color:#E3B94F;font-weight:800;text-decoration:none;direction:ltr}
.btns{display:flex;gap:6px;padding:8px 10px;flex-wrap:wrap}.btns button{font:inherit;font-weight:800;border:0;border-radius:10px;padding:8px 14px;background:#3B2414;color:#F5ECDD}
#dim{padding:0 12px 6px;font-weight:700}canvas{flex:1;width:100%;min-height:0;display:block;touch-action:none}.tip{text-align:center;padding:6px;font-size:13px;color:#6B5A44}#ld{position:absolute;top:50%;left:0;right:0;text-align:center;font-weight:700;display:none}.btns,#dim,#c,.tip{display:none}.js .btns{display:flex}.js #dim{display:block}.js #c,.js .tip{display:block}.js #ld{display:block}#fb{flex:1;overflow:auto;text-align:center;padding:10px}#fb img{max-width:100%;max-height:58vh;border-radius:14px}#fb p{margin:10px 6px;font-weight:700;line-height:1.9}.js #fb{display:none}.fail #fb{display:block}.fail .btns,.fail #dim,.fail #c,.fail .tip{display:none}</style></head>
<body><div class="bar"><b>${name}</b><a href="tel:${phone}">${phone}</a></div>
<div class="btns"><button data-v="front">أمام</button><button data-v="side">جانب</button><button data-v="top">أعلى</button><button data-v="iso">منظور</button></div>
<div id="dim"></div><canvas id="c"></canvas><div class="tip">حرّك المجسّم بإصبعك للدوران، وكبّر بإصبعين</div><div id="ld">جارٍ التحميل…</div>
<div id="fb">${preview?`<img src="${preview}" alt="">`:''}<p>هذه صورة للمجسّم. لتحريكه بإصبعك: اضغط زر المشاركة ثم «فتح في Safari» أو «حفظ في الملفات» وافتح الملف من هناك.</p></div>
<script id="d" type="application/json">${data}</script>
<script id="t3" type="text/plain">${esc(three)}</script><script id="m3" type="text/plain">${esc(mesh)}</script>
<script>${viewer}</script></body></html>`;
}
