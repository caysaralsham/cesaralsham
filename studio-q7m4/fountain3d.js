// عرض ثلاثي الأبعاد دقيق للنافورة — نفس مجسّم التصدير (OBJ/STL/DXF) بالسنتيمتر وبدون أي تقريب إضافي
import * as THREE from './vendor/three-bundle.min.js?v=186';
import { buildMesh } from './mesh-export.js?v=3';
import { toGLB, toUSDZ } from './solid-export.js?v=1';
import { buildCustomerHTML } from './customer-html.js?v=4';

const ui = {};
let renderer, scene, camera, controls, raf = 0, needs = true, group, parts = [], measure = null, fit = null;

const hex = h => new THREE.Color(h);
const P = (x, y, z) => new THREE.Vector3(x, z, -y); // نفس تحويل ملف OBJ: z للأعلى

function css() {
  if (document.getElementById('f3d-css')) return;
  const s = document.createElement('style');
  s.id = 'f3d-css';
  s.textContent = `
  #f3d{position:fixed;inset:0;z-index:25;background:linear-gradient(#F7F1E6,#E8DCC6);display:none;flex-direction:column;direction:rtl;font-family:Cairo,Tahoma,sans-serif}
  #f3d.on{display:flex}
  #f3d .bar{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:10px 12px;background:#3B2414;color:#F5ECDD;flex-wrap:wrap}
  #f3d .bar b{font-size:16px}
  #f3d .g{display:flex;gap:6px;flex-wrap:wrap}
  #f3d button{font:inherit;font-weight:800;border:0;border-radius:10px;padding:8px 12px;cursor:pointer;background:#F5ECDD;color:#3B2414}
  #f3d button.on{background:#B88A2A;color:#fff}
  #f3d .main{flex:1;display:flex;min-height:0;position:relative}
  #f3d canvas{flex:1;width:100%;height:100%;display:block;touch-action:none;cursor:grab;min-width:0}
  #f3d .side{width:210px;overflow:auto;background:rgba(255,255,255,.72);padding:10px;font-size:14px;color:#3B2414;direction:ltr}
  #f3d .side>div{direction:rtl}
  #f3d .side label{display:flex;align-items:center;gap:6px;padding:3px 0;cursor:pointer}
  #f3d .dim{background:#3B2414;color:#F5ECDD;border-radius:10px;padding:8px 10px;margin-bottom:10px;line-height:1.7}
  #f3d .tip{position:absolute;bottom:10px;left:0;right:0;text-align:center;font:600 13px Cairo,Tahoma,sans-serif;color:#6B5A44;pointer-events:none}
  #f3d .read{position:absolute;top:10px;left:50%;transform:translateX(-50%);background:#3B2414;color:#fff;padding:8px 14px;border-radius:12px;font-weight:800;display:none}
  @media(max-width:640px){#f3d .main{flex-direction:column}#f3d .side{width:auto;max-height:28%}}`;
  document.head.appendChild(s);
}

function buildUI() {
  if (ui.wrap) return;
  css();
  const w = document.createElement('div');
  w.id = 'f3d';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'عرض ثلاثي الأبعاد دقيق');
  w.innerHTML = `<div class="bar"><b>عرض ثلاثي الأبعاد دقيق (سم)</b><div class="g">
      <button type="button" data-v="front">أمام</button><button type="button" data-v="side">جانب</button>
      <button type="button" data-v="top">أعلى</button><button type="button" data-v="iso">منظور</button>
      <button type="button" id="f3m">📏 قياس</button><button type="button" class="on" id="f3s">إرسال للزبون</button><button type="button" id="f3i">ملف آيفون</button><button type="button" id="f3a">ملف أندرويد</button><button type="button" class="on" id="f3h">ملف للزبون (HTML)</button><button type="button" class="on" id="f3l">رابط للزبون</button><button type="button" id="f3x">✕ رجوع</button></div></div>
    <div class="main"><canvas id="f3c"></canvas><div class="read" id="f3r"></div>
    <div class="side"><div><div class="dim" id="f3d_dim"></div><div id="f3parts"></div></div></div>
    <div class="tip" id="f3t">حرّك للدوران، كبّر بإصبعين أو بعجلة الماوس</div></div>`;
  document.body.appendChild(w);
  ui.wrap = w;
  ui.canvas = w.querySelector('#f3c');
  ui.read = w.querySelector('#f3r');
  ui.tip = w.querySelector('#f3t');
  w.querySelector('#f3x').onclick = close;
  w.querySelector('#f3i').onclick = () => giveFile('usdz');
  w.querySelector('#f3a').onclick = () => giveFile('glb');
  w.querySelector('#f3h').onclick = () => giveFile('html');
  w.querySelector('#f3l').onclick = () => giveLink();
  // الإرسال يمر من نافذة اسم الزبون ورقمه، ثم مشاركة واتساب على جهازك؛ الصورة تطلع من المجسّم بالزاوية الحالية
  w.querySelector('#f3s').onclick = () => document.getElementById('shareBtn').click();
  w.querySelectorAll('[data-v]').forEach(b => b.onclick = () => view(b.dataset.v));
  w.querySelector('#f3m').onclick = e => {
    measure.on = !measure.on;
    e.currentTarget.classList.toggle('on', measure.on);
    clearMeasure();
    ui.tip.textContent = measure.on ? 'اضغط نقطتين على المجسّم ليظهر البعد بينهما (يلتقط أقرب زاوية)' : 'حرّك للدوران، كبّر بإصبعين أو بعجلة الماوس';
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && w.classList.contains('on')) close(); });
}

function initThree() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 1, 100000);
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.addEventListener('change', () => { needs = true; });
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0x8a7a66, 1.1));
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.4);
  sun.position.set(-300, 600, 400);
  scene.add(sun);
  measure = { on: false, pts: [], objs: [] };
  const ray = new THREE.Raycaster();
  let down = null;
  ui.canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  ui.canvas.addEventListener('pointerup', e => {
    if (!measure.on || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = ui.canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(parts.filter(p => p.mesh.visible).map(p => p.mesh), false)[0];
    if (!hit) return;
    addPoint(snap(hit));
  });
  const resize = () => {
    if (!ui.wrap.classList.contains('on')) return;
    const w = ui.canvas.clientWidth, h = ui.canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needs = true;
  };
  window.addEventListener('resize', resize);
  ui.resize = resize;
}

// أقرب زاوية (رأس) من نقطة اللمس إذا كانت ضمن 3 سم، وإلا النقطة نفسها
function snap(hit) {
  const g = hit.object.geometry, pos = g.attributes.position, f = hit.face;
  let best = hit.point.clone(), bd = 3;
  for (const i of [f.a, f.b, f.c]) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(hit.object.matrixWorld);
    const d = v.distanceTo(hit.point);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}
function clearMeasure() {
  for (const o of measure.objs) { scene.remove(o); o.geometry && o.geometry.dispose(); }
  measure.objs = []; measure.pts = []; ui.read.style.display = 'none'; needs = true;
}
function addPoint(p) {
  if (measure.pts.length >= 2) clearMeasure();
  measure.pts.push(p);
  const s = new THREE.Mesh(new THREE.SphereGeometry(fit.size * 0.006, 12, 8), new THREE.MeshBasicMaterial({ color: 0xd1342b, depthTest: false }));
  s.position.copy(p); s.renderOrder = 9; scene.add(s); measure.objs.push(s);
  if (measure.pts.length === 2) {
    const [a, b] = measure.pts;
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xd1342b, depthTest: false }));
    l.renderOrder = 9; scene.add(l); measure.objs.push(l);
    const d = a.distanceTo(b), dz = Math.abs(a.y - b.y), dh = Math.hypot(a.x - b.x, a.z - b.z);
    ui.read.textContent = 'البعد: ' + d.toFixed(1) + ' سم  |  أفقي: ' + dh.toFixed(1) + '  |  عمودي: ' + dz.toFixed(1);
    ui.read.style.display = 'block';
  }
  needs = true;
}

function view(k) {
  if (!fit) return;
  const { c, dist } = fit;
  const dir = { front: [0, 0.02, 1], side: [1, 0.02, 0], top: [0, 1, 0.001], iso: [0.55, 0.38, 0.75] }[k];
  const d = new THREE.Vector3(...dir).normalize().multiplyScalar(dist);
  camera.position.copy(c).add(d);
  controls.target.copy(c);
  controls.update();
  needs = true;
}

function loop() { raf = requestAnimationFrame(loop); controls.update(); if (needs) { renderer.render(scene, camera); needs = false; } }

let cur = null;
// ملف مجسّم يفتحه هاتف الزبون: USDZ للآيفون وGLB للأندرويد. المشاركة تفتح قائمة الهاتف (واتساب)، وإلا ينزل الملف
async function giveFile(kind) {
  if (!cur) return;
  const col = n => (/^(Pool|Base)/.test(n) ? cur.model.mat : cur.model.mat2 || cur.model.mat), pick = k => (cur.mats[k] || cur.mats.beigeL || { c: '#E9DCC1' }).c;
  const objs = buildMesh(cur.model), color = n => pick(col(n));
  let bytes;
  if (kind === 'html') { try { const sc = snapshot(900, 900, 1.5); bytes = await buildCustomerHTML(cur.model, cur.mats, cur.co, sc ? sc.toDataURL('image/jpeg', 0.82) : ''); } catch (e) { console.error(e); ui.tip.textContent = 'تعذّر تجهيز ملف HTML'; return; } }
  else bytes = kind === 'usdz' ? toUSDZ(objs, color) : toGLB(objs, color);
  const name = 'fountain-3d-' + new Date().toISOString().slice(0, 10) + (kind === 'usdz' ? '.usdz' : kind === 'glb' ? '.glb' : '.html');
  const type = kind === 'usdz' ? 'model/vnd.usdz+zip' : kind === 'glb' ? 'model/gltf-binary' : 'text/html';
  const file = new File([bytes], name, { type });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  ui.tip.textContent = 'نزل الملف ' + name + ' — أرسله للزبون من واتساب كمستند';
}

// رابط يفتح في متصفح الزبون: البيانات في الجزء بعد # فلا تصل لأي خادم
async function giveLink() {
  if (!cur) return;
  const mats = {};
  for (const k of [cur.model.mat, cur.model.mat2]) if (k && cur.mats[k]) mats[k] = { c: cur.mats[k].c };
  const json = JSON.stringify({ model: cur.model, mats, co: cur.co }), enc = new TextEncoder().encode(json);
  const b64u = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  let tag = 'p.', bytes = enc;
  try { if (window.CompressionStream) { bytes = new Uint8Array(await new Response(new Blob([enc]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); tag = 'z.'; } } catch (e) { bytes = enc; tag = 'p.'; }
  const url = new URL('./view.html', import.meta.url).href.split('?')[0] + '#' + tag + b64u(bytes);
  const text = 'مجسّم ثلاثي الأبعاد من ' + (cur.co.name || '') + '، اضغط الرابط ثم حرّك المجسّم بإصبعك:\n' + url;
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); ui.tip.textContent = 'نُسخ الرابط، الصقه في واتساب'; } catch (e) { prompt('انسخ الرابط', url); }
}

export function openFountain3D(model, mats, co) {
  cur = { model, mats, co: co || { name: 'قيصر الشام للحجر والرخام', phone: '' } };
  buildUI();
  ui.wrap.classList.add('on');
  initThree();
  ui.resize();
  if (group) { scene.remove(group); group.traverse(o => o.geometry && o.geometry.dispose()); }
  clearMeasure();
  group = new THREE.Group();
  parts = [];
  const objs = buildMesh(model);
  const col = k => hex((mats[k] || mats.beigeL || { c: '#E9DCC1' }).c);
  for (const m of objs) {
    const pos = [];
    for (const q of m.f) {
      const a = m.v[q[0]], b = m.v[q[1]], c = m.v[q[2]], d = m.v[q[3]];
      for (const t of [[a, b, c], [a, c, d]]) for (const v of t) pos.push(v[0], v[2], -v[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const isPool = /^(Pool|Base)/.test(m.name);
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col(isPool ? model.mat : model.mat2 || model.mat), roughness: 0.42, metalness: 0.02, side: THREE.DoubleSide, flatShading: true }));
    mesh.name = m.name;
    group.add(mesh);
    parts.push({ name: m.name, mesh });
  }
  scene.add(group);
  const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const size = Math.max(sz.x, sz.y, sz.z);
  fit = { c, size, dist: size / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.5 };
  camera.near = Math.max(0.5, fit.dist / 300); camera.far = fit.dist * 30; camera.updateProjectionMatrix();
  controls.minDistance = fit.dist * 0.15; controls.maxDistance = fit.dist * 4;
  // أبعاد الصندوق الكلي بالسنتيمتر (طول × عرض × ارتفاع)
  ui.wrap.querySelector('#f3d_dim').innerHTML = 'الأبعاد الكلية (سم)<br>العرض: <b>' + sz.x.toFixed(1) + '</b><br>الطول: <b>' + sz.z.toFixed(1) + '</b><br>الارتفاع: <b>' + sz.y.toFixed(1) + '</b>';
  const list = ui.wrap.querySelector('#f3parts');
  list.innerHTML = '';
  for (const p of parts) {
    const l = document.createElement('label'), i = document.createElement('input');
    i.type = 'checkbox'; i.checked = true;
    i.onchange = () => { p.mesh.visible = i.checked; needs = true; };
    l.append(i, document.createTextNode(p.name));
    list.appendChild(l);
  }
  view('iso');
  window.f3dActive = true;
  window.f3dSnap = snapshot;
  if (!raf) loop();
  return { parts: parts.length, size: [sz.x, sz.z, sz.y] };
}

export function snapshot(w, h, zm) {
  if (!renderer || !window.f3dActive) return null;
  const k = Math.min(1, 2400 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
  const old = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(), asp = camera.aspect;
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  camera.aspect = W / H; const oz = camera.zoom; camera.zoom = zm || 1.1; camera.updateProjectionMatrix();
  const keep = ui.read.style.display; 
  renderer.render(scene, camera);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = '#F2E9D8'; x.fillRect(0, 0, W, H); x.drawImage(renderer.domElement, 0, 0);
  renderer.setPixelRatio(pr); renderer.setSize(old.x, old.y, false);
  camera.aspect = asp; camera.zoom = oz; camera.updateProjectionMatrix(); needs = true; ui.read.style.display = keep;
  return c;
}

export function close() {
  window.f3dActive = false;
  if (ui.wrap) ui.wrap.classList.remove('on');
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
}
