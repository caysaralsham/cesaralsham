/* مجسّم النافورة بالسنتيمتر: OBJ لـ Blender وSTL لـ SketchUp */
const bez=(p0,p1,p2,p3,n=14)=>{const o=[];for(let i=1;i<=n;i++){const t=i/n,u=1-t;o.push([u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0],u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]])}return o};
function lathe(name,prof,seg=96,rs=1,rot=0){
  const pts=[];for(const p of prof){const q=pts[pts.length-1];if(!q||Math.abs(p[0]-q[0])>1e-6||Math.abs(p[1]-q[1])>1e-6)pts.push(p)}
  const n=pts.length,v=[],f=[];
  for(let i=0;i<seg;i++){const a=rot+2*Math.PI*i/seg,c=Math.cos(a),s=Math.sin(a);for(const[r,z]of pts)v.push([r*rs*c,r*rs*s,z])}
  for(let i=0;i<seg;i++){const j=(i+1)%seg;for(let k=0;k<n;k++){const k2=(k+1)%n;f.push([i*n+k,i*n+k2,j*n+k2,j*n+k])}}
  return{name,v,f}}
function box(name,x0,y0,z0,x1,y1,z1){
  const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  return{name,v,f:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]}}
function ringBox(name,ox,oy,tw,z0,z1){const ix=ox-tw,iy=oy-tw;return[box(name+'_a',-ox,-oy,z0,ox,-iy,z1),box(name+'_b',-ox,iy,z0,ox,oy,z1),box(name+'_c',-ox,-iy,z0,-ix,iy,z1),box(name+'_d',ix,-iy,z0,ox,iy,z1)]}
function colProf(style,cw){const h=cw/2;const k=style==='vase'?[[0,1],[.08,1],[.12,.6],[.3,.75],[.45,.95],[.6,.75],[.88,.6],[.92,1],[1,1]]:style==='classic'?[[0,1.1],[.06,1.1],[.1,.8],[.9,.8],[.94,1.1],[1,1.1]]:[[0,1],[1,1]];return k.map(([t,f])=>[t,f*h])}
function bowlProf(b){
  const d2=b.d/2,top=b.top,bot=b.bot,sl=b.sl,bs=b.bs,cw=b.cw,rimH=b.t-sl,wall=Math.max(3,Math.min(b.d*.06,10)),dep=Math.max(2,b.t*.6);let outer;
  if(bs==='drum'||sl<=0)outer=[[0,bot],[d2,bot],[d2,top]];
  else if(bs==='conic'){const lip=Math.max(2,rimH),half=Math.max(8,cw)/2,zl=top-lip,mz=zl-(zl-bot)*.55,dd=b.d*.07;outer=[[0,bot],[half,bot],...bez([half,bot],[half+dd,bot],[d2,mz],[d2,zl]),[d2,top]]}
  else{const rb=top-rimH,fw=cw*.45;outer=bs==='flat'?[[0,bot],[fw+(d2-fw)*.25,bot],[d2,rb],[d2,top]]:[[0,bot],[fw,bot],...bez([fw,bot],[fw+b.d*.12,bot],[d2*.98,rb-(rb-bot)*.75],[d2*.98,rb]),[d2,rb],[d2,top]]}
  const cav=[[d2-wall,top]];for(let i=1;i<=12;i++){const t=i/12,u=1-t;cav.push([u*u*(d2-wall)+2*u*t*(d2-wall),u*u*top+2*u*t*(top-dep)+t*t*(top-dep)])}
  return outer.concat(cav)}

/* ---- باسان/جرن: يُبنى من حلقات مسقط على كل ارتفاع (يخدم الدائري والبيضوي ونصف الدائرة) ---- */
const loopFull=(r,sy,cy,N=96)=>{const p=[];for(let i=0;i<N;i++){const a=2*Math.PI*i/N;p.push([r*Math.cos(a),cy+r*sy*Math.sin(a)])}return p};
const loopHalf=(r,sy,cy,Na=48,Ns=6)=>{const p=[];for(let i=0;i<=Na;i++){const a=2*Math.PI-Math.PI*i/Na;p.push([r*Math.cos(a),cy+r*sy*Math.sin(a)])}for(let k=1;k<Ns;k++)p.push([-r+2*r*k/Ns,cy]);return p};
function chain(name,levels,capFirst,capLast){
  const n=levels[0].loop.length,v=[],f=[];
  for(const L of levels)for(const[x,y]of L.loop)v.push([x,y,L.z]);
  for(let l=0;l+1<levels.length;l++)for(let k=0;k<n;k++){const k2=(k+1)%n;f.push([l*n+k,l*n+k2,(l+1)*n+k2,(l+1)*n+k])}
  const cap=(l)=>{const base=l*n;for(let k=1;k+1<n;k++)f.push([base,base+k,base+k+1,base+k+1])};
  if(capFirst)cap(0);if(capLast)cap(levels.length-1);
  return{name,v,f}}
function jurnMesh(M){
  const o=[],half=M.half,mk=(r,sy,cy)=>half?loopHalf(r,sy,cy):loopFull(r,sy,cy);
  const lv=[{loop:mk(0,M.syO,0),z:M.bH}];
  for(const[r,z]of M.outer)lv.push({loop:mk(r,M.syO,0),z});
  for(const[r,z]of M.inner)lv.push({loop:mk(r,M.syI,M.cy),z});
  const last=M.inner[M.inner.length-1];lv.push({loop:mk(0,M.syI,M.cy),z:last[1]});
  o.push(chain('PoolBody',lv,false,false));
  if(M.base)o.push(chain('BaseBlock',[{loop:mk(M.base.w/2,M.syO,0),z:0},{loop:mk(M.base.w/2,M.syO,0),z:M.base.h}],true,true));
  if(M.seat){const S=M.seat,z0=0,z1=S.h,cx=S.x,cy=S.y,pl=(r)=>loopFull(r,1,0,S.sh==='hex'?6:S.sh==='square'?4:64).map(([x,y])=>[x+cx,y+cy]);
    let a,b;if(S.sh==='square'){const w=S.w/2,d=S.d/2;a=b=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>[x+cx,y+cy])}
    else if(S.sh==='hex'){const R=S.w/Math.sqrt(3);a=b=loopFull(R,1,0,6).map(([x,y])=>[x+cx,y+cy])}
    else if(S.sh==='cone'){a=pl(S.bw/2);b=pl(S.w/2)}else a=b=pl(S.w/2);
    o.push(chain('Seat',[{loop:a,z:z0},{loop:b,z:z1}],true,true))}
  return o}
function tableMesh(M){
  const o=[],{shape:sh,L,W,H,t,base,bw,nc,inset}=M,hl=L/2,hw=W/2,h=H-t,z0=H-t,N=96;
  const sph=(nm,cx,cy,zc,r)=>{const pr=[];for(let a=0;a<=24;a++)pr.push([r*Math.sin(a*Math.PI/24),-r*Math.cos(a*Math.PI/24)]);const m=lathe(nm,pr,32);m.v=m.v.map(([x,y,z])=>[x+cx,y+cy,z+zc]);return m};
  if(sh==='round'||sh==='oval')o.push(chain('Pool_Top',[{loop:loopFull(hl,sh==='round'?1:W/L,0,N),z:z0},{loop:loopFull(hl,sh==='round'?1:W/L,0,N),z:H}],true,true));
  else o.push(box('Pool_Top',-hl,-hw,z0,hl,hw,H));
  const ph=Math.max(3,h*.04);
  if(base.startsWith('col_')){const st=base.slice(4),n=(sh==='rect'||sh==='oval')?Math.max(1,nc||1):1,cw=Math.min(bw,n>1?L*.3:L*.6),xs=n===1?[0]:[-hl*.55,hl*.55];
    xs.forEach((x,i)=>{o.push(box('Leg_plinth'+i,x-cw*.62,-cw*.62,0,x+cw*.62,cw*.62,ph));
      const pr=colProf(st==='vase'?'vase':st==='classic'?'classic':'straight',cw),hh=h-ph,m=lathe('Leg_col'+i,[[0,ph],...pr.map(([tt,r])=>[r,ph+tt*hh]),[0,ph+hh]],48);m.v=m.v.map(([a,b,c])=>[a+x,b,c]);o.push(m)})}
  else if(base==='tulip')o.push(lathe('Leg_tulip',[[0,0],[bw*.5,0],[bw*.5,6],[bw*.16,h*.22],[bw*.12,h*.45],[bw*.16,h*.8],[bw*.18,h],[0,h]],64));
  else if(base==='vase')o.push(lathe('Leg_vase',[[0,0],[bw*.45,0],[bw*.42,h*.08],[bw*.5,h*.3],[bw*.3,h*.5],[bw*.14,h*.6],[bw*.3,h],[0,h]],64));
  else if(base==='cyl'){const cw=bw*.55;o.push(lathe('Leg_cyl',[[0,0],[bw/2,0],[bw/2,Math.min(18,H*.2)],[cw/2,Math.min(18,H*.2)],[cw/2,h],[0,h]],64))}
  else if(base==='balls'){const r=Math.min(h/2,bw/3);for(const x of[-bw*.35,bw*.35])o.push(sph('Leg_ball',x,0,r,r))}
  else if(base==='legs4'){const lw=Math.max(8,Math.min(L*.12,25)),dd=Math.min(hw*.8,W*.4);for(const sd of[-1,1]){const x=sd*(hl-lw/2-(inset||0));o.push(box('Leg_'+(sd<0?'L':'R'),x-lw/2,-dd,0,x+lw/2,dd,h))}}
  else if(base==='block')o.push(box('Leg_block',-hl*.92,-hw*.92,0,hl*.92,hw*.92,h));
  return o}
export function buildMesh(M){
  if(M.kind==='jurn')return jurnMesh(M);
  if(M.kind==='table')return tableMesh(M);
  const o=[],P=M.pool;
  if(P){const{W,L,H,T,lipB,lipT,bro}=P,FT=P.FT||2,ro=W/2-bro,ri=ro-T;
    if(P.shape==='round'||P.shape==='oct'){const oc=P.shape==='oct';o.push(lathe('Pool',[[0,0],[W/2,0],[W/2,lipB],[ro,lipB],[ro,H-lipT],[W/2,H-lipT],[W/2,H],[ri,H],[ri,FT],[0,FT]],oc?8:96,oc?1/Math.cos(Math.PI/8):1,oc?Math.PI/8:0))}
    else{o.push(box('PoolFloor',-W/2,-L/2,0,W/2,L/2,FT));
      if(lipB>0&&bro>0)o.push(...ringBox('PoolLipB',W/2,L/2,bro,0,lipB));
      o.push(...ringBox('PoolWall',ro,L/2-bro,T,0,H-lipT));
      if(lipT>0)o.push(...ringBox('PoolLipT',W/2,L/2,bro+T,H-lipT,H))}}
  const B0=M.base;if(B0){const{w,h}=B0;o.push(lathe('BaseA',[[0,0],[w/2,0],[w/2,8],[0,8]],64),lathe('BaseCore',[[0,8],[w*.3,8],[w*.3,h-7],[0,h-7]],64),lathe('BaseB',[[0,h-7],[w*.4,h-7],[w*.4,h],[0,h]],64))}
  for(const b of M.bowls){
    if(!b.none&&b.colTop>b.colBot){const z0=b.colBot,h=b.colTop-z0;o.push(lathe('Column'+b.k,[[0,z0],...colProf(b.cs,b.cw).map(([t,r])=>[r,z0+t*h]),[0,z0+h]],64))}
    o.push(lathe('Bowl'+b.k,bowlProf(b),96))}
  const F=M.fin;if(F){const yb=F.yb,fr=F.fr;
    if(F.key==='sphere'){const r=fr*1.45,zc=yb+fr*.55+r;o.push(lathe('CrownCup',[[0,yb],[r*.2,yb],[r*.8,yb+fr*.55],[0,yb+fr*.55]],64));const pr=[];for(let a=0;a<=24;a++)pr.push([r*Math.sin(a*Math.PI/24),zc-r*Math.cos(a*Math.PI/24)]);o.push(lathe('Crown',pr,64))}
    else{const rx=F.w/2,rz=F.h/2,zc=yb+rz,pr=[];for(let a=0;a<=24;a++)pr.push([rx*Math.sin(a*Math.PI/24),zc-rz*Math.cos(a*Math.PI/24)]);o.push(lathe('Crown',pr,64))}}
  return o}
const tris=m=>{const t=[];for(const q of m.f){const a=m.v[q[0]],b=m.v[q[1]],c=m.v[q[2]],d=m.v[q[3]];for(const T of[[a,b,c],[a,c,d]]){const u=[T[1][0]-T[0][0],T[1][1]-T[0][1],T[1][2]-T[0][2]],w=[T[2][0]-T[0][0],T[2][1]-T[0][1],T[2][2]-T[0][2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n);if(l>1e-9)t.push([T[0],T[1],T[2],[n[0]/l,n[1]/l,n[2]/l]])}}return t};
export function toOBJ(objs){let s='# مرسم ديكور - الوحدة: سنتيمتر\n',off=0;
  for(const m of objs){s+='o '+m.name+'\n';for(const p of m.v)s+='v '+p[0].toFixed(3)+' '+p[2].toFixed(3)+' '+(-p[1]).toFixed(3)+'\n';for(const q of m.f)s+='f '+q.map(i=>i+1+off).join(' ')+'\n';off+=m.v.length}return s}
export function toSTL(objs){let s='solid fountain\n';for(const m of objs)for(const t of tris(m)){s+=' facet normal '+t[3].map(x=>x.toFixed(5)).join(' ')+'\n  outer loop\n';for(let i=0;i<3;i++)s+='   vertex '+t[i].map(x=>x.toFixed(3)).join(' ')+'\n';s+='  endloop\n endfacet\n'}return s+'endsolid fountain\n'}
export function toDXF(objs){
  const g=(c,v)=>c+'\n'+v+'\n',names=objs.map(m=>m.name);
  let s=g(0,'SECTION')+g(2,'HEADER')+g(9,'$ACADVER')+g(1,'AC1009')+g(9,'$INSUNITS')+g(70,5)+g(0,'ENDSEC');
  s+=g(0,'SECTION')+g(2,'TABLES')+g(0,'TABLE')+g(2,'LAYER')+g(70,names.length+1);
  const cols=[7,5,3,2,1,6,4,8];
  ['0',...names].forEach((n,i)=>{s+=g(0,'LAYER')+g(2,n)+g(70,0)+g(62,cols[i%cols.length])+g(6,'CONTINUOUS')});
  s+=g(0,'ENDTAB')+g(0,'ENDSEC')+g(0,'SECTION')+g(2,'ENTITIES');
  for(const m of objs)for(const q of m.f){const p=q.map(i=>m.v[i]);
    const degen=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<1e-6;
    const pts=degen(p[2],p[3])?[p[0],p[1],p[2],p[2]]:degen(p[0],p[1])?[p[1],p[2],p[3],p[3]]:p;
    s+=g(0,'3DFACE')+g(8,m.name);
    pts.forEach((v,i)=>{s+=g(10+i,v[0].toFixed(3))+g(20+i,v[1].toFixed(3))+g(30+i,v[2].toFixed(3))})}
  return s+g(0,'ENDSEC')+g(0,'EOF')}
