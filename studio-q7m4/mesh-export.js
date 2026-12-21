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

/* ---- زخرفة الباسان: تضليع / حزام / زليج / أوراق ---- */
function jurnDecoMesh(M,mk){
  const o=[],dc=M.deco;if(!dc||dc==='none'||!M.outer||M.outer.length<2)return o;
  const P=M.outer.slice().sort((a,b)=>a[1]-b[1]),H=M.H,zb=M.bH||0,sy=M.syO||1;
  const rO=z=>{if(z<=P[0][1])return P[0][0];for(let i=0;i+1<P.length;i++){if(z<=P[i+1][1]){const u=(z-P[i][1])/((P[i+1][1]-P[i][1])||1);return P[i][0]+(P[i+1][0]-P[i][0])*u}}return P[P.length-1][0]};
  const pt=(r,a)=>[r*Math.cos(a),r*sy*Math.sin(a)];
  const dense=L=>{const r=[];for(let i=0;i+1<L.length;i++){const n=Math.max(1,Math.ceil((L[i+1][0]-L[i][0])/1.5));for(let k=0;k<n;k++){const u=k/n;r.push([L[i][0]+(L[i+1][0]-L[i][0])*u,L[i][1]+(L[i+1][1]-L[i][1])*u])}}r.push(L[L.length-1]);return r};
  const patch=(name,a0,a1,levels,e)=>{const lv=dense(levels).map(([z,hwF])=>{const r=rO(z),c=(a0+a1)/2,hw=(a1-a0)/2*hwF,K=4,out=[],inn=[];
    for(let k=0;k<=K;k++){const a=c-hw+2*hw*k/K;out.push(pt(r+e,a));inn.push(pt(Math.max(.1,r-1.5),a))}
    return{loop:out.concat(inn.reverse()),z}});return chain(name,lv,true,true)};
  const front=-Math.PI/2,Hh=H-zb;
  if(dc==='flute'){const Rm=rO(H*.5);for(let k=1;k<12;k++){const t=k/12,c=Math.acos(Math.max(-1,Math.min(1,2*t-1))),dw=1.6/Rm;
      for(const sg of(M.half?[-1]:[-1,1])){const a=sg*c;o.push(patch('Flute'+k+(sg>0?'b':'f'),a-dw,a+dw,[[zb+1,1],[H-2,1]],1.0))}}}
  if(dc==='band'){const z=H-Math.min(10,H*.25);for(let i=0;i<2;i++)o.push(chain('Bx_inkband'+i,[0,1,2,3,4].map(()=>0).map((_,j)=>{const zz=z-i*2-.6+j*.3;return{loop:mk(rO(zz)+1.2,sy,0),z:zz}}),true,true))}
  if(dc==='tiles'){const zt=H-Hh*.12,bh=Math.min(Hh*.32,2*rO(H*.5)*.14),zl=zt-bh,Rm=rO(zt);
    o.push(chain('Bx_tilebase',[zl,zt].map(zz=>({loop:mk(rO(zz)+.5,sy,0),z:zz})),true,true));
    const n=Math.max(6,Math.round(2*Math.PI*Rm/bh)),da=2*Math.PI/n;
    for(let i=0;i<n;i++){const a=i*da,c=a+da/2;o.push(patch('Bx_tile'+(i%4)+'_'+i,c-da*.34,c+da*.34,[[zl+bh*.12,1],[zt-bh*.12,1]],1.1))}}
  if(dc==='petals'){const n=7,Wt=2*rO(H*.5),ztop=H-Hh*.22;
    for(let i=0;i<n;i++){const th=(-75+150*i/(n-1))*Math.PI/180,pw=Wt/n*1.25*Math.cos(th)+Wt*.03,hw=pw/Wt,a=front+th,zr=zb+.5,lv=[];
      const zc=ztop-pw/2;lv.push([zr,1]);lv.push([(zr+zc)/2,1]);lv.push([zc,1]);for(let k=1;k<=5;k++){const u=k/5;lv.push([zc+pw/2*Math.sin(u*Math.PI/2),Math.cos(u*Math.PI/2)||.08])}
      o.push(patch('Petal'+i,a-hw,a+hw,lv.map(([z,w])=>[z,Math.max(.08,w)]),1.2))}}
  return o}
function jurnMesh(M){
  const o=[],half=M.half,mk=(r,sy,cy)=>half?loopHalf(r,sy,cy):loopFull(r,sy,cy);
  const lv=[{loop:mk(0,M.syO,0),z:M.bH}];
  for(const[r,z]of M.outer)lv.push({loop:mk(r,M.syO,0),z});
  for(const[r,z]of M.inner)lv.push({loop:mk(r,M.syI,M.cy),z});
  const last=M.inner[M.inner.length-1];lv.push({loop:mk(0,M.syI,M.cy),z:last[1]});
  o.push(chain('PoolBody',lv,false,false));
  o.push(...jurnDecoMesh(M,mk));
  if(M.base)o.push(chain('BaseBlock',[{loop:mk(M.base.w/2,M.syO,0),z:0},{loop:mk(M.base.w/2,M.syO,0),z:M.base.h}],true,true));
  if(M.seat){const S=M.seat,z0=0,z1=S.h,cx=S.x,cy=S.y,pl=(r)=>loopFull(r,1,0,S.sh==='hex'?6:S.sh==='square'?4:64).map(([x,y])=>[x+cx,y+cy]);
    let a,b;if(S.sh==='square'){const w=S.w/2,d=S.d/2;a=b=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>[x+cx,y+cy])}
    else if(S.sh==='hex'){const R=S.w/Math.sqrt(3);a=b=loopFull(R,1,0,6).map(([x,y])=>[x+cx,y+cy])}
    else if(S.sh==='cone'){a=pl(S.bw/2);b=pl(S.w/2)}else a=b=pl(S.w/2);
    o.push(chain('Seat',[{loop:a,z:z0},{loop:b,z:z1}],true,true))}
  return o}
/* ---- مغسلة: رجل أو رخامة مع باسانات (دائري/بيضوي/مستطيل بحواف مدورة) ---- */
const spN=(cx,cy,rx,ry,n,N=64)=>{const p=[];for(let i=0;i<N;i++){const a=2*Math.PI*i/N,c=Math.cos(a),s=Math.sin(a);p.push([cx+rx*Math.sign(c)*Math.abs(c)**(2/n),cy+ry*Math.sign(s)*Math.abs(s)**(2/n)])}return p};
const rectAt=(x0,x1,y0,y1,cx,cy,N=64)=>{const p=[];for(let i=0;i<N;i++){const a=2*Math.PI*i/N,dx=Math.cos(a),dy=Math.sin(a),tx=Math.abs(dx)<1e-9?1e9:(dx>0?(x1-cx)/dx:(x0-cx)/dx),ty=Math.abs(dy)<1e-9?1e9:(dy>0?(y1-cy)/dy:(y0-cy)/dy),k=Math.min(tx,ty);p.push([cx+dx*k,cy+dy*k])}return p};
function bowlSolid(name,cx,cy,rx,ry,n,zb,zt,wall){
  const lv=[{loop:spN(cx,cy,rx*.05,ry*.05,n),z:zb}],K=10;
  for(let j=0;j<=K;j++){const u=j/K,k=.35+.65*Math.sin(u*Math.PI/2);lv.push({loop:spN(cx,cy,rx*k,ry*k,n),z:zb+(zt-zb)*u})}
  const ki=Math.max(.3,1-wall/rx);
  for(let j=K;j>=0;j--){const u=j/K,k=ki*(.3+.7*Math.sin(u*Math.PI/2));lv.push({loop:spN(cx,cy,rx*k,ry*k,n),z:zb+(zt-zb)*(.06+.94*u)})}
  lv.push({loop:spN(cx,cy,rx*.05,ry*.05,n),z:zb+(zt-zb)*.06});
  return chain(name,lv,false,false)}
function bowlSunk(name,cx,cy,rx,ry,n,z1,dep){
  const lv=[],K=10;for(let j=K;j>=0;j--){const u=j/K,k=.3+.7*Math.sin(u*Math.PI/2);lv.push({loop:spN(cx,cy,rx*k,ry*k,n),z:z1-dep*(1-u)})}
  lv.push({loop:spN(cx,cy,rx*.05,ry*.05,n),z:z1-dep});return chain(name,lv,false,false)}
function slabHole(name,x0,x1,y0,y1,z0,z1,cx,cy,rx,ry,n){
  const N=64,A=spN(cx,cy,rx,ry,n,N),B=rectAt(x0,x1,y0,y1,cx,cy,N),v=[],f=[];
  for(const[x,y]of A)v.push([x,y,z1]);for(const[x,y]of B)v.push([x,y,z1]);for(const[x,y]of B)v.push([x,y,z0]);for(const[x,y]of A)v.push([x,y,z0]);
  for(let i=0;i<N;i++){const j=(i+1)%N;f.push([i,j,N+j,N+i]);f.push([3*N+i,3*N+j,2*N+j,2*N+i]);f.push([N+i,N+j,2*N+j,2*N+i]);f.push([i,j,3*N+j,3*N+i])}
  return{name,v,f}}
function lavMesh(M){
  const o=[],{H,mode}=M,cyl=(nm,prof,seg)=>lathe(nm,prof,seg);
  if(mode==='ped'){const{bd,bh,pw,pst,zT}=M;
    if(pst==='flute')o.push(cyl('Leg_flute',[[0,0],[pw*.525,0],[pw*.275,zT*.42],[pw*.625,zT],[0,zT]],48));
    else if(pst==='block')o.push(box('Leg_block',-Math.max(pw,bd+10)/2,-Math.max(pw,bd+10)/2*.8,0,Math.max(pw,bd+10)/2,Math.max(pw,bd+10)/2*.8,H-bh*.1));
    else if(pst==='column'||pst==='carved'){const pr=colProf('vase',pw);o.push(cyl('Leg_col',[[0,0],...pr.map(([tt,r])=>[r,tt*zT]),[0,zT]],48))}
    else o.push(box('Leg_plain',-pw/2,-pw/2,0,pw/2,pw/2,zT));
    if(pst!=='block'){if(M.tray){const tw=Math.max(bd+10,pw*1.6)/2;o.push(box('Leg_tray',-tw,-tw*.7,zT,tw,tw*.7,zT+4))}
      o.push(bowlSolid('Pool_Bowl',0,0,bd/2,bd/2*(M.oval?.72:1),2,H-bh,H,2.5))}
    else o.push(bowlSolid('Pool_Bowl',0,0,bd/2,bd/2*(M.oval?.72:1),2,H-bh*.9,H+1,2.5));
    return o}
  const{W,D,apr,th,xs,cy,bLen,bWid,n,sink,nb,bDep}=M,vOn=sink==='vessel'||sink==='vchisel',hl=W/2,hd=D/2;
  if(M.mount==='cab'){const ch=Math.min(55,H-th-15);o.push(box('Bx_cab',-hl+3,-hd+2,H-th-ch,hl-3,hd-2,H-th))}
  else if(M.mount==='legs'){const lw=Math.max(10,W*.1);for(const sd of[-1,1]){const x=sd*(hl-lw/2-4);o.push(box('Bx_leg'+(sd<0?'L':'R'),x-lw/2,-hd+2,0,x+lw/2,hd-2,H-th))}}
  else if(M.mount==='ped'){const pw=Math.max(16,W*.18);o.push(box('Bx_ped',-pw/2,-hd*.6,0,pw/2,hd*.6,H-th))}
  if(M.shOn)o.push(box('Pool_shelf',-hl,-hd,M.shH,hl,hd,M.shH+M.shT));
  if(M.bs>0)o.push(box('Pool_back',-hl,-hd-2,H,hl,-hd,H+M.bs));
  const z0=H-apr;
  if(vOn){o.push(box('Pool_Slab',-hl,-hd,z0,hl,hd,H));xs.forEach((x,i)=>o.push(bowlSolid('Bx_bowl'+i,x,cy,bLen/2,bWid/2,n,H,H+bDep,2.2)))}
  else{const secs=Math.max(1,nb);for(let i=0;i<secs;i++){const a=-hl+W*i/secs,b=-hl+W*(i+1)/secs;o.push(slabHole('Pool_Slab'+i,a,b,-hd,hd,z0,H,xs[i],cy,bLen/2,bWid/2,n));o.push(bowlSunk('Bx_bowl'+i,xs[i],cy,bLen/2,bWid/2,n,H,bDep))}}
  return o}
/* ---- حمّام: أرضية وجدران بفتحة الباب وباسانات على الجدران (نصف دائرة/بيضوي) مع كراسيها ---- */
function bathMesh(M){
  const o=[],{W,L,H,WT,door,dw,dh,dc,J,jL,jW,jH,jY,half,seat,sp,ftab,gob}=M;
  const toPlan=(i,t,d)=>i===1?[W-t,L-d]:i===3?[t,d]:i===2?[W-d,t]:[d,L-t];
  const outw=i=>i===1?[0,-1]:i===3?[0,1]:i===2?[-1,0]:[1,0];
  o.push(box('Pool_Floor',0,-L,-4,W,0,0));
  if(ftab)o.push(box('Bx_tab',W/2-ftab.w/2,-(L/2+ftab.l/2),0,W/2+ftab.w/2,-(L/2-ftab.l/2),1));
  if(gob&&gob.on)o.push(box('Bx_gob',W/2-gob.w/2,-(L/2+gob.l/2),0,W/2+gob.w/2,-(L/2-gob.l/2),gob.h||8));
  const wl=[0,W,L,W,L],seg=(i,t0,t1,z0,z1)=>{const a=toPlan(i,t0,0),b=toPlan(i,t1,0),c=toPlan(i,t0,-WT),d=toPlan(i,t1,-WT),xs=[a[0],b[0],c[0],d[0]],ys=[a[1],b[1],c[1],d[1]];return box('Wall'+i,Math.min(...xs),-Math.max(...ys),z0,Math.max(...xs),-Math.min(...ys),z1)};
  for(let i=1;i<=4;i++){
    if(String(door)===String(i)){const a=Math.max(0,dc-dw/2),b=Math.min(wl[i],dc+dw/2);
      const m=[];if(a>0.5)m.push(seg(i,0,a,0,H));if(b<wl[i]-.5)m.push(seg(i,b,wl[i],0,H));if(dh<H-.5)m.push(seg(i,a,b,dh,H));
      m.forEach((x,k)=>{x.name='Wall'+i+(k?'_'+k:'');o.push(x)})}
    else o.push(seg(i,0,wl[i],0,H))}
  const tf=(m,i,c,dy)=>{const pc=toPlan(i,c,0),pe=toPlan(i,c+1,0),A=[pe[0]-pc[0],pe[1]-pc[1]],n=outw(i);
    m.v=m.v.map(([x,y,z])=>{const px=pc[0]+A[0]*x+n[0]*(-(y+dy)),py=pc[1]+A[1]*x+n[1]*(-(y+dy));return[px,-py,z]});return m};
  J.forEach((j,k)=>{
    const rO=jL/2,K=10,outer=[],inner=[],wall=3,rI=rO-wall,z0=jY-jH,sy=half?jW/rO:jW/jL;
    for(let q=0;q<=K;q++){const u=q/K;outer.push([rO*(.45+.55*Math.sin(u*Math.PI/2)),z0+jH*u])}
    for(let q=K;q>=0;q--){const u=q/K;inner.push([rI*(.3+.7*Math.sin(u*Math.PI/2)),z0+(jH-1)*(.08+.92*u)])}
    const syI=half?(jW-wall)/rI:(jW-2*wall)/(2*rI);
    const dy=half?0:-jW/2;
    const jm={kind:'jurn',H:jY,bH:z0,half,syO:sy,syI,cy:half?0:0,base:null,outer,inner};
    const parts=jurnMesh(jm);
    for(const m of parts){m.name='Bx_basin'+(k+1);tf(m,j.i,j.c,dy);o.push(m)}
    if(seat&&sp){const sy2=-(jW+20+(sp.sh==='square'?sp.d:sp.sh==='hex'?sp.cc:sp.fw)/2);
      const sj=jurnMesh({kind:'jurn',H:1,bH:0,half:false,syO:1,syI:1,cy:0,base:null,outer:[[.1,0],[.2,.1]],inner:[[.1,.1]],seat:{sh:sp.sh,w:sp.w,d:sp.d,h:sp.h,bw:sp.bw,x:0,y:sy2}}).filter(m=>m.name==='Seat');
      for(const m of sj){m.name='Bx_seat'+(k+1);tf(m,j.i,j.c,0);o.push(m)}}});
  return o}
/* ---- باسان زاوية (ربع دائرة) وباسان زاوية بلوح ---- */
const seatPart=(sp,x,y)=>jurnMesh({kind:'jurn',H:1,bH:0,half:false,syO:1,syI:1,cy:0,base:null,outer:[[.1,0],[.2,.1]],inner:[[.1,.1]],seat:{sh:sp.sh,w:sp.w,d:sp.d,h:sp.h,bw:sp.bw,x,y}}).filter(m=>m.name==='Seat');
const wedge=(cx,cy,r,N=40)=>{const p=[[cx,cy]];for(let i=0;i<=N;i++){const a=Math.PI*(1.25+.5*i/N);p.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}return p};
function cornerMesh(M){
  const{Rr,H,rim,dep,seat,sp,sX}=M,r2=Math.SQRT2,o=[],K=12,bt=H-dep;
  const kk=z=>{const u=z/H,v=Math.min(1,u/.58);return .4+.6*Math.sin(v*Math.PI/2)};
  const lv=[{loop:wedge(0,0,Rr*.02),z:0}];
  for(let j=0;j<=K;j++){const z=H*j/K;lv.push({loop:wedge(0,0,Rr*kk(z)),z})}
  const ri=Rr-rim;
  for(let j=K;j>=0;j--){const u=j/K,z=bt+(H-bt)*u,k=(.45+.55*Math.sin(u*Math.PI/2));lv.push({loop:wedge(0,-rim*r2,ri*k),z})}
  lv.push({loop:wedge(0,-rim*r2,ri*.02),z:bt});
  o.push(chain('PoolBody',lv,false,false));
  if(seat&&sp)for(const m of seatPart(sp,sX,-Rr*.6)){m.name='Seat';o.push(m)}
  return o}
function cslabMesh(M){
  const{ears,Bc,Db,Rb,rimO,ts,H,D,seat,sp,sX,front}=M,N=72,o=[],cx=Bc[0],cy=-Bc[1],z0=H-ts,z1=H;
  ears.forEach((e,k)=>o.push(chain('Pool_Ear'+k,[{loop:e.map(([x,y])=>[x,-y]),z:z0},{loop:e.map(([x,y])=>[x,-y]),z:z1}],true,true)));
  const A=spN(cx,cy,Db/2,Db/2,2,N),B=spN(cx,cy,Rb,Rb,2,N),v=[],f=[];
  for(const[x,y]of A)v.push([x,y,z1]);for(const[x,y]of B)v.push([x,y,z1]);for(const[x,y]of B)v.push([x,y,z0]);for(const[x,y]of A)v.push([x,y,z0]);
  for(let i=0;i<N;i++){const j=(i+1)%N;f.push([i,j,N+j,N+i]);f.push([3*N+i,3*N+j,2*N+j,2*N+i]);f.push([N+i,N+j,2*N+j,2*N+i])}
  o.push({name:'Pool_Slab',v,f});
  const bw=Db+rimO*1.2,foot=bw*.35,top=H-ts,lv=[];
  lv.push({loop:spN(cx,cy,foot/2*.05,foot/2*.05,2,N),z:0});
  for(let j=0;j<=10;j++){const u=j/10,r=foot/2+(bw/2-foot/2)*Math.sin(u*Math.PI/2);lv.push({loop:spN(cx,cy,r,r,2,N),z:top*u})}
  lv.push({loop:spN(cx,cy,bw/2,bw/2,2,N),z:z0});
  o.push(chain('Pool_Bowl',lv,false,false));
  const cl=[],bt=H-D;for(let j=10;j>=0;j--){const u=j/10,r=Db/2*(.35+.65*Math.sin(u*Math.PI/2));cl.push({loop:spN(cx,cy,r,r,2,N),z:bt+(H-bt)*u})}
  cl.push({loop:spN(cx,cy,Db/2*.03,Db/2*.03,2,N),z:bt});o.push(chain('Pool_Cavity',cl,false,false));
  if(seat&&sp)for(const m of seatPart(sp,sX,-front*.6)){m.name='Seat';o.push(m)}
  return o}
/* ---- أعمدة / درابزين / سبالة ---- */
const mergeM=(name,arr)=>{const v=[],f=[];for(const m of arr){const o=v.length;for(const p of m.v)v.push(p);for(const q of m.f)f.push(q.map(i=>i+o))}return{name,v,f}};
const earTri=(P)=>{const n=P.length,idx=[...Array(n).keys()],tri=[];let area=0;for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1]}
  if(area<0)idx.reverse();const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const inT=(p,a,b,c)=>cr(a,b,p)>=0&&cr(b,c,p)>=0&&cr(c,a,p)>=0;let g=0;
  while(idx.length>3&&g++<5000){let cut=false;for(let i=0;i<idx.length;i++){const a=idx[(i+idx.length-1)%idx.length],b=idx[i],c=idx[(i+1)%idx.length];
    if(cr(P[a],P[b],P[c])<=1e-9)continue;let ok=true;for(const k of idx){if(k===a||k===b||k===c)continue;if(inT(P[k],P[a],P[b],P[c])){ok=false;break}}
    if(ok){tri.push([a,b,c]);idx.splice(i,1);cut=true;break}}
    if(!cut)break}
  if(idx.length===3)tri.push([idx[0],idx[1],idx[2]]);return tri};
function plate(name,P,y0,y1){ // لوح رأسي: مضلّع (x,z) بسماكة y0..y1
  const n=P.length,v=[],f=[];for(const[x,z]of P)v.push([x,y0,z]);for(const[x,z]of P)v.push([x,y1,z]);
  for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j,n+i])}
  for(const[a,b,c]of earTri(P)){f.push([a,b,c,c]);f.push([n+a,n+b,n+c,n+c])}
  return{name,v,f}}
function prism(name,xa,xb,zaA,zaB,h,y0,y1){const v=[[xa,y0,zaA],[xb,y0,zaB],[xb,y1,zaB],[xa,y1,zaA],[xa,y0,zaA+h],[xb,y0,zaB+h],[xb,y1,zaB+h],[xa,y1,zaA+h]];return{name,v,f:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]}}
function colMesh(M){
  const{shape,outer,H,bT,bH,bW,cT,cH,cW}=M,hw=outer/2,o=[],sg=shape==='round'?[64,1,0]:shape==='oct'?[8,1/Math.cos(Math.PI/8),Math.PI/8]:[4,Math.SQRT2,Math.PI/4];
  const L=(nm,pr)=>lathe(nm,pr,sg[0],sg[1],sg[2]),B=(nm,w,z0,z1)=>box(nm,-w/2,-w/2,z0,w/2,w/2,z1);
  if(bH>0){
    if(bT==='plain')o.push(B('Base_plain',bW,0,bH));
    else if(bT==='step2'){o.push(B('Base_a',bW,0,bH/2),B('Base_b',bW*.84,bH/2,bH))}
    else if(bT==='torus'){const pl=bH*.4,tw=hw+(bW/2-hw)*.75;o.push(B('Base_plinth',bW,0,pl),L('Base_torus',[[0,pl],[tw,pl],[tw*1.04,pl+(bH-pl)*.5],[tw,bH],[0,bH]]))}
    else if(bT==='attic'){const pl=bH*.3,t1=bH*.3,sc=bH*.15,t2=bH*.25,w1=hw+(bW/2-hw)*.8,w2=hw+(bW/2-hw)*.55;o.push(B('Base_plinth',bW,0,pl));
      let z=pl;o.push(L('Base_attic',[[0,z],[w1,z],[w1*1.03,z+t1/2],[w1,z+t1],[hw*1.02,z+t1+sc/2],[w2,z+t1+sc],[w2*1.03,z+t1+sc+t2/2],[w2,z+t1+sc+t2],[0,z+t1+sc+t2]]))}}
  o.push(L('Shaft',[[0,bH],[hw,bH],[hw,bH+H],[0,bH+H]]));
  const z0=bH+H;
  if(cH>0){
    if(cT==='plain')o.push(B('Cap_plain',cW,z0,z0+cH));
    else if(cT==='doric'||cT==='corinth'){const ab=cH*(cT==='doric'?.35:.2),r2=cW*(cT==='doric'?.46:.44);o.push(L('Cap_cone',[[0,z0],[hw,z0],[r2,z0+cH-ab],[0,z0+cH-ab]]),B('Cap_abacus',cW,z0+cH-ab,z0+cH))}
    else if(cT==='ionic'){const ab=cH*.25;o.push(B('Cap_body',cW*.9,z0,z0+cH-ab),B('Cap_abacus',cW,z0+cH-ab,z0+cH))}
    else if(cT==='classic'){const pl=cH*.3,t1=cH*.3,sc=cH*.15,t2=cH*.25,w1=hw+(cW/2-hw)*.8,w2=hw+(cW/2-hw)*.55;let z=z0;
      o.push(L('Cap_classic',[[0,z],[w2,z],[w2*1.03,z+t2/2],[w2,z+t2],[w1*.95,z+t2+sc],[w1*1.03,z+t2+sc+t1/2],[w1,z+t2+sc+t1],[0,z+t2+sc+t1]]),B('Cap_top',cW,z0+cH-pl,z0+cH))}}
  return o}
const BPR={vase:[[0,1],[.08,1],[.08,.75],[.12,.75],[.15,.55],[.32,.95],[.5,.7],[.68,.32],[.78,.3],[.82,.5],[.86,.5],[.88,.75],[.92,.75],[.92,1],[1,1]],
  vase2:[[0,1],[.07,1],[.07,.72],[.1,.72],[.12,.4],[.28,.9],[.42,.45],[.47,.3],[.5,.55],[.53,.3],[.58,.45],[.72,.9],[.88,.4],[.9,.72],[.93,.72],[.93,1],[1,1]],
  slim:[[0,.7],[.06,.7],[.06,.45],[.1,.45],[.12,.3],[.2,.42],[.26,.25],[.6,.22],[.75,.3],[.8,.42],[.82,.25],[.9,.3],[.92,.5],[.94,.5],[.94,.7],[1,.7]]};
function balusMesh(M){
  const{L,Hh,rise,go,pw,hrH,brH,type,geo,sp,bw,pe,cap,stair,ph}=M,tn=stair?rise/go:0,o=[],zf=x=>x*tn,hy=pw/2;
  const nSeg=Math.max(1,Math.round(L/pe)),segL=L/nSeg,posts=[];for(let i=0;i<=nSeg;i++)posts.push(i*segL);
  const postH=Math.max(Hh,ph||Math.round(Hh+hrH*.3)),capH=cap==='none'?0:cap==='ball'?pw*.9:cap==='pyr'?pw*.6:pw*.25,off=stair?rise*.15:0;
  if(stair){const n=Math.ceil(L/go)+1;for(let i=0;i<n;i++)o.push(box('Step'+i,i*go,-pw*1.2,0,(i+1)*go,pw*1.2,(i+1)*rise))}
  const bals=[];
  for(let i=0;i<nSeg;i++){const xa=posts[i]+pw/2,xb=posts[i+1]-pw/2,len=xb-xa;if(len<=2)continue;
    o.push(prism('Rail_bottom'+i,xa,xb,zf(xa)+off,zf(xb)+off,brH,-hy*.8,hy*.8));
    o.push(prism('Rail_hand'+i,xa,xb,zf(xa)+Hh-hrH,zf(xb)+Hh-hrH,hrH,-hy,hy));
    if(geo)o.push(prism('Panel'+i,xa,xb,zf(xa)+off+brH,zf(xb)+off+brH,Hh-hrH-off-brH,-hy*.3,hy*.3));
    else{const n=Math.max(1,Math.floor(len/sp)),gap=len/n,k=bw/2;
      for(let j=0;j<n;j++){const cx=xa+gap*(j+.5),zb=zf(cx)+off+brH,h=Hh-hrH-off-brH;
        if(type==='square'||type==='twist'){const w=type==='twist'?.55:.62;bals.push(box('b',cx-k*w,-k*w,zb,cx+k*w,k*w,zb+h))}
        else{const PR=BPR[type]||BPR.vase;const m=lathe('b',[[0,zb],...PR.map(([tt,r])=>[r*k,zb+h*tt]),[0,zb+h]],20);m.v=m.v.map(([a,b,c])=>[a+cx,b,c]);bals.push(m)}}}}
  if(bals.length)o.push(mergeM('Balusters',bals));
  posts.forEach((x,i)=>{const z=zf(x);o.push(box('Post'+i,x-pw/2,-hy,z,x+pw/2,hy,z+postH));
    o.push(box('PostCap'+i,x-pw*.6,-pw*.6,z+postH,x+pw*.6,pw*.6,z+postH+pw*.18));
    const zt=z+postH+pw*.18;
    if(cap==='ball'){const pr=[];for(let a=0;a<=16;a++)pr.push([pw*.34*Math.sin(a*Math.PI/16),-pw*.34*Math.cos(a*Math.PI/16)]);const m=lathe('PostBall'+i,pr,24);m.v=m.v.map(([a,b,c])=>[a+x,b,c+zt+pw*.34]);o.push(m)}
    else if(cap==='pyr'){const m=lathe('PostPyr'+i,[[pw*.55,0],[0,capH]],4,Math.SQRT2,Math.PI/4);m.v=m.v.map(([a,b,c])=>[a+x,b,c+zt]);o.push(m)}
    else if(cap==='flat')o.push(box('PostFlat'+i,x-pw*.5,-pw*.5,zt,x+pw*.5,pw*.5,zt+capH))});
  return o}
function sabilMesh(M){
  const{outline,z0,PW,BW,BH,ped,basin,depth}=M,o=[];
  o.push(plate('Pool_Panel',outline,0,6));
  const bt=ped+BH,bw=BW/2;
  if(ped>0)o.push(box('Leg_ped',-bw*.35,-depth*.6,0,bw*.35,0,ped));
  if(basin==='half'||basin==='petal'){
    const rO=bw,K=10,outer=[],inner=[],wall=2.5,zb=ped;
    for(let q=0;q<=K;q++){const u=q/K;outer.push([rO*(.3+.7*Math.sin(u*Math.PI/2)),zb+BH*u])}
    for(let q=K;q>=0;q--){const u=q/K;inner.push([(rO-wall)*(.25+.75*Math.sin(u*Math.PI/2)),zb+(BH-1)*(.1+.9*u)])}
    for(const m of jurnMesh({kind:'jurn',H:bt,bH:zb,half:true,syO:depth/rO,syI:(depth-wall)/(rO-wall),cy:0,base:null,outer,inner})){m.name='Pool_Basin';o.push(m)}}
  else{const wl=2.5,wb=basin==='pool'?1:.97,zb=ped;
    o.push(box('Pool_B_floor',-bw*wb,-depth,zb,bw*wb,0,zb+wl));
    o.push(box('Pool_B_front',-bw,-depth,zb,bw,-depth+wl,bt),box('Pool_B_l',-bw,-depth,zb,-bw+wl,0,bt),box('Pool_B_r',bw-wl,-depth,zb,bw,0,bt))}
  return o}
/* ---- إطار (شباك/باب/إطار): حلقة بين محيطين مع تعبئة وقطع إضافية ---- */
const rayPoly=(P,cx,cz,a)=>{const dx=Math.cos(a),dz=Math.sin(a);let best=1e9;
  for(let k=0;k<P.length;k++){const p=P[k],q=P[(k+1)%P.length],ex=q[0]-p[0],ez=q[1]-p[1],den=dx*ez-dz*ex;if(Math.abs(den)<1e-12)continue;
    const tt=((p[0]-cx)*ez-(p[1]-cz)*ex)/den,ss=((p[0]-cx)*dz-(p[1]-cz)*dx)/den;if(tt>1e-6&&ss>=-1e-6&&ss<=1+1e-6&&tt<best)best=tt}
  return best<1e8?[cx+dx*best,cz+dz*best]:null};
function ringMesh(M){
  const{outer,inner,depth,fill,boxes}=M,N=120,o=[];
  const xs=outer.map(p=>p[0]),zs=outer.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=Math.min(...zs)+(Math.max(...zs)-Math.min(...zs))*.45;
  const A=[],B=[];for(let i=0;i<N;i++){const a=2*Math.PI*i/N,po=rayPoly(outer,cx,cz,a),pi=rayPoly(inner,cx,cz,a);if(!po||!pi)continue;A.push(po);B.push(pi)}
  const n=A.length,v=[],f=[],y0=-depth/2,y1=depth/2;
  for(const[x,z]of A)v.push([x,y1,z]);for(const[x,z]of B)v.push([x,y1,z]);for(const[x,z]of A)v.push([x,y0,z]);for(const[x,z]of B)v.push([x,y0,z]);
  for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j,n+i]);f.push([2*n+i,2*n+j,3*n+j,3*n+i]);f.push([i,j,2*n+j,2*n+i]);f.push([n+i,n+j,3*n+j,3*n+i])}
  o.push({name:'Pool_Frame',v,f});
  if(fill)o.push(plate('Bx_fill',B,-depth*.15,depth*.15));
  for(const b of boxes||[])o.push(box(b[0],b[1],b[3],b[5],b[2],b[4],b[6]));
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
  if(M.kind==='lav')return lavMesh(M);
  if(M.kind==='column')return colMesh(M);
  if(M.kind==='balus')return balusMesh(M);
  if(M.kind==='sabil')return sabilMesh(M);
  if(M.kind==='ring')return ringMesh(M);
  if(M.kind==='multi')return M.parts.flatMap(q=>buildMesh(Object.assign({mat:M.mat,mat2:M.mat2,mat3:M.mat3,matMap:M.matMap},q)));
  if(M.kind==='boxes')return M.boxes.map(b=>box(b[0],b[1],b[3],b[5],b[2],b[4],b[6]));
  if(M.kind==='corner')return cornerMesh(M);
  if(M.kind==='cslab')return cslabMesh(M);
  if(M.kind==='bath')return bathMesh(M);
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
