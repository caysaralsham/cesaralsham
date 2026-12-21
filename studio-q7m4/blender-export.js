/* تصدير مجسّم النافورة إلى Blender: سكربت بايثون يبني النافورة بقياسات الرسم بالضبط (سم). */
const PY = String.raw`
import bpy, bmesh, math, json
S = 0.01  # سم -> متر

def hexcol(h, k=1.0):
    h = h.lstrip('#')
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    lin = lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return tuple(lin(x) * k for x in c) + (1.0,)

def setin(node, names, val):
    for n in names:
        if n in node.inputs:
            try:
                node.inputs[n].default_value = val
                return True
            except Exception:
                pass
    return False

def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return m, nt, bsdf

def marble_mat(key):
    pal = M['mats'].get(key) or M['mats']['beigeL']
    m, nt, bsdf = new_mat('Marble_' + key)
    coord = nt.nodes.new('ShaderNodeTexCoord')
    wave = nt.nodes.new('ShaderNodeTexWave')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    wave.wave_type = 'BANDS'
    wave.inputs['Scale'].default_value = 2.5
    wave.inputs['Distortion'].default_value = 14.0
    wave.inputs['Detail'].default_value = 3.0
    el = ramp.color_ramp.elements
    el[0].position = 0.86
    el[0].color = hexcol(pal['c'])
    el[1].position = 0.93
    el[1].color = hexcol(pal['c'], 0.80)
    nt.links.new(coord.outputs['Object'], wave.inputs['Vector'])
    nt.links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    setin(bsdf, ['Roughness'], 0.10)
    return m

def water_mat():
    m, nt, bsdf = new_mat('Water')
    setin(bsdf, ['Base Color'], (0.75, 0.9, 1.0, 1.0))
    setin(bsdf, ['Roughness'], 0.02)
    setin(bsdf, ['Transmission Weight', 'Transmission'], 1.0)
    setin(bsdf, ['IOR'], 1.33)
    return m

def link(ob):
    bpy.context.scene.collection.objects.link(ob)

def finish(ob, mat, smooth=True):
    me = ob.data
    if smooth and hasattr(me, 'polygons'):
        for p in me.polygons:
            p.use_smooth = True
        md = ob.modifiers.new('Edges', 'EDGE_SPLIT')
        md.split_angle = math.radians(35)
    if mat is not None:
        me.materials.append(mat)

def lathe(name, prof, mat, seg=96, rot=0.0, rscale=1.0, closed=False):
    pts = []
    for p in prof:
        if not pts or abs(p[0] - pts[-1][0]) > 1e-6 or abs(p[1] - pts[-1][1]) > 1e-6:
            pts.append(p)
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = rot + 2 * math.pi * i / seg
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((r * rscale * ca * S, r * rscale * sa * S, z * S)) for r, z in pts])
    n = len(pts)
    top = n if closed else n - 1
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(top):
            k2 = (k + 1) % n
            try:
                bm.faces.new((rings[i][k], rings[i][k2], rings[j][k2], rings[j][k]))
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    try:
        bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
    except Exception:
        pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    link(ob)
    finish(ob, mat)
    return ob

def box(name, x0, y0, z0, x1, y1, z1, mat):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = ((x0 + x1) / 2 + v.co.x * (x1 - x0)) * S
        v.co.y = ((y0 + y1) / 2 + v.co.y * (y1 - y0)) * S
        v.co.z = ((z0 + z1) / 2 + v.co.z * (z1 - z0)) * S
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    link(ob)
    finish(ob, mat, smooth=False)
    return ob

def ring_box(name, ox, oy, tw, z0, z1, mat):
    # إطار مستطيل خارجه (ox, oy) نصف الطول والعرض، وسماكته tw
    ix, iy = ox - tw, oy - tw
    box(name + '_a', -ox, -oy, z0, ox, -iy, z1, mat)
    box(name + '_b', -ox, iy, z0, ox, oy, z1, mat)
    box(name + '_c', -ox, -iy, z0, -ix, iy, z1, mat)
    box(name + '_d', ix, -iy, z0, ox, iy, z1, mat)

def tube(name, pts, rad, mat):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = rad * S
    cu.bevel_resolution = 2
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p[0] * S, p[1] * S, p[2] * S, 1.0)
    ob = bpy.data.objects.new(name, cu)
    link(ob)
    cu.materials.append(mat)

def bez(p0, p1, p2, p3, n=14):
    out = []
    for i in range(1, n + 1):
        t = i / n
        u = 1 - t
        out.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                    u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
    return out

def col_prof(style, cw):
    h = cw / 2
    if style == 'vase':
        k = [(0, 1), (.08, 1), (.12, .6), (.3, .75), (.45, .95), (.6, .75), (.88, .6), (.92, 1), (1, 1)]
    elif style == 'classic':
        k = [(0, 1.1), (.06, 1.1), (.1, .8), (.9, .8), (.94, 1.1), (1, 1.1)]
    else:
        k = [(0, 1), (1, 1)]
    return [(t, f * h) for t, f in k]

def bowl_prof(b):
    d2 = b['d'] / 2
    top = b['top']
    bot = b['bot']
    sl = b['sl']
    bs = b['bs']
    cw = b['cw']
    rimH = b['t'] - sl
    wall = max(3, min(b['d'] * .06, 10))
    dep = max(2, b['t'] * .6)
    if bs == 'drum' or sl <= 0:
        outer = [(0, bot), (d2, bot), (d2, top)]
    elif bs == 'conic':
        lip = max(2, rimH)
        half = max(8, cw) / 2
        zl = top - lip
        mz = zl - (zl - bot) * .55
        dd = b['d'] * .07
        outer = [(0, bot), (half, bot)] + bez((half, bot), (half + dd, bot), (d2, mz), (d2, zl)) + [(d2, top)]
    else:
        rb = top - rimH
        fw = cw * .45
        if bs == 'flat':
            outer = [(0, bot), (fw + (d2 - fw) * .25, bot), (d2, rb), (d2, top)]
        else:
            outer = [(0, bot), (fw, bot)] + bez((fw, bot), (fw + b['d'] * .12, bot), (d2 * .98 + (d2 - d2 * .98), rb - (rb - bot) * .75), (d2 * .98, rb)) + [(d2, rb), (d2, top)]
    cav = [(d2 - wall, top)]
    for i in range(1, 13):
        t = i / 12
        u = 1 - t
        cav.append((u * u * (d2 - wall) + 2 * u * t * (d2 - wall) + t * t * 0, u * u * top + 2 * u * t * (top - dep) + t * t * (top - dep)))
    return outer + cav, d2, wall, dep

# ---------------- الألوان والخامات ----------------
mat_pool = marble_mat(M['mat2'])
mat_main = marble_mat(M['mat'])
mat_water = water_mat()

# ---------------- الحوض ----------------
P = M.get('pool')
zw = 0
if P:
    W, L, H, T = P['W'], P['L'], P['H'], P['T']
    lb, lt, bro = P['lipB'], P['lipT'], P['bro']
    ro = W / 2 - bro
    ri = ro - T
    zw = H - 4
    if P['shape'] in ('round', 'oct'):
        seg = 96 if P['shape'] == 'round' else 8
        rs = 1.0 if P['shape'] == 'round' else 1 / math.cos(math.pi / 8)
        rot = 0.0 if P['shape'] == 'round' else math.pi / 8
        FT = P.get('FT', 2)
        prof = [(0, 0), (W / 2, 0), (W / 2, lb), (ro, lb), (ro, H - lt), (W / 2, H - lt), (W / 2, H), (ri, H), (ri, FT), (0, FT)]
        lathe('Pool', prof, mat_pool, seg=seg, rot=rot, rscale=rs, closed=True)
        lathe('PoolWater', [(0, zw - 1), (ri - .2, zw - 1), (ri - .2, zw), (0, zw)], mat_water, seg=seg, rot=rot, rscale=rs, closed=True)
    else:
        box('PoolFloor', -W / 2, -L / 2, 0, W / 2, L / 2, P.get('FT', 2), mat_pool)
        ring_box('PoolLipB', W / 2, L / 2, bro, 0, lb, mat_pool) if (lb > 0 and bro > 0) else None
        ring_box('PoolWall', ro, L / 2 - bro, T, 0, H - lt, mat_pool)
        ring_box('PoolLipT', W / 2, L / 2, bro + T, H - lt, H, mat_pool) if lt > 0 else None
        box('PoolWater', -(ri), -(L / 2 - bro - T), zw - 1, ri, L / 2 - bro - T, zw, mat_water)
if P and P.get('segN'):
    jm, jnt, jb = new_mat('Joint')
    setin(jb, ['Base Color'], hexcol('#5b5348'))
    setin(jb, ['Roughness'], 0.8)
    for k in range(P['segN']):
        th = 2 * math.pi * k / P['segN']
        r = ro + 0.05
        b = box('Joint%d' % k, -0.12, -0.12, 0, 0.12, 0.12, H - lt - lb, jm)
        b.location = (r * math.cos(th) * S, r * math.sin(th) * S, lb * S)
        b.rotation_euler = (0, 0, th)
B0 = M.get('base')
if B0:
    bw, bh = B0['w'], B0['h']
    lathe('BaseA', [(0, 0), (bw / 2, 0), (bw / 2, 8), (0, 8)], mat_main, closed=True)
    lathe('BaseCore', [(0, 8), (bw * .3, 8), (bw * .3, bh - 7), (0, bh - 7)], mat_main, closed=True)
    lathe('BaseB', [(0, bh - 7), (bw * .4, bh - 7), (bw * .4, bh), (0, bh)], mat_main, closed=True)

# ---------------- الأعمدة والصحون ----------------
for b in M['bowls']:
    k = b['k']
    if not b['none'] and b['colTop'] > b['colBot']:
        z0 = b['colBot']
        h = b['colTop'] - z0
        prof = [(0, z0)] + [(r, z0 + t * h) for t, r in col_prof(b['cs'], b['cw'])] + [(0, z0 + h)]
        lathe('Column%d' % k, prof, mat_main, seg=64)
    prof, d2, wall, dep = bowl_prof(b)
    lathe('Bowl%d' % k, prof, mat_main, seg=96, closed=True)
    if M['water']:
        r = max(1, (d2 - wall) * .92)
        zb = b['top'] - 3
        lathe('BowlWater%d' % k, [(0, zb - .8), (r, zb - .8), (r, zb), (0, zb)], mat_water, seg=64, closed=True)

# ---------------- التاج ----------------
F = M.get('fin')
z0 = M['jetZ0']
if F:
    yb, fr = F['yb'], F['fr']
    if F['key'] == 'sphere':
        r = fr * 1.45
        zc = yb + fr * .55 + r
        lathe('CrownCup', [(0, yb), (r * .2, yb), (r * .8, yb + fr * .55), (0, yb + fr * .55)], mat_main, seg=64, closed=True)
        prof = [(r * math.sin(a * math.pi / 24), zc - r * math.cos(a * math.pi / 24)) for a in range(0, 25)]
        lathe('Crown', prof, mat_main, seg=64)
    else:
        rx, rz = F['w'] / 2, F['h'] / 2
        zc = yb + rz
        prof = [(rx * math.sin(a * math.pi / 24), zc - rz * math.cos(a * math.pi / 24)) for a in range(0, 25)]
        lathe('Crown', prof, mat_main, seg=64)

# ---------------- الماء: ثقب واحد في أعلى الكرة ----------------
if M['water']:
    Jh, dx, zl = M['jetH'], M['jetDx'], M['jetZl']
    z1 = z0 + Jh
    tube('JetStem', [(0, 0, z0), (0, 0, z1)], .5, mat_water)
    for ai in range(8):
        a = 2 * math.pi * ai / 8
        ca, sa = math.cos(a), math.sin(a)
        for j in range(3):
            xe = dx * (.45 + .28 * j)
            cx = dx * (.22 + .2 * j)
            pts = []
            for i in range(0, 17):
                t = i / 16
                u = 1 - t
                x = u * u * 0 + 2 * u * t * cx + t * t * xe
                z = u * u * z1 + 2 * u * t * (z1 + Jh * .08) + t * t * zl
                pts.append((x * ca, x * sa, z))
            tube('Jet_%d_%d' % (ai, j), pts, .35 - j * .06, mat_water)

# ---------------- المكان والإضاءة والكاميرا ----------------
Wmax = M['Wmax']
Htot = M['H']
gm, gnt, gb = new_mat('Plaza')
tc = gnt.nodes.new('ShaderNodeTexCoord')
br = gnt.nodes.new('ShaderNodeTexBrick')
br.inputs['Scale'].default_value = 1.6
br.inputs['Color1'].default_value = (0.62, 0.55, 0.45, 1.0)
br.inputs['Color2'].default_value = (0.56, 0.50, 0.41, 1.0)
br.inputs['Mortar'].default_value = (0.35, 0.32, 0.28, 1.0)
gnt.links.new(tc.outputs['Object'], br.inputs['Vector'])
gnt.links.new(br.outputs['Color'], gb.inputs['Base Color'])
setin(gb, ['Roughness'], 0.35)
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
gr = bpy.context.active_object
gr.name = 'Plaza'
gr.data.materials.append(gm)

scn = bpy.context.scene
world = bpy.data.worlds.new('Sky')
world.use_nodes = True
scn.world = world
wnt = world.node_tree
bg = wnt.nodes.get('Background')
try:
    sky = wnt.nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'NISHITA'
    sky.sun_elevation = math.radians(38)
    sky.sun_rotation = math.radians(30)
    wnt.links.new(sky.outputs['Color'], bg.inputs['Color'])
except Exception:
    bg.inputs['Color'].default_value = (0.45, 0.65, 0.95, 1.0)
bg.inputs['Strength'].default_value = 1.0

sun = bpy.data.lights.new('Sun', 'SUN')
sun.energy = 4.0
sun.angle = math.radians(1.5)
so = bpy.data.objects.new('Sun', sun)
link(so)
so.rotation_euler = (math.radians(52), 0, math.radians(35))

dist = max(Wmax * 1.15, Htot * 3) * S
cam = bpy.data.cameras.new('Cam')
cam.lens = 40
co = bpy.data.objects.new('Camera', cam)
link(co)
co.location = (0, -dist, max(0.6, Htot * S * .9))
tgt = bpy.data.objects.new('Target', None)
link(tgt)
tgt.location = (0, 0, Htot * S * .35)
tc2 = co.constraints.new('TRACK_TO')
tc2.target = tgt
tc2.track_axis = 'TRACK_NEGATIVE_Z'
tc2.up_axis = 'UP_Y'
scn.camera = co

try:
    scn.view_settings.view_transform = 'Standard'
except Exception:
    pass
sun.color = (1.0, 0.93, 0.82)
bg.inputs['Strength'].default_value = 0.6
scn.render.engine = 'CYCLES'
scn.cycles.samples = 128
try:
    scn.cycles.use_denoising = True
except Exception:
    pass
scn.render.resolution_x = 1920
scn.render.resolution_y = 1080
print('تم بناء النافورة بقياسات الرسم. اضغط F12 للتصيير.')
`;

export function buildBlenderScript(model, mats) {
  const m = { ...model, mats };
  const json = JSON.stringify(m);
  return '# مرسم ديكور — قيصر الشام للحجر والرخام\n# افتح Blender > تبويب Scripting > Open > اختر هذا الملف > Run Script، ثم F12 للتصيير\n'
    + 'import json\nM = json.loads(r\'\'\'' + json + '\'\'\')\n' + PY;
}

export function downloadScript(text, name) {
  const blob = new Blob([text], { type: 'text/x-python;charset=utf-8' });
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
