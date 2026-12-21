/* ملفات مجسّم يفتحها الهاتف بدون برامج ثقيلة: GLB (أندرويد/ويندوز) وUSDZ (آيفون/ماك). الوحدة: متر، والمحور الرأسي Y */
const enc = new TextEncoder();

// يحوّل أجزاء buildMesh (سم، z للأعلى) إلى مثلثات (متر، y للأعلى) بدون فهرسة، بنفس تحويل ملف OBJ
function triangulate(objs, colorOf) {
  return objs.map(m => {
    const pos = [], nor = [];
    for (const q of m.f) {
      const a = m.v[q[0]], b = m.v[q[1]], c = m.v[q[2]], d = m.v[q[3]];
      for (const T of [[a, b, c], [a, c, d]]) {
        const P = T.map(v => [v[0] / 100, v[2] / 100, -v[1] / 100]);
        const u = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], w = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
        let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const l = Math.hypot(...n);
        if (l < 1e-14) continue;
        n = n.map(x => x / l);
        for (const p of P) { pos.push(...p); nor.push(...n); }
      }
    }
    return { name: m.name, pos: new Float32Array(pos), nor: new Float32Array(nor), color: colorOf(m.name) };
  });
}
const rgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

export function toGLB(objs, colorOf) {
  const parts = triangulate(objs, colorOf);
  let bin = [], off = 0;
  const views = [], accs = [], meshes = [], nodes = [], mats = [], matIdx = {};
  const push = (arr) => { const b = new Uint8Array(arr.buffer); bin.push(b); const o = off; off += b.length; return o; };
  for (const p of parts) {
    if (!p.pos.length) continue;
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.pos[i + k]); mx[k] = Math.max(mx[k], p.pos[i + k]); }
    const n = p.pos.length / 3;
    const v0 = views.length; views.push({ buffer: 0, byteOffset: push(p.pos), byteLength: p.pos.byteLength, target: 34962 });
    views.push({ buffer: 0, byteOffset: push(p.nor), byteLength: p.nor.byteLength, target: 34962 });
    const a0 = accs.length;
    accs.push({ bufferView: v0, componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx }, { bufferView: v0 + 1, componentType: 5126, count: n, type: 'VEC3' });
    if (matIdx[p.color] === undefined) { matIdx[p.color] = mats.length; const c = rgb(p.color).map(lin); mats.push({ name: 'Marble_' + p.color.replace('#', ''), doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [c[0], c[1], c[2], 1], metallicFactor: 0, roughnessFactor: 0.45 } }); }
    meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: a0, NORMAL: a0 + 1 }, material: matIdx[p.color], mode: 4 }] });
    nodes.push({ name: p.name, mesh: meshes.length - 1 });
  }
  const total = off, binBuf = new Uint8Array(total); let o = 0; for (const b of bin) { binBuf.set(b, o); o += b.length; }
  const json = { asset: { version: '2.0', generator: 'Mirsam Decor' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: mats, accessors: accs, bufferViews: views, buffers: [{ byteLength: total }] };
  let js = enc.encode(JSON.stringify(json)); const jp = (4 - js.length % 4) % 4; const jb = new Uint8Array(js.length + jp).fill(0x20); jb.set(js);
  const bp = (4 - total % 4) % 4, len = 12 + 8 + jb.length + 8 + total + bp;
  const out = new Uint8Array(len), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, len, true);
  dv.setUint32(12, jb.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(jb, 20);
  const bo = 20 + jb.length; dv.setUint32(bo, total + bp, true); dv.setUint32(bo + 4, 0x004E4942, true); out.set(binBuf, bo + 8);
  return out;
}

const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

// ملف zip بدون ضغط، وبداية بيانات كل ملف على مضاعفات 64 بايت كما يطلب USDZ
function zipStore(files) {
  const chunks = [], cd = []; let pos = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = crc32(f.data);
    let extra = (64 - ((pos + 30 + nm.length + 4) % 64)) % 64; // 4 بايت لرأس حقل الإضافة
    const ex = new Uint8Array(4 + extra); new DataView(ex.buffer).setUint16(0, 0x1986, true); new DataView(ex.buffer).setUint16(2, extra, true);
    const h = new Uint8Array(30), d = new DataView(h.buffer);
    d.setUint32(0, 0x04034b50, true); d.setUint16(4, 20, true); d.setUint16(8, 0, true); d.setUint32(14, crc, true); d.setUint32(18, f.data.length, true); d.setUint32(22, f.data.length, true); d.setUint16(26, nm.length, true); d.setUint16(28, ex.length, true);
    chunks.push(h, nm, ex, f.data); cd.push({ nm, crc, size: f.data.length, off: pos, exl: ex.length });
    pos += 30 + nm.length + ex.length + f.data.length;
  }
  const cstart = pos; let csize = 0;
  for (const e of cd) {
    const h = new Uint8Array(46), d = new DataView(h.buffer);
    d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint32(16, e.crc, true); d.setUint32(20, e.size, true); d.setUint32(24, e.size, true); d.setUint16(28, e.nm.length, true); d.setUint32(42, e.off, true);
    chunks.push(h, e.nm); csize += 46 + e.nm.length;
  }
  const end = new Uint8Array(22), d = new DataView(end.buffer);
  d.setUint32(0, 0x06054b50, true); d.setUint16(8, cd.length, true); d.setUint16(10, cd.length, true); d.setUint32(12, csize, true); d.setUint32(16, cstart, true);
  chunks.push(end);
  const tot = chunks.reduce((s, c) => s + c.length, 0), out = new Uint8Array(tot); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

export function toUSDZ(objs, colorOf) {
  const parts = triangulate(objs, colorOf).filter(p => p.pos.length);
  const f = x => +x.toFixed(6), safe = s => s.replace(/[^A-Za-z0-9_]/g, '_');
  const mats = {}; let s = '#usda 1.0\n(\n    defaultPrim = "Fountain"\n    metersPerUnit = 1\n    upAxis = "Y"\n)\n\ndef Xform "Fountain"\n{\n';
  let mi = 0; const mdefs = [];
  for (const p of parts) if (!mats[p.color]) { mats[p.color] = 'M' + (mi++); const c = rgb(p.color); mdefs.push(`        def Material "${mats[p.color]}"\n        {\n            token outputs:surface.connect = </Fountain/Materials/${mats[p.color]}/S.outputs:surface>\n            def Shader "S"\n            {\n                uniform token info:id = "UsdPreviewSurface"\n                color3f inputs:diffuseColor = (${f(c[0])}, ${f(c[1])}, ${f(c[2])})\n                float inputs:roughness = 0.45\n                float inputs:metallic = 0\n                token outputs:surface\n            }\n        }\n`); }
  s += '    def Scope "Materials"\n    {\n' + mdefs.join('') + '    }\n';
  for (const p of parts) {
    const n = p.pos.length / 3, pts = [], nor = [], idx = [], cnt = [];
    for (let i = 0; i < n; i++) { pts.push(`(${f(p.pos[i * 3])}, ${f(p.pos[i * 3 + 1])}, ${f(p.pos[i * 3 + 2])})`); nor.push(`(${f(p.nor[i * 3])}, ${f(p.nor[i * 3 + 1])}, ${f(p.nor[i * 3 + 2])})`); idx.push(i); }
    for (let i = 0; i < n / 3; i++) cnt.push(3);
    s += `    def Mesh "${safe(p.name)}" (\n        prepend apiSchemas = ["MaterialBindingAPI"]\n    )\n    {\n        int[] faceVertexCounts = [${cnt.join(', ')}]\n        int[] faceVertexIndices = [${idx.join(', ')}]\n        point3f[] points = [${pts.join(', ')}]\n        normal3f[] normals = [${nor.join(', ')}] (\n            interpolation = "vertex"\n        )\n        uniform token subdivisionScheme = "none"\n        bool doubleSided = true\n        rel material:binding = </Fountain/Materials/${mats[p.color]}>\n    }\n`;
  }
  s += '}\n';
  return zipStore([{ name: 'fountain.usda', data: enc.encode(s) }]);
}
