# 그것(정체불명의 여자) 3D 모델 생성 스크립트 — Blender(bpy)로 실행해 assets/ghost.glb를 만든다.
#   python build_ghost.py ghost_raw.glb   (bpy 5.x 모듈이 깔린 파이썬)
#   gltf-transform quantize ghost_raw.glb assets/ghost.glb --quantize-position 14 --quantize-normal 8 --quantize-texcoord 12 --quantize-weight 8
# 몸: 관절 뼈대에 Skin 모디파이어로 살을 붙이고 Subdivision으로 다듬은 한 덩어리(손가락까지)
# 머리: 얼굴 텍스처(js/kit.js faceMap)와 같은 구면 UV 위에 눈두덩·코·광대·벌어진 입을 조각, 젖은 검은 눈알과 이
# 원피스: 천 시뮬레이션으로 몸 위에 늘어뜨린다
# 머리카락: 두피에서 자라 중력으로 늘어진 젖은 가닥(띠) — 얼굴을 덮은 것(hair_veil)과 가르마로 갈라진 것(hair_part)
# 뼈대: hips-spine-chest-neck-head, 팔·다리. 머리카락은 뿌리 쪽이 head 뼈를 따라 움직인다
# 좌표: Blender는 Z가 위, 인물은 -Y를 바라본다(glTF로 내보내면 three.js에서 +Z를 바라본다)
import bpy, bmesh, math, random, sys
import numpy as np
from mathutils import Vector, Matrix

OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else 'ghost.glb'
random.seed(7); np.random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

def mat(name, col, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    return m
M_SKIN, M_FACE, M_DRESS, M_HAIR = mat('skin', (0.5, 0.5, 0.48)), mat('face', (0.8, 0.8, 0.76), 0.45), mat('dress', (0.85, 0.84, 0.8), 0.9), mat('hair', (0.02, 0.02, 0.02), 0.4)
M_SCALP = mat('scalp', (0.02, 0.02, 0.02), 0.5)
M_BLOOD = mat('blood', (0.1, 0.01, 0.01), 0.2)
M_EYE, M_TEETH, M_MOUTH = mat('eye', (0.004, 0.003, 0.003), 0.06), mat('teeth', (0.42, 0.38, 0.3), 0.5), mat('mouth', (0.03, 0.01, 0.01), 0.7)

def link(ob): scn.collection.objects.link(ob); return ob
def activate(ob):
    for o in scn.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob

# ───────── 뼈대 위치(관절)
J = {
    'hips': (0, 0.0, 0.93), 'spine': (0, 0.005, 1.06), 'chest': (0, 0.01, 1.22), 'neck': (0, 0.0, 1.42), 'head': (0, -0.012, 1.515), 'headtop': (0, -0.01, 1.74),
}
for s, k in (('L', 1), ('R', -1)):
    J |= {
        f'shoulder.{s}': (k * 0.065, 0.0, 1.405), f'upper_arm.{s}': (k * 0.19, 0.012, 1.385), f'forearm.{s}': (k * 0.235, 0.03, 1.1), f'hand.{s}': (k * 0.27, 0.0, 0.85), f'handtip.{s}': (k * 0.285, -0.005, 0.76),
        f'thigh.{s}': (k * 0.088, 0.0, 0.9), f'shin.{s}': (k * 0.078, -0.012, 0.49), f'foot.{s}': (k * 0.07, 0.02, 0.085), f'toe.{s}': (k * 0.085, -0.105, 0.02),
    }
V = lambda n: Vector(J[n])

# ───────── 몸: Skin 모디파이어용 정점·선·반지름
nodes, edges, radius = [], [], []
def node(p, r, parent=None):
    nodes.append(Vector(p)); radius.append(r)
    i = len(nodes) - 1
    if parent is not None: edges.append((parent, i))
    return i
def chain(a, pts, rs):
    prev = a
    for p, r in zip(pts, rs): prev = node(p, r, prev)
    return prev
lerp = lambda a, b, t: Vector(a).lerp(Vector(b), t)
root = node(V('hips'), (0.125, 0.095))
sp = node(lerp(J['hips'], J['spine'], 1), (0.108, 0.085), root)
ch1 = node((0, 0.01, 1.15), (0.11, 0.084), sp)
ch = node(V('chest'), (0.122, 0.09), ch1)
up = node((0, 0.008, 1.34), (0.125, 0.08), ch)
nk0 = node(V('neck'), (0.05, 0.048), up)
nk1 = node((0, -0.004, 1.47), (0.042, 0.043), nk0)
nk2 = node((0, -0.01, 1.52), (0.04, 0.042), nk1)
for s, k in (('L', 1), ('R', -1)):
    sh = node((k * 0.135, 0.006, 1.385), (0.058, 0.05), up)
    a0 = node(V(f'upper_arm.{s}'), (0.042, 0.042), sh)
    a1 = chain(a0, [lerp(J[f'upper_arm.{s}'], J[f'forearm.{s}'], t) for t in (0.3, 0.65, 0.95)], [(0.037, 0.039), (0.03, 0.033), (0.029, 0.027)])
    el = node(V(f'forearm.{s}'), (0.031, 0.028), a1)
    f1 = chain(el, [lerp(J[f'forearm.{s}'], J[f'hand.{s}'], t) for t in (0.2, 0.55, 0.9)], [(0.03, 0.026), (0.023, 0.019), (0.018, 0.013)])
    wr = node(V(f'hand.{s}'), (0.02, 0.012), f1)
    node(lerp(J[f'hand.{s}'], J[f'handtip.{s}'], 0.3), (0.017, 0.011), wr)   # 손바닥 속으로(손은 아래에서 따로 만들어 녹여 붙인다)
    # 다리
    hp = node(V(f'thigh.{s}'), (0.085, 0.085), root)
    l1 = chain(hp, [lerp(J[f'thigh.{s}'], J[f'shin.{s}'], t) for t in (0.4, 0.8)], [(0.07, 0.072), (0.055, 0.056)])
    kn = node(V(f'shin.{s}'), (0.046, 0.048), l1)
    l2 = chain(kn, [lerp(J[f'shin.{s}'], J[f'foot.{s}'], t) for t in (0.25, 0.55, 0.85)], [(0.045, 0.05), (0.036, 0.038), (0.024, 0.025)])
    an = node(V(f'foot.{s}'), (0.024, 0.028), l2)
    hl = node(V(f'foot.{s}') + Vector((0, 0.035, -0.045)), (0.026, 0.025), an)
    mid = node(lerp(J[f'foot.{s}'], J[f'toe.{s}'], 0.55) + Vector((0, 0, -0.02)), (0.036, 0.022), an)
    node(V(f'toe.{s}'), (0.032, 0.012), mid)

me = bpy.data.meshes.new('body'); me.from_pydata([tuple(p) for p in nodes], edges, []); me.update()
body = link(bpy.data.objects.new('body', me))
sk = body.modifiers.new('skin', 'SKIN'); sk.branch_smoothing = 0.6; sk.use_smooth_shade = True
for i, r in enumerate(radius): me.skin_vertices[0].data[i].radius = r
me.skin_vertices[0].data[root].use_root = True
body.modifiers.new('sub', 'SUBSURF').levels = 2
activate(body)
for m in list(body.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
# 피부 결: 아주 옅은 울퉁불퉁함(뼈가 비치는 마른 몸)
bm = bmesh.new(); bm.from_mesh(body.data)
for v in bm.verts:
    p = v.co
    n = math.sin(p.x * 61 + p.z * 23) * math.sin(p.y * 47 - p.z * 31) * 0.0012
    v.co = p + v.normal * n
    # 쇄골과 갈비뼈 윗부분이 도드라지게
    if 1.37 < p.z < 1.43 and p.y < 0 and abs(p.x) < 0.15:
        v.co.y -= 0.004 * math.exp(-((p.z - (1.405 - abs(p.x) * 0.08)) ** 2) / 0.00004)
bm.to_mesh(body.data); bm.free()
body.data.materials.append(M_SKIN)
for poly in body.data.polygons: poly.use_smooth = True

# ───────── 머리: 부호 거리장(SDF)으로 두개골·턱·광대·눈구멍·벌어진 입을 조각하고 마칭 큐브로 면을 뽑는다
# 얼굴 텍스처(js/kit.js faceMap)는 three.js 구 UV(u=0.25가 정면)에 그려져 있으므로, 같은 방향으로 투영한 UV를 준다
HC = V('head') + Vector((0, 0.0, 0.1))   # 머리 중심
ES = np.array((0.08, 0.095, 0.122))       # 텍스처 투영용 타원(x, 깊이, 높이)
def fdir(fu, fv):  # 얼굴 텍스처 좌표 → 머리 중심에서의 방향(Blender 축, 타원 반지름 곱함)
    u, v = (fu * 150 + 256) / 1024, (fv * 150 + 244) / 512
    x = -math.cos(u * 2 * math.pi) * math.sin(v * math.pi); y = math.cos(v * math.pi); z = math.sin(u * 2 * math.pi) * math.sin(v * math.pi)
    return np.array((x, -z, y)) * ES
def fp(fu, fv, k=1.0): return fdir(fu, fv) * k   # 머리 중심 기준 위치(k<1이면 안쪽)
def sd_ell(P, c, r):
    q = (P - c) / r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / r, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def sd_cap(P, a, b, ra, rb):
    pa, ba = P - a, b - a; h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def ssub(a, b, k): h = np.clip(0.5 - 0.5 * (a + b) / k, 0, 1); return a * (1 - h) + (-b) * h + k * h * (1 - h)   # a에서 b를 파낸다
def head_sdf(P):
    d = sd_ell(P, np.array((0, 0.016, 0.022)), np.array((0.07, 0.092, 0.082)))            # 두개골
    d = smin(d, sd_ell(P, np.array((0, -0.032, -0.03)), np.array((0.06, 0.064, 0.072))), 0.03)  # 얼굴 덩어리(위턱)
    d = smin(d, sd_ell(P, np.array((0, -0.04, -0.108)), np.array((0.043, 0.05, 0.038))), 0.025)  # 아래턱(빠진 듯 길게 처짐)
    d = smin(d, sd_ell(P, fp(0, 1.3, 0.93), np.array((0.017, 0.015, 0.016))), 0.014)          # 뾰족한 턱끝
    for k in (-1, 1):
        d = smin(d, sd_ell(P, fp(k * 0.58, 0.06, 0.9), np.array((0.018, 0.013, 0.01))), 0.012)  # 툭 불거진 광대
        d = smin(d, sd_ell(P, fp(k * 0.38, -0.42, 0.92), np.array((0.022, 0.009, 0.007))), 0.014)  # 눈썹뼈
        d = smin(d, sd_cap(P, fp(k * 0.75, 0.6, 0.86), fp(k * 0.55, 1.08, 0.88), 0.012, 0.009), 0.02)  # 턱선
    d = smin(d, sd_cap(P, fp(0, -0.22, 0.96), fp(0, 0.22, 1.07), 0.0058, 0.008), 0.012)        # 콧대
    d = smin(d, sd_ell(P, fp(0, 0.25, 1.04), np.array((0.01, 0.009, 0.008))), 0.008)          # 코끝
    for k in (-1, 1):
        d = smin(d, sd_ell(P, fp(k * 0.13, 0.3, 1.0), np.array((0.007, 0.007, 0.006))), 0.006)  # 콧방울
        d = ssub(d, sd_ell(P, fp(k * 0.42, -0.1, 0.99), np.array((0.023, 0.031, 0.019))), 0.011)  # 해골처럼 깊은 눈구멍
        d = smin(d, sd_ell(P, fp(k * 0.42, -0.2, 0.86), np.array((0.021, 0.011, 0.006))), 0.008)   # 무겁게 처진 윗눈꺼풀
        d = ssub(d, sd_ell(P, fp(k * 0.66, 0.48, 1.05), np.array((0.022, 0.026, 0.03))), 0.018)   # 살이 빠져 꺼진 볼
        d = ssub(d, sd_cap(P, fp(k * 0.24, 0.66, 1.0), fp(k * 0.64, 0.34, 0.99), 0.0024, 0.0012), 0.002)  # 입가에서 볼로 찢어진 상처
        d = ssub(d, sd_ell(P, fp(k * 0.98, -0.3, 1.04), np.array((0.016, 0.02, 0.024))), 0.02)  # 관자놀이
        d = ssub(d, sd_ell(P, fp(k * 0.09, 0.32, 1.06), np.array((0.0035, 0.004, 0.003))), 0.003)  # 콧구멍
    d = smin(d, sd_ell(P, fp(0, 0.6, 1.0), np.array((0.021, 0.008, 0.004))), 0.006)            # 말라붙은 얇은 윗입술
    d = smin(d, sd_ell(P, fp(0, 1.13, 0.98), np.array((0.019, 0.008, 0.005))), 0.006)          # 아랫입술
    d = ssub(d, sd_ell(P, fp(0, 0.88, 0.97), np.array((0.018, 0.047, 0.027))), 0.006)          # 턱이 빠진 듯 길게 벌어진 입
    d = smin(d, sd_cap(P, np.array((0, 0.014, -0.05)), np.array((0, 0.008, -0.13)), 0.033, 0.034), 0.03)  # 목 뿌리(몸 목과 겹친다)
    return d
def head_mesh():
    from skimage.measure import marching_cubes
    st = 0.002; lo = np.array((-0.105, -0.135, -0.165)); n = np.ceil((np.array((0.105, 0.125, 0.135)) - lo) / st).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * st for i in range(3)], indexing='ij'), -1)
    F = head_sdf(g.reshape(-1, 3)).reshape(n)
    vs, fs, _, _ = marching_cubes(F, 0.0, spacing=(st, st, st))
    vs = vs + lo
    me = bpy.data.meshes.new('head'); me.from_pydata([tuple(v) for v in vs], [], [tuple(f[::-1]) for f in fs]); me.update()
    ob = link(bpy.data.objects.new('head', me))
    dm = ob.modifiers.new('dec', 'DECIMATE'); dm.ratio = 0.16
    sm = ob.modifiers.new('sm', 'SMOOTH'); sm.factor = 0.5; sm.iterations = 3
    activate(ob)
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    for poly in me.polygons: poly.use_smooth = True
    me.materials.append(M_FACE)
    return ob
def sphere_uv(me, center, scale):  # three.js 구 UV와 같은 투영(UV는 Blender식으로 저장 → glTF로 나가며 뒤집혀 three식이 된다)
    uvl = me.uv_layers.new(name='UVMap')
    def uvof(co):
        q = (np.array(co) - center) / scale; tx, ty, tz = q[0], q[2], -q[1]; L = math.sqrt(tx * tx + ty * ty + tz * tz) or 1
        th = math.acos(max(-1, min(1, ty / L))); u = (math.atan2(tz, -tx) / (2 * math.pi)) % 1
        return u, th / math.pi
    for poly in me.polygons:
        uv = [uvof(me.vertices[me.loops[li].vertex_index].co) for li in poly.loop_indices]
        us = [a for a, _ in uv]
        if max(us) - min(us) > 0.5: uv = [(a + 1 if a < 0.5 else a, b) for a, b in uv]
        for li, (a, b) in zip(poly.loop_indices, uv): uvl.data[li].uv = (a, b)
head = head_mesh(); head.location = HC
activate(head); bpy.ops.object.transform_apply(location=True)
def face_point(fu, fv, k=1.0): return HC + Vector(fp(fu, fv, k))
# 젖은 검은 눈알: 깊은 눈구멍 안쪽에 박힌다
EYES = []
for k in (-1, 1):
    c = face_point(k * 0.42, -0.1, 0.76)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.0118, location=c)
    e = bpy.context.active_object; e.name = f'eye.{"L" if k > 0 else "R"}'; e.scale = (1, 0.85, 0.85); e.data.materials.append(M_EYE)
    for p in e.data.polygons: p.use_smooth = True
    EYES.append(c)
# 입 안: 검붉은 안쪽과 고르지 않은 이
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.022, location=face_point(0, 0.84, 0.72))
mo = bpy.context.active_object; mo.name = 'mouth'; mo.scale = (0.85, 0.8, 1.5); mo.data.materials.append(M_MOUTH)
mo.location = face_point(0, 0.88, 0.7); mo.scale = (0.85, 0.8, 1.8)
top, bot = face_point(0, 0.63, 0.93), face_point(0, 1.12, 0.92)
for row, base, sgn in ((0, top, -1), (1, bot, 1)):   # 누렇고 길쭉한 이가 제멋대로 나고, 몇 개는 빠졌다
    for i in range(-5, 6):
        if random.random() < 0.22: continue
        L = 0.006 + random.random() * 0.006
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.0021, radius2=0.0007, depth=L, location=base + Vector((i * 0.0036, 0.003 + abs(i) * 0.0019, sgn * L * 0.4)))
        t = bpy.context.active_object; t.name = f'tooth{row}{i}'; t.scale = (1, 0.75, 1)
        t.rotation_euler = (math.pi * (row == 0) + random.uniform(-0.2, 0.2), random.uniform(-0.3, 0.3), 0); t.data.materials.append(M_TEETH)
parts = [o for o in scn.objects if o.name.startswith(('eye.', 'mouth', 'tooth'))]
activate(parts[0])
for o in parts: o.select_set(True)
bpy.ops.object.join(); inner = bpy.context.active_object; inner.name = 'headparts'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# ───────── 손: 기존 코드 모델의 손 모양(손바닥과 마디가 셋인 긴 손가락, 끝이 안으로 굽는다)
# 손가락은 Skin 모디파이어(굵기가 둥글어 방향이 상관없다), 손바닥은 납작한 타원. 아래에서 몸과 함께 녹인다
hand_parts, BLOOD = [], []
for s, k in (('L', 1), ('R', -1)):
    w0 = V(f'hand.{s}'); hdir = (V(f'handtip.{s}') - w0).normalized()
    pdir = Vector((-k * math.sin(0.5), math.cos(0.5), 0)); pdir = (pdir - hdir * pdir.dot(hdir)).normalized()   # 손바닥이 보는 쪽(몸 안쪽 뒤)
    sdir = hdir.cross(pdir).normalized()                                                                       # 손가락이 늘어서는 쪽
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1, location=w0 + hdir * 0.05)
    palm = bpy.context.active_object; palm.name = f'palm.{s}'
    palm.matrix_world = Matrix.Translation(w0 + hdir * 0.05) @ Matrix((sdir * 0.034, pdir * 0.0125, hdir * 0.055)).transposed().to_4x4()
    hand_parts.append(palm)
    fn, fe, fr, ROOTS = [], [], [], []
    def fnode(p, r, par=None):
        fn.append(Vector(p)); fr.append(r); i = len(fn) - 1
        if par is not None: fe.append((par, i))
        return i
    for f in range(4):   # 검지~새끼: 길이 비, 조금씩 벌어진다
        ln = [0.92, 1.05, 1.0, 0.82][f] * 1.25; spread = (f - 1.5) * 0.07
        d = (hdir * math.cos(spread) + sdir * math.sin(spread)).normalized()
        p = w0 + hdir * 0.088 + sdir * (f - 1.5) * 0.0185 - pdir * 0.002; prev = fnode(p - d * 0.012, 0.0085); ROOTS.append(prev)
        prev = fnode(p, 0.0078, prev); curl = 0
        for kk, L in enumerate((0.048, 0.032, 0.026)):
            curl += (0.25 if kk == 0 else 0.42 + kk * 0.08)
            dd = (d * math.cos(curl) + pdir * math.sin(curl)).normalized()
            r0 = 0.0072 - kk * 0.0011
            p = p + dd * (L * ln * 0.5); prev = fnode(p, r0 * 0.88, prev)       # 마디 사이는 가늘고
            p = p + dd * (L * ln * 0.5); prev = fnode(p, r0 * (1.0 if kk < 2 else 0.75), prev)   # 마디는 불거진다
        if f % 2: BLOOD.append((p.copy(), s))
    ts = sdir if sdir.y < 0 else -sdir   # 엄지는 앞쪽
    p = w0 + hdir * 0.03 + ts * 0.026 + pdir * 0.004; prev = fnode(p, 0.0105); ROOTS.append(prev)
    d = (hdir * 0.75 + ts * 0.55 + pdir * 0.2).normalized()
    for L, r0 in ((0.045, 0.0088), (0.035, 0.0072)):
        p = p + d * L; prev = fnode(p, r0, prev); d = (d * math.cos(0.4) + pdir * math.sin(0.4)).normalized()
    me_f = bpy.data.meshes.new('fingers'); me_f.from_pydata([tuple(v) for v in fn], fe, []); me_f.update()
    fo = link(bpy.data.objects.new(f'fingers.{s}', me_f))
    skm = fo.modifiers.new('skin', 'SKIN'); skm.branch_smoothing = 0.3
    for i, r in enumerate(fr): me_f.skin_vertices[0].data[i].radius = (r, r)
    for i in ROOTS: me_f.skin_vertices[0].data[i].use_root = True   # 손가락마다 따로 떨어진 사슬이라 시작점이 하나씩 있어야 한다
    fo.modifiers.new('sub', 'SUBSURF').levels = 2
    activate(fo)
    for m in list(fo.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    hand_parts.append(fo)

# ───────── 몸·머리·손을 한 덩어리로 녹인다(복셀 리메시): 목과 손목에 이음매가 남지 않는다
activate(body); head.select_set(True)
for o in hand_parts: o.select_set(True)
bpy.ops.object.join(); body = bpy.context.active_object; body.name = 'body'
rm = body.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.0019; rm.adaptivity = 0
activate(body); bpy.ops.object.modifier_apply(modifier='rm')
# 얼굴은 덜, 몸은 더 문질러 각진 면을 없앤 뒤 줄인다
vg_body = body.vertex_groups.new(name='smooth_body')
vg_body.add([v.index for v in body.data.vertices if (v.co - HC).length > 0.15 or v.co.z < HC.z - 0.14], 1.0, 'REPLACE')
sm = body.modifiers.new('sm', 'SMOOTH'); sm.factor = 0.6; sm.iterations = 6; sm.vertex_group = 'smooth_body'; bpy.ops.object.modifier_apply(modifier='sm')
sm = body.modifiers.new('sm2', 'SMOOTH'); sm.factor = 0.3; sm.iterations = 1; bpy.ops.object.modifier_apply(modifier='sm2')
body.vertex_groups.remove(body.vertex_groups['smooth_body'])
dm = body.modifiers.new('dec', 'DECIMATE'); dm.ratio = 0.1; bpy.ops.object.modifier_apply(modifier='dec')
sm = body.modifiers.new('sm3', 'SMOOTH'); sm.factor = 0.25; sm.iterations = 2; bpy.ops.object.modifier_apply(modifier='sm3')
body.data.materials.clear()
for m_ in (M_SKIN, M_FACE, M_SCALP): body.data.materials.append(m_)
for poly in body.data.polygons: poly.use_smooth = True
def in_face(co, nrm):   # 얼굴 텍스처를 쓰는 머리 부분(턱 밑까지)
    r = Vector(co) - HC
    if r.length > 0.2: return False
    if r.z > -0.085: return True
    return r.z > -0.155 and (nrm.z < -0.35 or r.y < -0.05)
FACE_I, SCALP_I = 1, 2
for poly in body.data.polygons:
    if in_face(poly.center, poly.normal): poly.material_index = FACE_I
head = inner

# ───────── 뼈대(armature)
arm_data = bpy.data.armatures.new('rig'); rig = link(bpy.data.objects.new('rig', arm_data))
activate(rig); bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones
def bone(name, a, b, parent=None, connect=False):
    x = eb.new(name); x.head = V(a) if isinstance(a, str) else Vector(a); x.tail = V(b) if isinstance(b, str) else Vector(b)
    if parent: x.parent = eb[parent]; x.use_connect = connect
    return x
bone('hips', 'hips', 'spine'); bone('spine', 'spine', 'chest', 'hips', True); bone('chest', 'chest', 'neck', 'spine', True)
bone('neck', 'neck', 'head', 'chest', True); bone('head', 'head', 'headtop', 'neck', True)
for s in ('L', 'R'):
    bone(f'shoulder.{s}', 'neck', f'upper_arm.{s}', 'chest'); eb[f'shoulder.{s}'].head = Vector(J[f'shoulder.{s}'])
    bone(f'upper_arm.{s}', f'upper_arm.{s}', f'forearm.{s}', f'shoulder.{s}', True); bone(f'forearm.{s}', f'forearm.{s}', f'hand.{s}', f'upper_arm.{s}', True)
    bone(f'hand.{s}', f'hand.{s}', f'handtip.{s}', f'forearm.{s}', True)
    bone(f'thigh.{s}', f'thigh.{s}', f'shin.{s}', 'hips'); bone(f'shin.{s}', f'shin.{s}', f'foot.{s}', f'thigh.{s}', True); bone(f'foot.{s}', f'foot.{s}', f'toe.{s}', f'shin.{s}', True)
bpy.ops.object.mode_set(mode='OBJECT')

# 몸 무게: 뼈 열(heat)로 자동
activate(body); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
# 머리: 전부 head 뼈
def rig_fixed(ob, weights_fn):
    for g in list(ob.vertex_groups): ob.vertex_groups.remove(g)
    groups = {}
    for v in ob.data.vertices:
        for bn, w in weights_fn(v.co):
            if w <= 0: continue
            if bn not in groups: groups[bn] = ob.vertex_groups.new(name=bn)
            groups[bn].add([v.index], w, 'REPLACE')
    ob.parent = rig; md = ob.modifiers.new('rig', 'ARMATURE'); md.object = rig
def head_w(p):  # 목 뿌리는 목 뼈와 섞어 고개를 숙여도 몸 목과 어긋나지 않게
    z = p.z - HC.z
    if z > -0.06 or p.y < HC.y - 0.035: return [('head', 1.0)]
    t = min(1, (-0.06 - z) / 0.07); return [('head', 1 - t), ('neck', t)]
rig_fixed(head, lambda p: [('head', 1.0)])   # 눈알·입 안·이
# 얼굴은 head 뼈만 따른다(목 뼈가 섞이면 고개를 숙일 때 얼굴이 일그러진다). 목 쪽으로 내려가며 자동 무게와 섞는다
gidx = {g.name: g for g in body.vertex_groups}
for v in body.data.vertices:
    z = v.co.z - HC.z
    if z < -0.12 or (v.co - HC).length > 0.2: continue
    t = 1.0 if z > -0.07 else (z + 0.12) / 0.05
    old = {body.vertex_groups[g.group].name: g.weight for g in v.groups}
    for n, w in old.items(): gidx[n].add([v.index], w * (1 - t), 'REPLACE')
    if 'head' not in gidx: gidx['head'] = body.vertex_groups.new(name='head')
    gidx['head'].add([v.index], old.get('head', 0) * (1 - t) + t, 'REPLACE')

# UV: 몸은 펼침(피부 텍스처는 고르게 퍼진 그림이라 어떤 펼침이든 된다), 얼굴은 구 투영(얼굴 텍스처와 맞게)
for poly in body.data.polygons: poly.select = poly.material_index == 0
activate(body); bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01); bpy.ops.object.mode_set(mode='OBJECT')
def sphere_uv_faces(me, center, scale, mats):
    uvl = me.uv_layers.active
    def uvof(co):
        q = (np.array(co) - center) / scale; tx, ty, tz = q[0], q[2], -q[1]; L = math.sqrt(tx * tx + ty * ty + tz * tz) or 1
        th = math.acos(max(-1, min(1, ty / L))); u = (math.atan2(tz, -tx) / (2 * math.pi)) % 1
        return u, th / math.pi
    for poly in me.polygons:
        if poly.material_index not in mats: continue
        uv = [uvof(me.vertices[me.loops[li].vertex_index].co) for li in poly.loop_indices]
        us = [a for a, _ in uv]
        if max(us) - min(us) > 0.5: uv = [(a + 1 if a < 0.5 else a, b) for a, b in uv]
        for li, (a, b) in zip(poly.loop_indices, uv): uvl.data[li].uv = (a, b)
sphere_uv_faces(body.data, np.array(HC), ES, (FACE_I,))

from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
def bvh_of(obs):
    dg = bpy.context.evaluated_depsgraph_get(); vs, fs = [], []
    for ob in obs:
        e = ob.evaluated_get(dg); m = e.to_mesh(); M = e.matrix_world; o = len(vs)
        vs += [M @ v.co for v in m.vertices]; fs += [[o + i for i in p.vertices] for p in m.polygons]; e.to_mesh_clear()
    return BVHTree.FromPolygons(vs, fs)

# ───────── 원피스: 몸에 맞춘 통을 만든 뒤 천 시뮬레이션으로 늘어뜨린다(젖은 천처럼 무겁게)
def no_arms_bvh():  # 팔을 뺀 몸(원피스 모양을 잡을 때 팔에 걸리지 않게)
    me = body.data; arm_g = {g.index for g in body.vertex_groups if g.name.split('.')[0] in ('upper_arm', 'forearm', 'hand', 'shoulder')}
    keep = set()
    for v in me.vertices:
        wa = sum(g.weight for g in v.groups if g.group in arm_g); wt = sum(g.weight for g in v.groups)
        if wt == 0 or wa / wt < 0.5: keep.add(v.index)
    vs = [v.co.copy() for v in me.vertices]; fs = [list(p.vertices) for p in me.polygons if all(i in keep for i in p.vertices)]
    return BVHTree.FromPolygons(vs, fs)
def make_dress():
    tree = no_arms_bvh(); NA, rows = 72, 48; z0, z1 = 1.355, 0.46
    vs, uvs = [], []
    for j in range(rows):
        t = j / (rows - 1)
        for i in range(NA):
            a = i / NA * 2 * math.pi; d = Vector((math.sin(a), -math.cos(a), 0))   # a=0이 정면(-Y)
            zt = z0 - 0.045 * max(0, math.cos(a)) ** 3 - 0.015 * max(0, -math.cos(a)) ** 2   # 앞이 둥글게 파인 목선
            z = zt + (z1 - zt) * t
            o = Vector((0, 0.01, z)); hit = tree.ray_cast(o, d, 0.4)       # 몸통 안에서 밖으로(팔은 맞지 않는다)
            r_body = hit[3] if hit[0] else 0.0
            if z < 0.92:   # 다리 사이: 바깥에서 쏴서 다리 바깥쪽 살까지
                h2 = tree.ray_cast(o + d * 0.4, -d, 0.4); r_body = (0.4 - h2[3]) if h2[0] else r_body
            flare = 0.135 + 0.06 * max(0, (0.95 - z)) / 0.5                          # 엉덩이 아래로 살짝 퍼지는 치마
            r = max(r_body + 0.012, flare if z < 0.95 else 0) if z < 1.0 else r_body + (0.006 if j < 4 else 0.01)
            if z >= 1.0 and not hit[0]: r = 0.135
            vs.append(o + d * r); uvs.append((i / NA, 1 - t))
    faces = [(j * NA + i, j * NA + (i + 1) % NA, (j + 1) * NA + (i + 1) % NA, (j + 1) * NA + i) for j in range(rows - 1) for i in range(NA)]
    me = bpy.data.meshes.new('dress'); me.from_pydata([tuple(v) for v in vs], [], faces); me.update()
    ob = link(bpy.data.objects.new('dress', me))
    uvl = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:   # 이음매(뒤쪽)에서 u가 1로 이어지게
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index; u, v = uvs[vi]
            if u == 0 and any(me.vertices[x].index % NA == NA - 1 for x in poly.vertices): u = 1.0
            uvl.data[li].uv = (u, 1 - v)   # glTF로 나가며 뒤집혀 three식(v=0이 밑단)이 된다
    pin = ob.vertex_groups.new(name='pin'); pin.add([j * NA + i for j in range(3) for i in range(NA)], 1.0, 'REPLACE')
    return ob, NA, rows
dress, DNA, DROWS = make_dress()
col = body.modifiers.new('col', 'COLLISION'); body.collision.thickness_outer = 0.004; body.collision.cloth_friction = 20
cl = dress.modifiers.new('cloth', 'CLOTH'); cs = cl.settings
cs.quality = 8; cs.mass = 0.6; cs.tension_stiffness = 25; cs.compression_stiffness = 25; cs.bending_stiffness = 0.15; cs.air_damping = 2
cs.vertex_group_mass = 'pin'; cl.collision_settings.distance_min = 0.004; cl.collision_settings.use_self_collision = False
cs.shrink_min = 0.03   # 젖어 오그라든 천이 몸에 달라붙게
scn.frame_start, scn.frame_end = 1, 70
for f in range(1, 71): scn.frame_set(f)
activate(dress); bpy.ops.object.modifier_apply(modifier='cloth')
body.modifiers.remove(body.modifiers['col'])
# 찢긴 밑단: 아래 몇 줄을 들쭉날쭉하게 잘라낸다
bm = bmesh.new(); bm.from_mesh(dress.data); bm.verts.ensure_lookup_table()
kill = []
for i in range(DNA):
    a = i / DNA * 2 * math.pi; cut = int(2 + 5 * abs(math.sin(a * 5.3) * 0.6 + math.sin(a * 13.7) * 0.3 + math.sin(a * 2.1) * 0.4))
    kill += [bm.verts[(DROWS - 1 - r) * DNA + i] for r in range(min(cut, 8))]
bmesh.ops.delete(bm, geom=list(set(kill)), context='VERTS')
bm.to_mesh(dress.data); bm.free()
sol = dress.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.003; sol.offset = 1
activate(dress); bpy.ops.object.modifier_apply(modifier='sol')
for p in dress.data.polygons: p.use_smooth = True
dress.data.materials.append(M_DRESS)
# 어깨끈: 앞 목선에서 어깨를 넘어 등으로
def strap(k):
    tree = no_arms_bvh(); pts = []
    for t in np.linspace(0, 1, 14):
        a = math.pi * t; y = -0.075 * math.cos(a); x = k * (0.085 + 0.012 * math.sin(a))
        hit = tree.ray_cast(Vector((x, y, 1.6)), Vector((0, 0, -1)), 0.5)
        pts.append(hit[0] + Vector((0, 0, 0.004)) if hit[0] else Vector((x, y, 1.35)))
    vs = []
    for p in pts: vs += [p + Vector((-0.008, 0, 0)), p + Vector((0.008, 0, 0))]
    fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]
    me = bpy.data.meshes.new('strap'); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
    o = link(bpy.data.objects.new('strap', me)); uvl = me.uv_layers.new(name='UVMap')
    for l in me.loops: uvl.data[l.index].uv = (0.25, 0.05)
    o.data.materials.append(M_DRESS)
    for p in me.polygons: p.use_smooth = True
    return o
for k in (-1, 1):
    st = strap(k); activate(dress); st.select_set(True); bpy.ops.object.join()
dress = bpy.context.active_object; dress.name = 'dress'

# 무게 옮기기: 가장 가까운 몸 정점들의 무게를 거리로 섞어 받는다
def transfer_weights(dst, src, k=8, only=None):
    names = [g.name for g in src.vertex_groups]; W = np.zeros((len(src.data.vertices), len(names)))
    for v in src.data.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    kd = KDTree(len(src.data.vertices))
    for v in src.data.vertices: kd.insert(v.co, v.index)
    kd.balance()
    for g in list(dst.vertex_groups): dst.vertex_groups.remove(g)
    G = [dst.vertex_groups.new(name=n) for n in names]
    for v in dst.data.vertices:
        acc = np.zeros(len(names)); tw = 0
        for co, idx, d in kd.find_n(v.co, k): w = 1 / (d + 0.01); acc += W[idx] * w; tw += w
        acc /= tw; acc[acc < 0.02] = 0; s = acc.sum() or 1
        for gi in np.nonzero(acc)[0]: G[gi].add([v.index], acc[gi] / s, 'REPLACE')
    dst.parent = rig; md = dst.modifiers.new('rig', 'ARMATURE'); md.object = rig
transfer_weights(dress, body)

# ───────── 자세: far(목이 꺾인 듯 고개를 떨군), near(고개를 꺾은 채 카메라를 올려다보는)
# 세계 축 회전으로 정한다: X+ = 앞으로 숙임, Y = 옆으로 꺾임, Z = 돌림
POSES = {
    'far': [('hips', 'X', 0.08), ('hips', 'Y', 0.035), ('spine', 'X', 0.05), ('chest', 'X', 0.05),
            ('neck', 'X', 0.42), ('head', 'X', 0.58), ('head', 'Y', -0.22),
            ('shoulder.R', 'Y', 0.1), ('shoulder.L', 'Y', -0.03), ('upper_arm.R', 'Y', -0.2), ('upper_arm.L', 'Y', 0.17), ('forearm.R', 'Y', -0.1), ('forearm.L', 'Y', 0.1),
            ('upper_arm.R', 'X', -0.05), ('upper_arm.L', 'X', -0.08), ('forearm.L', 'X', 0.34), ('forearm.R', 'X', -0.16),
            ('hand.L', 'X', -0.25), ('hand.R', 'X', -0.2), ('thigh.L', 'Y', -0.04), ('thigh.R', 'Y', 0.04), ('foot.L', 'Z', -0.3), ('foot.R', 'Z', 0.3)],
    'near': [('hips', 'X', 0.05), ('hips', 'Y', 0.03), ('spine', 'X', 0.03), ('chest', 'X', 0.04),
             ('neck', 'X', 0.22), ('head', 'X', -0.5), ('head', 'Y', -0.4),
             ('shoulder.R', 'Y', 0.1), ('upper_arm.R', 'Y', -0.2), ('upper_arm.L', 'Y', 0.17), ('forearm.R', 'Y', -0.1), ('forearm.L', 'Y', 0.1),
             ('upper_arm.R', 'X', -0.08), ('upper_arm.L', 'X', -0.1), ('forearm.L', 'X', 0.34), ('forearm.R', 'X', -0.2),
             ('hand.L', 'X', -0.25), ('hand.R', 'X', -0.2), ('thigh.L', 'Y', -0.04), ('thigh.R', 'Y', 0.04), ('foot.L', 'Z', -0.3), ('foot.R', 'Z', 0.3)],
}
def set_pose(name):
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    bpy.context.view_layer.update()
    if not name: return
    order = [b.name for b in rig.data.bones]   # 부모가 먼저
    for bn in order:
        for b2, ax, ang in POSES[name]:
            if b2 != bn: continue
            pb = rig.pose.bones[bn]; h = pb.head.copy()
            R = Matrix.Translation(h) @ Matrix.Rotation(ang, 4, ax) @ Matrix.Translation(-h)
            pb.matrix = R @ pb.matrix; bpy.context.view_layer.update()
def key_pose(name):
    set_pose(name); act = bpy.data.actions.new(name); rig.animation_data_create(); rig.animation_data.action = act
    for pb in rig.pose.bones: pb.keyframe_insert('rotation_quaternion', frame=1)
    rig.animation_data.action = None
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, act); tr.mute = True
for n in POSES: key_pose(n)

# ───────── 머리카락: 두피에서 자라 중력으로 늘어지는 젖은 가닥
# 안내 가닥(guide)을 그 자세의 몸·머리·원피스에 부딪히며 늘어뜨린 뒤, 둘레에 자식 가닥을 뭉쳐 붙이고 끝을 모은다
def face_uv_of(co):
    q = (np.array(co) - np.array(HC)) / ES; tx, ty, tz = q[0], q[2], -q[1]; L = np.linalg.norm(q)
    th = math.acos(ty / L); u = (math.atan2(tz, -tx) / (2 * math.pi)) % 1
    return (u * 1024 - 256) / 150, (th / math.pi * 512 - 244) / 150, ty / L
def is_scalp(co, margin=0.0):
    fu, fv, up = face_uv_of(co)
    if abs(fu) < 1.12 - margin and fv > -0.64 + margin: return False
    if abs(fu) < 2.3: return not (fv > 1.05 or (fv > 0.75 and abs(fu) < 1.6)) and up >= -0.55
    return fv < 1.45 and up >= -0.85   # 뒤통수는 목덜미까지
for p in body.data.polygons:
    if p.material_index == FACE_I and is_scalp(p.center, -0.08): p.material_index = SCALP_I
def scalp_roots(n, seed, front=0):
    rng = np.random.default_rng(seed); out = []; nf = 0
    me = body.data; area = np.array([p.area if p.material_index in (FACE_I, SCALP_I) else 0 for p in me.polygons]); area /= area.sum()
    while len(out) < n:
        p = me.polygons[rng.choice(len(area), p=area)]
        if me.materials[p.material_index].name not in ('face', 'scalp'): continue
        vs = [me.vertices[i].co for i in p.vertices]; w = rng.random(len(vs)); w /= w.sum()
        co = sum((v * float(wi) for v, wi in zip(vs, w)), Vector())
        if not is_scalp(co): continue
        fu, fv, _ = face_uv_of(co)
        if nf < front:   # 앞쪽 이마선 띠만 먼저 채운다
            if not (abs(fu) < 1.5 and fv < -0.52 and fv > -1.2): continue
            nf += 1
        out.append((co, Vector(p.normal), fu, fv))
    return out
def bone_mats():
    return {pb.name: (pb.matrix @ pb.bone.matrix_local.inverted()) for pb in rig.pose.bones}
def build_hair(style, seed, NG=420, CH=2, NP=16):
    set_pose(style); rng = np.random.default_rng(seed)
    tree = bvh_of([body, head, dress]); BM = bone_mats(); Mh = BM['head']
    roots = scalp_roots(NG, seed, front=NG // (4 if style == 'far' else 7)); hc = Mh @ HC; htree = bvh_of([body])
    G = np.zeros((NG, NP, 3)); Lseg = np.zeros(NG); stick = np.zeros(NG, bool)
    for gi, (co, nrm, fu, fv) in enumerate(roots):
        r = Mh @ co; n = (Mh.to_3x3() @ nrm).normalized()
        if style == 'near':   # 가르마: 가운데에서 양옆으로, 머리 기준 아래로 빗겨 내린다
            lx = (co - HC).x; side = Vector((1 if lx >= 0 else -1, 0, 0))
            back = 0.15 if gi < NG // 7 else 0.9   # 앞머리만 얼굴 옆으로, 나머지는 어깨 뒤로 넘어간다
            d = Mh.to_3x3() @ (side * 0.75 + Vector((0, back, -1)) * 0.65); d = (d - n * d.dot(n)).normalized()
            stick[gi] = abs(fu) < 1.5 and fv < -0.45 and rng.random() < (0.24 if abs(fu) < 0.9 else 0.1)   # 이마와 눈 위로 들러붙은 젖은 앞머리
            if stick[gi]: d = Mh.to_3x3() @ Vector((side.x * 0.15, -0.6, -1)).normalized(); d = (d - n * d.dot(n)).normalized()
        else:
            d = (r - hc); d = (d - n * d.dot(n)).normalized() if d.length > 0 else Vector((0, 0, -1))
            d = (d + Vector((0, 0, -0.6))).normalized()
        front = gi < NG // (4 if style == 'far' else 7)
        L = (0.4 + rng.random() * 0.16 if style == 'far' else 0.5 + rng.random() * 0.15) if front else 0.62 + rng.random() * 0.28   # 앞머리는 가슴께까지
        Lseg[gi] = L / (NP - 1)
        for k in range(NP): G[gi, k] = r + n * 0.002 + d * Lseg[gi] * k
    P, Pp = G.copy(), G.copy(); grav = np.array((0, 0, -9.8)) * (1 / 60) ** 2
    face_c = np.array(Mh @ face_point(0, 0.3, 1.05))
    for it in range(150):
        V = (P - Pp) * 0.86; Pp = P.copy(); P = P + V + grav; P[:, 0] = G[:, 0]
        for _ in range(3):
            for k in range(1, NP):   # 마디 길이
                d = P[:, k] - P[:, k - 1]; l = np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
                corr = d * (1 - Lseg[:, None] / l)
                if k == 1: P[:, k] -= corr
                else: P[:, k] -= corr * 0.5; P[:, k - 1] += corr * 0.5
            P[:, 0] = G[:, 0]
            for k in range(2, NP):   # 휨(곧게 늘어지게)
                d = P[:, k] - P[:, k - 2]; l = np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
                tgt = 2 * Lseg[:, None] * 0.97; m = (l < tgt)[:, 0]
                corr = d * (1 - tgt / l) * 0.15; P[m, k] -= corr[m]; P[m, k - 2] += corr[m] * (0 if k == 2 else 1)
            P[:, 1] = G[:, 1] * 0.6 + P[:, 1] * 0.4   # 뿌리 쪽은 두피를 따라 눕는다
        NC = 6 if style == 'near' else 3   # 젖은 머리: 뿌리 쪽 몇 마디는 두개골에 착 붙어 빗긴 모양을 유지한다
        for gi in range(NG):
            for k in range(1, NC):
                loc, nrm, _, dist = htree.find_nearest(Vector(P[gi, k]), 0.1)
                if loc is not None and dist < 0.03: P[gi, k] = np.array(loc) + np.array(nrm) * (0.0025 + 0.0005 * (gi % 4))
        for gi in np.nonzero(stick)[0]:   # 얼굴에 들러붙은 가닥: 젖어서 얼굴 살을 따라 흘러내린다
            for k in range(NC, int(NP * 0.55)):
                loc, nrm, _, dist = htree.find_nearest(Vector(P[gi, k]), 0.1)
                if loc is not None and dist < 0.06: P[gi, k] = np.array(loc) + np.array(nrm) * 0.002
        for gi in range(NG):  # 충돌: 살 바깥으로 밀어내고, 닿으면 젖은 머리처럼 붙어 미끄러지지 않는다
            for k in range(1, NP):
                loc, nrm, _, dist = tree.find_nearest(Vector(P[gi, k]), 0.05)
                if loc is None: continue
                off = 0.003 + 0.0006 * (gi % 5); v = P[gi, k] - np.array(loc); s = v @ np.array(nrm)
                if s < off: P[gi, k] = np.array(loc) + np.array(nrm) * off; Pp[gi, k] = P[gi, k] * 0.6 + Pp[gi, k] * 0.4
    # 자식 가닥: 안내 가닥 둘레에, 끝으로 갈수록 한데 뭉친다
    strands = []
    for gi in range(NG):
        strands.append((P[gi], 0.6 if stick[gi] else 1.0))
        for c in range(0 if stick[gi] else CH):
            o = rng.normal(0, 1, 3); o -= o @ np.array(roots[gi][1]) * np.array(roots[gi][1]); o = o / (np.linalg.norm(o) + 1e-9) * (0.004 + rng.random() * 0.007)
            t = np.linspace(0, 1, NP)[:, None]; clump = 1 - 0.85 * t ** 0.6
            fr = rng.normal(0, 0.0015, (NP, 3)) * t
            S = P[gi] + o * clump + fr
            Lc = 0.75 + rng.random() * 0.25; n2 = max(4, int(NP * Lc)); strands.append((S[:n2], 0.8))
    for S, _ in strands:   # 자식도 한 번 살 밖으로
        for k in range(1, len(S)):
            loc, nrm, _, _ = tree.find_nearest(Vector(S[k]), 0.03)
            if loc is not None:
                v = S[k] - np.array(loc)
                if v @ np.array(nrm) < 0.0025: S[k] = np.array(loc) + np.array(nrm) * 0.0025
    # 띠(카드)로 만든다: 폭은 살결을 따라 눕고, 끝으로 갈수록 가늘어진다
    vs, uvs, fs, ws = [], [], [], []
    for si, (S, wmul) in enumerate(strands):
        n = len(S); w0 = (0.007 + rng.random() * 0.007) * wmul; base = len(vs); u0 = rng.integers(0, 4) / 4
        for k in range(n):
            tdir = S[min(k + 1, n - 1)] - S[max(k - 1, 0)]; tdir /= np.linalg.norm(tdir) + 1e-9
            loc, nrm, _, _ = tree.find_nearest(Vector(S[k]), 0.2)
            nn = np.array(nrm) if loc is not None else np.array((0, -1, 0))
            side = np.cross(tdir, nn); side /= np.linalg.norm(side) + 1e-9
            w = w0 * (1 - 0.55 * k / max(1, n - 1))
            vs += [S[k] - side * w, S[k] + side * w]; vv = k / (NP - 1)
            uvs += [(u0, 1 - vv), (u0 + 0.25, 1 - vv)]
            # 무게: 뿌리는 머리, 몸에 닿아 늘어진 부분은 그 자리 몸을 따른다
            touch = loc is not None and (np.linalg.norm(S[k] - np.array(loc)) < 0.012) and S[k][2] < HC.z - 0.12 + (0 if style == 'near' else -0.05)
            ws.append((k / max(1, n - 1), touch, Vector(S[k])))
            if k: a = base + 2 * (k - 1); fs.append((a, a + 1, a + 3, a + 2))
    me = bpy.data.meshes.new('hair_' + style); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
    ob = link(bpy.data.objects.new('hair_' + style, me)); uvl = me.uv_layers.new(name='UVMap')
    for l in me.loops: u, v = uvs[l.vertex_index]; uvl.data[l.index].uv = (u, 1 - (1 - v))
    me.materials.append(M_HAIR)
    for p in me.polygons: p.use_smooth = True
    # 몸 무게(자세를 잡은 상태의 몸 위치 기준)를 KD 트리로
    dg = bpy.context.evaluated_depsgraph_get(); eb_ = body.evaluated_get(dg); bme = eb_.to_mesh()
    kd = KDTree(len(bme.vertices))
    for v in bme.vertices: kd.insert(v.co, v.index)
    kd.balance()
    bw = [{body.vertex_groups[g.group].name: g.weight for g in v.groups} for v in body.data.vertices]
    eb_.to_mesh_clear()
    groups = {}
    def addw(i, bn, w):
        if bn not in groups: groups[bn] = ob.vertex_groups.new(name=bn)
        groups[bn].add([i], w, 'REPLACE')
    for si, (t, touch, p) in enumerate(ws):
        W = {'head': 1.0}
        if t > 0.35:   # 늘어진 아래쪽은 목·가슴으로 조금씩 넘긴다(고개를 돌려도 어깨를 뚫지 않게)
            f = min(1, (t - 0.35) / 0.4) * (0.75 if touch else 0.35)
            acc = {}
            for co, idx, d in kd.find_n(p, 6):
                for bn, w in bw[idx].items(): acc[bn] = acc.get(bn, 0) + w / 6
            s_ = sum(acc.values()) or 1
            W = {'head': 1 - f}
            for bn, w in acc.items(): W[bn] = W.get(bn, 0) + f * w / s_
        tot = sum(W.values())
        # 자세 잡은 위치 → 원래(쉬는) 자세 위치로 되돌린다
        Mb = sum((BM[bn] * (w / tot) for bn, w in W.items()), Matrix(((0,) * 4,) * 4))
        rest = Mb.inverted() @ p
        for vi in (2 * si, 2 * si + 1):
            pass
        for bn, w in W.items():
            if w > 0.01: addw(2 * si, bn, w / tot); addw(2 * si + 1, bn, w / tot)
        ws[si] = (Mb, rest)
    for si, (Mb, rest) in enumerate(ws):
        for vi in (2 * si, 2 * si + 1): me.vertices[vi].co = Mb.inverted() @ me.vertices[vi].co
    ob.parent = rig; md = ob.modifiers.new('rig', 'ARMATURE'); md.object = rig
    set_pose(None)
    return ob
hair_far = build_hair('far', 7)
hair_near = build_hair('near', 11)

# 손끝에서 떨어지는 핏방울(hand 뼈에 붙는다)
for p, side in BLOOD:
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.0016, radius2=0.0032, depth=0.05, location=p + Vector((0, 0, -0.022)))
    b = bpy.context.active_object; b.name = 'drip'; b.data.materials.append(M_BLOOD)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.0036, location=p + Vector((0, 0, -0.048)))
    b2 = bpy.context.active_object; b2.data.materials.append(M_BLOOD)
    activate(b); b2.select_set(True); bpy.ops.object.join(); b = bpy.context.active_object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    rig_fixed(b, lambda q, side=side: [(f'hand.{side}', 1.0)])
# 눈에 맺히는 한 점의 빛(가까이 왔을 때만 런타임에서 켠다): head 뼈에 붙인다
for k, c in zip((-1, 1), EYES):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.0022, location=c + Vector((k * 0.002, -0.0115, 0.004)))
    g = bpy.context.active_object; g.name = f'glint.{"L" if k > 0 else "R"}'; g.data.materials.append(mat('glint', (0, 0, 0)))
    mw = g.matrix_world.copy(); g.parent = rig; g.parent_type = 'BONE'; g.parent_bone = 'head'; g.matrix_world = mw

set_pose(None)
for o in scn.objects:
    if o.type == 'MESH': o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=True, export_animation_mode='NLA_TRACKS',
                          export_force_sampling=True, export_optimize_animation_size=False, export_apply=False, export_yup=True,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='NONE')
print('wrote', OUT)
