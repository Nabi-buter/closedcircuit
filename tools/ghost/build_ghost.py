# 그것(정체불명의 여자) 3D 모델 생성 스크립트 — Blender(bpy 5.x 모듈)로 실행해 assets/ghost.glb를 만든다.
#
# 바탕 인체: MakeHuman(CC0) 기본 메시·표정·체형 타깃·머리카락·눈·이·원피스(npm 패키지 ara3d-data@1.3.0에 든 자료)
#   1) python3 -I mh_extract.py <ara3d-data>/package/assets/ human.npz "$(cat mh_mods.json)"   (체형·표정을 섞은 사람)
#   2) python build_ghost.py human.npz <ara3d-data>/package/assets/textures/ ghost_raw.glb
#   3) gltf-transform quantize ghost_raw.glb assets/ghost.glb --quantize-position 14 --quantize-normal 8 --quantize-texcoord 12 --quantize-weight 8
#
# 이 스크립트가 하는 일
#   - 실제 사람 비율의 몸·얼굴·손발(MakeHuman)을 게임 뼈대(hips-spine-chest-neck-head, 팔·다리)에 옮겨 붙인다
#   - 공포 연출: 얼굴 오른쪽이 이마에서 눈가를 지나 광대까지 깨져 꺼지고(형상+텍스처), 검은 눈에서 피눈물,
#     벌어진 입에서 피, 목을 조른 멍, 핏줄, 썩어 가는 피부, 흙과 피가 엉긴 손발, 피에 젖고 밑단이 찢긴 원피스
#   - 머리카락: 자세마다 뿌리는 머리를 따라가고 아래는 중력으로 늘어지게(몸·원피스에 부딪히며) 다시 늘어뜨린다
#       far: 고개를 떨군 자세(머리카락이 얼굴 앞으로 쏟아진다), near: 고개를 꺾고 카메라를 올려다보는 자세
# 좌표: Blender는 Z가 위, 인물은 -Y를 바라본다(glTF로 내보내면 three.js에서 +Z를 바라본다)
import bpy, bmesh, math, json, sys, os, tempfile
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from PIL import Image
from scipy import ndimage

NPZ, TEX, OUT = sys.argv[-3], sys.argv[-2], sys.argv[-1]
TMP = tempfile.mkdtemp()
D = np.load(NPZ)
rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
HEIGHT = 1.74
P0 = D['pos']; S = HEIGHT / (P0[:, 1].max() - P0[:, 1].min()); Y0 = P0[:, 1].min()
def cv(p):  # MakeHuman(Y 위, +Z 앞, 데시미터) → Blender(Z 위, -Y 앞, 미터)
    p = np.asarray(p, float); return np.stack([p[..., 0] * S, -p[..., 2] * S, (p[..., 1] - Y0) * S], -1)

def link(ob): scn.collection.objects.link(ob); return ob
def activate(ob):
    for o in scn.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
def meshes(): return [o for o in scn.objects if o.type == 'MESH']

def save_img(name, arr, fmt='JPEG', q=88):  # arr: (H, W, 3|4) 0..1, 0행 = 그림 아래(Blender 픽셀 순서)
    a = (np.clip(arr[::-1], 0, 1) * 255 + 0.5).astype(np.uint8)
    path = os.path.join(TMP, name + ('.jpg' if fmt == 'JPEG' else '.png'))
    im = Image.fromarray(a)
    if fmt == 'JPEG': im.save(path, quality=q)
    else: im.save(path, optimize=True)
    img = bpy.data.images.load(path); img.name = name; return img
def load_tex(name, size=None):  # → (H, W, 4) 0..1, 0행 = 그림 아래
    im = Image.open(TEX + name).convert('RGBA')
    if size: im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, np.float32)[::-1] / 255

def mat(name, col=(1, 1, 1), rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    return m
def set_tex(m, img, alpha=False):
    b = m.node_tree.nodes['Principled BSDF']; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img
    m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if alpha: m.node_tree.links.new(t.outputs['Alpha'], b.inputs['Alpha'])

def make_mesh(name, verts, faces, loop_uvs, material):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.asarray(loop_uvs, np.float32).ravel())
    me.materials.append(material)
    for p in me.polygons: p.use_smooth = True
    return link(bpy.data.objects.new(name, me))

# ═════════ 1. 사람 ═════════
reg = D['reg']; fv = D['fv']; fuv = D['fuv']; uvs = D['uvs']
dele = set(D['dress_del'].tolist())   # 원피스에 완전히 가려지는 몸(안 보이므로 뺀다)
keep = [i for i in range(len(fv)) if (reg[fv[i]] != 255).all() and not all(int(v) in dele for v in fv[i])]
used = np.unique(fv[keep].ravel()); remap = -np.ones(len(reg), int); remap[used] = np.arange(len(used))
M_SKIN = mat('skin', rough=0.5)
body = make_mesh('body', cv(P0[used]), remap[fv[keep]], uvs[fuv[keep]].reshape(-1, 2), M_SKIN)

bones = json.loads(str(D['bones'])); BN = [b[0] for b in bones]; PAR = {b[0]: b[1] for b in bones}
JH = {b[0]: Vector(cv(b[2]).tolist()) for b in bones}; JT = {b[0]: Vector(cv(b[3]).tolist()) for b in bones}
MAP = {'root': 'hips', 'pelvis.L': 'hips', 'pelvis.R': 'hips', 'spine05': 'hips', 'spine04': 'spine', 'spine03': 'spine',
       'spine02': 'chest', 'spine01': 'chest', 'breast.L': 'chest', 'breast.R': 'chest', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck', 'head': 'head'}
for s in 'LR':
    MAP |= {f'clavicle.{s}': f'shoulder.{s}', f'shoulder01.{s}': f'shoulder.{s}', f'upperarm01.{s}': f'upper_arm.{s}', f'upperarm02.{s}': f'upper_arm.{s}',
            f'lowerarm01.{s}': f'forearm.{s}', f'lowerarm02.{s}': f'forearm.{s}', f'wrist.{s}': f'hand.{s}', f'upperleg01.{s}': f'thigh.{s}', f'upperleg02.{s}': f'thigh.{s}',
            f'lowerleg01.{s}': f'shin.{s}', f'lowerleg02.{s}': f'shin.{s}', f'foot.{s}': f'foot.{s}'}
def gmap(n):
    while n not in MAP: n = PAR[n]
    return MAP[n]
G = [gmap(n) for n in BN]

# ───────── 게임 뼈대(MakeHuman 관절 위치)
arm_data = bpy.data.armatures.new('rig'); rig = link(bpy.data.objects.new('rig', arm_data))
activate(rig); bpy.ops.object.mode_set(mode='EDIT'); eb = arm_data.edit_bones
def bone(name, a, b, parent=None, connect=False):
    x = eb.new(name); x.head = a; x.tail = b
    if parent: x.parent = eb[parent]; x.use_connect = connect
bone('hips', JH['root'], JH['spine04']); bone('spine', JH['spine04'], JH['spine02'], 'hips', True); bone('chest', JH['spine02'], JH['neck01'], 'spine', True)
bone('neck', JH['neck01'], JH['head'], 'chest', True); bone('head', JH['head'], JT['head'], 'neck', True)
for s in 'LR':
    bone(f'shoulder.{s}', JH[f'clavicle.{s}'], JH[f'upperarm01.{s}'], 'chest')
    bone(f'upper_arm.{s}', JH[f'upperarm01.{s}'], JH[f'lowerarm01.{s}'], f'shoulder.{s}', True)
    bone(f'forearm.{s}', JH[f'lowerarm01.{s}'], JH[f'wrist.{s}'], f'upper_arm.{s}', True)
    bone(f'hand.{s}', JH[f'wrist.{s}'], JT[f'finger3-3.{s}'], f'forearm.{s}', True)
    bone(f'thigh.{s}', JH[f'upperleg01.{s}'], JH[f'lowerleg01.{s}'], 'hips')
    bone(f'shin.{s}', JH[f'lowerleg01.{s}'], JH[f'foot.{s}'], f'thigh.{s}', True)
    bone(f'foot.{s}', JH[f'foot.{s}'], JT[f'toe3-1.{s}'], f'shin.{s}', True)
bpy.ops.object.mode_set(mode='OBJECT')
GB = [b.name for b in arm_data.bones]

def skin(ob, wmat):  # wmat: (정점 수, MakeHuman 뼈 수) 무게 → 게임 뼈 무게
    gw = np.zeros((len(wmat), len(GB)))
    for j, g in enumerate(G): gw[:, GB.index(g)] += wmat[:, j]
    gw /= np.maximum(gw.sum(1, keepdims=True), 1e-6)
    for k, g in enumerate(GB):
        idx = np.nonzero(gw[:, k] > 0.004)[0]
        if not len(idx): continue
        vg = ob.vertex_groups.new(name=g)
        for i in idx: vg.add([int(i)], float(gw[i, k]), 'REPLACE')
    ob.parent = rig; md = ob.modifiers.new('rig', 'ARMATURE'); md.object = rig
wOff, wBone, wVal = D['wOff'], D['wBone'], D['wVal']
BW = np.zeros((len(used), len(BN)))
for k, vi in enumerate(used): BW[k, wBone[wOff[vi]:wOff[vi + 1]]] = wVal[wOff[vi]:wOff[vi + 1]]
skin(body, BW)

def proxy(key, name, material):
    pos, fs, pfv, pfu, puv = D[key + '_pos'], D[key + '_fs'].astype(int), D[key + '_fv'], D[key + '_fu'], D[key + '_uv']
    faces, luv, o = [], [], 0
    for n in fs: faces.append(pfv[o:o + n].tolist()); luv += puv[pfu[o:o + n]].tolist(); o += n
    ob = make_mesh(name, cv(pos), faces, luv, material); skin(ob, D[key + '_bw']); return ob
M_HAIR, M_DRESS = mat('hair', rough=0.55), mat('dress', rough=0.9)
M_EYE = mat('eye', (0.004, 0.002, 0.002), 0.05)
M_TEETH, M_TONGUE = mat('teeth', rough=0.5), mat('mouth', (0.06, 0.01, 0.01), 0.45)
M_LASH, M_BROW = mat('lash', rough=0.8), mat('brow', rough=0.8)
hair = proxy('hair', 'hair', M_HAIR)
eyes = proxy('eyes', 'eye', M_EYE); teeth = proxy('teeth', 'teeth', M_TEETH); tongue = proxy('tongue', 'tongue', M_TONGUE)
lash = proxy('lash', 'lash', M_LASH); brow = proxy('brow', 'brow', M_BROW); dress = proxy('dress', 'dress', M_DRESS)

# ───────── A자로 벌린 팔을 늘어뜨린 팔로 바꿔 쉬는 자세로 굳힌다
def to_rest(rots):
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    for bn, ax, ang in rots:
        pb = rig.pose.bones[bn]; h = pb.head.copy()
        pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(ang, 4, ax) @ Matrix.Translation(-h) @ pb.matrix; bpy.context.view_layer.update()
    for ob in meshes(): activate(ob); bpy.ops.object.modifier_apply(modifier='rig')
    activate(rig); bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(); bpy.ops.object.mode_set(mode='OBJECT')
    for ob in meshes(): md = ob.modifiers.new('rig', 'ARMATURE'); md.object = rig
ua = JH['lowerarm01.L'] - JH['upperarm01.L']; ang = math.atan2(ua.x, -ua.z) - math.radians(7)
fa = JH['wrist.L'] - JH['lowerarm01.L']; ang2 = math.atan2(fa.x, -fa.z) - ang - math.radians(3)
to_rest([('upper_arm.L', 'Y', ang), ('upper_arm.R', 'Y', -ang), ('forearm.L', 'Y', ang2), ('forearm.R', 'Y', -ang2)])

def rest_bone(n): return rig.data.bones[n]
HB = rest_bone('head'); HC = (HB.head_local * 0.4 + HB.tail_local * 0.6)   # 머리 중심쯤
ev = np.array([v.co[:] for v in eyes.data.vertices])
EYE = {s: Vector(ev[(ev[:, 0] > 0) == (s == 'L')].mean(0).tolist()) for s in 'LR'}
EYE_R = float(np.abs(ev[ev[:, 0] > 0, 0] - EYE['L'].x).max())
tv = np.array([v.co[:] for v in teeth.data.vertices])
MOUTH = Vector((0, float(tv[:, 1].min()) - 0.004, float(np.percentile(tv[:, 2], 50))))   # 벌어진 입 앞
EZ = (EYE['L'].z + EYE['R'].z) / 2
NECK = rest_bone('neck')

# ═════════ 2. 깨진 얼굴(형상): 이마 오른쪽에서 눈가를 지나 광대·귀 쪽으로 금이 가며 아래 조각이 꺼진다 ═════════
def head_param(p):  # 머리 둘레 각(0 = 정면, + = 인물의 왼쪽), 눈 높이 기준 z
    return np.arctan2(p[..., 0] - HC.x, -(p[..., 1] - HC.y)), p[..., 2] - EZ
def jag(pts, n=14, amp=0.012, seed=3):  # 굵은 꺾은선을 잘게 나눠 들쭉날쭉하게
    r = np.random.default_rng(seed); out = [pts[0]]
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a, float), np.array(b, float)
        for t in np.linspace(0, 1, n + 1)[1:]:
            q = a + (b - a) * t
            if t < 1: q = q + r.normal(0, 1, 2) * np.array([amp * 1.4, amp * 0.5])
            out.append(q)
    return np.array(out)
HR = 0.085   # 머리 반지름(각 → 길이)
CRACK = jag([(-0.08, 0.098), (-0.16, 0.07), (-0.2, 0.042), (-0.3, 0.03), (-0.45, 0.012), (-0.52, -0.012), (-0.5, -0.036), (-0.62, -0.06), (-0.82, -0.072)], seed=5)
BRANCH = [jag([(-0.2, 0.042), (-0.1, 0.03), (-0.06, 0.05)], 8, 0.008, 11), jag([(-0.5, -0.036), (-0.36, -0.06), (-0.3, -0.085)], 8, 0.008, 12),
          jag([(-0.16, 0.07), (-0.26, 0.095)], 6, 0.006, 13), jag([(-0.62, -0.06), (-0.66, -0.02)], 5, 0.006, 14)]
def seg_dist(q, line):  # q: (..., 2) (각, z) → 꺾은선까지 거리(미터), 어느 쪽인지, 선 위 위치(0..1)
    sh = q.shape[:-1]; q = q.reshape(-1, 2)
    best = np.full(len(q), 9.0); side = np.zeros(len(q)); tpos = np.zeros(len(q))
    L = np.r_[0, np.cumsum(np.hypot((line[1:, 0] - line[:-1, 0]) * HR, line[1:, 1] - line[:-1, 1]))]
    Q = q * [HR, 1]
    for i in range(len(line) - 1):
        a = line[i] * [HR, 1]; b = line[i + 1] * [HR, 1]
        ab = b - a; t = np.clip(((Q - a) @ ab) / (ab @ ab), 0, 1); c = a + t[:, None] * ab; d = np.hypot(*(Q - c).T)
        m = d < best; best[m] = d[m]; tpos[m] = (L[i] + t[m] * np.hypot(*ab)) / L[-1]
        side[m] = np.sign(ab[0] * (Q - a)[m, 1] - ab[1] * (Q - a)[m, 0])
    return best.reshape(sh), side.reshape(sh), tpos.reshape(sh)
CRATER = (-0.62, 0.035)   # 관자놀이 쪽이 깨져 움푹 꺼진 자리(각, z)
def crater_d(p):
    th, z = head_param(p); return np.hypot((th - CRATER[0]) * HR, (z - CRATER[1]) * 1.15)
def crack_field(p):
    th, z = head_param(p)
    d, side, tp = seg_dist(np.stack([th, z], -1), CRACK)
    on = (((p - np.array(HC)) ** 2).sum(-1) < 0.13 ** 2) & (np.cos(th) > -0.25)
    return d, side, tp, on
bv = np.array([v.co[:] for v in body.data.vertices]); bnr = np.array([v.normal[:] for v in body.data.vertices])
d, side, tp, on = crack_field(bv)
w = np.exp(-(d / 0.0045) ** 2) * on                                      # 갈라진 틈
sink = np.exp(-(d / 0.016) ** 2) * on * (side < 0)                        # 한쪽 조각이 꺼진다
dent = 0.005 * w + 0.0035 * sink * (0.4 + 0.6 * np.sin(np.clip(tp, 0, 1) * math.pi))
for bi in BRANCH:
    db, _, _ = seg_dist(np.stack(head_param(bv), -1), bi); dent += 0.0018 * np.exp(-(db / 0.0025) ** 2) * on
cr = crater_d(bv); dent += on * (0.008 * np.exp(-(cr / 0.011) ** 4) + 0.002 * np.exp(-(cr / 0.02) ** 2))
# 왼쪽 볼: 손톱으로 깊게 긁어 판 세 줄(눈 밑에서 턱 쪽으로 비스듬히)
CLAW = [jag([(0.2 + 0.07 * j, -0.022 + 0.011 * j), (0.36 + 0.07 * j, -0.05 + 0.011 * j), (0.52 + 0.065 * j, -0.074 + 0.01 * j)], 9, 0.002, 30 + j) for j in range(3)]   # 광대에서 귀 쪽 턱으로 비스듬히
def claw_d(p):
    q = np.stack(head_param(p), -1); out = []
    for c in CLAW:
        d_, _, t_ = seg_dist(q, c); out.append((d_, t_))
    return out
for d_, t_ in claw_d(bv): dent += on * 0.002 * np.exp(-(d_ / 0.0016) ** 2) * np.sin(np.clip(t_, 0, 1) * math.pi) ** 0.5
body.data.vertices.foreach_set('co', (bv - bnr * dent[:, None]).ravel().astype(np.float32)); body.data.update()

# ═════════ 3. 텍스처: UV 칸마다 3D 위치를 구해(래스터) 그 위치에 피·상처를 그린다 ═════════
def raster(ob, res):
    me = ob.data; me.calc_loop_triangles()
    co = np.array([v.co[:] for v in me.vertices]); nr = np.array([v.normal[:] for v in me.vertices])
    uvl = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uvl); uvl = uvl.reshape(-1, 2)
    tri_v = np.array([t.vertices[:] for t in me.loop_triangles]); tri_l = np.array([t.loops[:] for t in me.loop_triangles])
    pos = np.zeros((res, res, 3), np.float32); nrm = np.zeros((res, res, 3), np.float32); mask = np.zeros((res, res), bool)
    U = uvl[tri_l] * res - 0.5
    for t in range(len(tri_v)):
        u = U[t]; x0, y0 = np.floor(u.min(0)).astype(int); x1, y1 = np.ceil(u.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, res - 1), min(y1, res - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        a, b, c = u; den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-12: continue
        l1 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / den
        l2 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den; l3 = 1 - l1 - l2
        m = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
        if not m.any(): continue
        L = np.stack([l1[m], l2[m], l3[m]], -1); vi = tri_v[t]
        pos[ys[m], xs[m]] = L @ co[vi]; nrm[ys[m], xs[m]] = L @ nr[vi]; mask[ys[m], xs[m]] = True
    _, (iy, ix) = ndimage.distance_transform_edt(~mask, return_indices=True)   # 빈 칸은 가장 가까운 칸 값(이음매에서 번지지 않게)
    pos = pos[iy, ix]; nrm = nrm[iy, ix]; nrm /= np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-6)
    return pos, nrm, mask

def hash3(i, j, k, s):
    h = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1442695041) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffff) / 65535.0
def vnoise(p, f, s=0):  # 3D 값 노이즈 0..1
    q = p * f; i = np.floor(q).astype(np.int64); r = q - i; r = r * r * (3 - 2 * r)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w_ = (r[..., 0] if dx else 1 - r[..., 0]) * (r[..., 1] if dy else 1 - r[..., 1]) * (r[..., 2] if dz else 1 - r[..., 2])
                out = out + w_ * hash3(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, s)
    return out
def fbm(p, f, n=4, s=0):
    a, t, tot = 1.0, 0, 0
    for k in range(n): t = t + a * vnoise(p, f * 2 ** k, s + k); tot += a; a *= 0.5
    return (t / tot).astype(np.float32)
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mixc(base, col, a): a = np.asarray(a, np.float32); return base * (1 - a[..., None]) + np.asarray(col, np.float32) * a[..., None]

def streaks(pos, nrm, starts, seed, length=(0.04, 0.12), width=0.0026, front_only=True):
    # 출발점(3D)들에서 아래로 흘러내린 핏줄기(살갗을 타고 좌우로 조금씩 흔들린다) → 세기 0..1
    r = np.random.default_rng(seed); A = np.zeros(pos.shape[:2], np.float32)
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
    for s0 in starts:
        L = r.uniform(*length); ph = r.uniform(0, 6.28); wob = r.uniform(0.0015, 0.004); wd = width * r.uniform(0.7, 1.3); lean = r.uniform(-0.08, 0.08)
        dz = s0[2] - z; inz = (dz > -0.002) & (dz < L)
        if front_only: inz &= (nrm[..., 1] < 0.15) & (np.abs(y - s0[1]) < 0.06)
        else: inz &= (np.abs(y - s0[1]) < 0.08)
        cx = s0[0] + np.sin(dz * 90 + ph) * wob + dz * lean
        t = np.clip(dz / L, 0, 1); ww = wd * (1 - 0.55 * t) * (1 + 0.6 * np.exp(-((dz - L * 0.96) / 0.004) ** 2))   # 끝에 맺힌 방울
        ww = ww * (0.55 + 0.9 * vnoise(np.stack([dz, dz * 0 + s0[0], dz * 0], -1), 120, int(ph * 100)))         # 굵기가 들쭉날쭉
        a = sstep(ww, ww * 0.45, np.abs(x - cx)) * inz
        A = np.maximum(A, a * (1 - 0.3 * t))
    return A

# ───────── 피부
RES = 4096
pos, nrm, msk = raster(body, RES)
src = load_tex('skin_young_asian_female.jpg', RES)[..., :3]
lum = src @ np.array([0.3, 0.59, 0.11], np.float32)
col = (src * 0.2 + np.stack([lum * 0.8, lum * 0.83, lum * 0.8], -1) * 0.8) * 0.86   # 핏기 없는 잿빛
col = mixc(col, (0.42, 0.42, 0.36), sstep(0.55, 0.8, fbm(pos, 22, 4, 1)) * 0.35)   # 얼룩덜룩 썩어 가는 살갗
col = mixc(col, (0.36, 0.3, 0.38), sstep(0.6, 0.85, fbm(pos, 9, 3, 2)) * 0.35)
col *= (0.92 + 0.12 * fbm(pos, 60, 3, 3))[..., None]
P_ = pos; headm = (np.linalg.norm(P_ - np.array(HC), axis=-1) < 0.15).astype(np.float32)
# 핏줄(관자놀이·눈가·목·가슴 위·팔): 3D 노이즈의 능선
rid = 1 - np.abs(fbm(pos, 38, 3, 4) * 2 - 1); rid2 = 1 - np.abs(fbm(pos, 70, 2, 5) * 2 - 1)
veinm = sstep(0.95, 0.985, rid) + 0.5 * sstep(0.955, 0.99, rid2)
zone = sstep(0.03, 0.06, np.abs(P_[..., 0] - HC.x)) * headm * (P_[..., 2] > EZ - 0.03)
zone += ((P_[..., 2] > NECK.head_local.z - 0.02) & (P_[..., 2] < EZ - 0.06))
zone += ((P_[..., 2] > NECK.head_local.z - 0.16) & (P_[..., 2] < NECK.head_local.z) & (np.abs(P_[..., 0]) < 0.17)) * 0.5
for s in 'LR': zone += (np.linalg.norm(P_ - np.array(EYE[s]), axis=-1) < 0.035)
zone += ((np.abs(P_[..., 0]) > 0.17) & (P_[..., 2] > 0.75) & (P_[..., 2] < 1.32)) * 0.35
col = mixc(col, (0.24, 0.26, 0.3), np.clip(veinm * np.clip(zone, 0, 1), 0, 1) * 0.13)
# 눈두덩: 퀭하게 꺼진 검보랏빛
for s in 'LR':
    de = np.linalg.norm((P_ - np.array(EYE[s])) * [1, 1, 1.25], axis=-1)
    col = mixc(col, (0.1, 0.05, 0.07), sstep(0.03, 0.012, de) * 0.85)
    col = mixc(col, (0.02, 0.005, 0.005), sstep(0.016, 0.009, de))
    col = mixc(col, (0.16, 0.1, 0.13), sstep(0.055, 0.022, de) * 0.45 * sstep(EYE[s].z + 0.014, EYE[s].z - 0.004, P_[..., 2]))   # 볼까지 내려앉은 검은 그늘
    col = mixc(col, (0.2, 0.03, 0.04), sstep(0.0028, 0.001, np.abs(de - 0.0158)) * (P_[..., 2] < EYE[s].z) * 0.55)   # 짓무른 아래 눈꺼풀
# 주름: 이마 가로 주름, 눈가 잔주름, 콧방울에서 입가로 깊은 팔자 주름(살이 빠져 처진 얼굴)
th_, zz_ = head_param(P_); fr = np.abs(th_) < 0.9
fore = (zz_ > 0.03) & (zz_ < 0.085) & (np.abs(th_) < 0.55)
crease = fore * sstep(0.75, 0.97, np.cos((zz_ + 0.004 * np.sin(th_ * 9)) * 2 * math.pi / 0.011) * 0.5 + 0.5) * 0.35
for s, k in (('L', 1), ('R', -1)):
    e = np.array(EYE[s]); v_ = P_ - e; r_ = np.hypot(v_[..., 0], v_[..., 2]); a_ = np.arctan2(v_[..., 2], v_[..., 0] * k)
    crease += (r_ > 0.018) * (r_ < 0.034) * (np.abs(a_) < 0.7) * sstep(0.85, 0.98, np.cos(a_ * 22) * 0.5 + 0.5) * 0.14 * (v_[..., 1] < 0.02)
    nl = np.abs((P_[..., 0] - (MOUTH.x + k * 0.016)) - k * (P_[..., 2] - MOUTH.z) * 0.35)   # 팔자 주름
    crease += sstep(0.0035, 0.0008, nl) * (P_[..., 2] > MOUTH.z - 0.012) * (P_[..., 2] < MOUTH.z + 0.03) * (P_[..., 1] < MOUTH.y + 0.02) * 0.28
col = mixc(col, (0.1, 0.08, 0.08), np.clip(crease * (0.6 + 0.6 * fbm(pos, 50, 2, 9)), 0, 1) * headm)
# 입술·입가: 검푸르게 죽은 입술, 말라 갈라진 세로 금
dm = np.linalg.norm((P_ - np.array(MOUTH)) * [0.8, 1, 1.4], axis=-1)
col = mixc(col, (0.2, 0.11, 0.12), sstep(0.019, 0.013, dm) * headm)
col = mixc(col, (0.03, 0.0, 0.0), sstep(0.018, 0.013, dm) * sstep(0.7, 0.95, np.cos(P_[..., 0] * 2 * math.pi / 0.0032) * 0.5 + 0.5) * headm * 0.7)
# 왼쪽 볼의 긁힌 상처: 가운데는 검붉게 파이고 둘레는 벌겋게 부어 헌 살
for d_, t_ in claw_d(P_):
    tt = np.sin(np.clip(t_, 0, 1) * math.pi) ** 0.5 * headm
    col = mixc(col, (0.36, 0.08, 0.07), sstep(0.0038, 0.0016, d_) * tt * 0.75)
    col = mixc(col, (0.06, 0.0, 0.0), sstep(0.0015, 0.0004, d_) * tt)
# 목: 손으로 조른 멍(손가락 자국)
NZ = (NECK.head_local.z + NECK.tail_local.z) / 2; NY = (NECK.head_local.y + NECK.tail_local.y) / 2
angn = np.arctan2(P_[..., 0], -(P_[..., 1] - NY))
ring = np.exp(-((P_[..., 2] - NZ) / 0.022) ** 2) * (np.abs(P_[..., 0]) < 0.08) * (P_[..., 2] < EZ - 0.07)
bru = np.clip(ring * (0.55 + 0.45 * np.cos(angn * 7 + 0.6) ** 2) * (0.75 + 0.5 * fbm(pos, 30, 3, 6)), 0, 1)
col = mixc(col, (0.2, 0.08, 0.16), bru * 0.75); col = mixc(col, (0.1, 0.03, 0.06), sstep(0.6, 0.95, bru) * 0.6)
# 깨진 얼굴(텍스처): 갈라진 틈은 검붉게, 둘레는 벌겋게 헌 살
cd, cs, ctp, con = crack_field(pos)
col = mixc(col, (0.32, 0.05, 0.05), sstep(0.009, 0.003, cd) * con * 0.85)
col = mixc(col, (0.04, 0.0, 0.0), sstep(0.0032, 0.0008, cd) * con)
hp_ = np.stack(head_param(pos), -1)
crp = crater_d(pos) + 0.006 * (fbm(pos, 70, 3, 31) - 0.5)   # 함몰: 가장자리는 벌겋게 헌 살, 가운데는 검붉은 구멍
col = mixc(col, (0.3, 0.06, 0.05), sstep(0.02, 0.011, crp) * con * 0.9)
col = mixc(col, (0.05, 0.0, 0.0), sstep(0.011, 0.005, crp) * con)
for bi in BRANCH:
    db, _, _ = seg_dist(hp_, bi)
    col = mixc(col, (0.35, 0.08, 0.07), sstep(0.005, 0.0015, db) * con * 0.5)
    col = mixc(col, (0.1, 0.01, 0.01), sstep(0.0018, 0.0004, db) * con)
# 피: 눈(아래 눈꺼풀)에서, 깨진 틈에서, 입에서 흘러내린다
# 피: 실제로 살갗을 타고 흐르게 한다. 출발점에서 중력 방향(살갗에 붙은 성분)으로 한 걸음씩 내려가며
#     코·입술·턱 굴곡을 따라 휘고, 가늘어지다 끝에 방울이 맺히고, 가끔 갈래가 난다. 마른 가장자리는 더 검다
from scipy.spatial import cKDTree
skin_tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices[:] for p in body.data.polygons])
def flow(start, L, w0, seed, branch=True):
    r = np.random.default_rng(seed); out = []   # (점, 굵기, 법선)
    hit = skin_tree.find_nearest(Vector(start))
    if hit[0] is None: return out
    p, n = hit[0], hit[1]; prev = Vector((0, 0, -1)); d = 0.0; step = 0.0012; w = w0
    side = Vector((r.normal(), 0, 0)).normalized() if r.random() < 0.5 else Vector((1, 0, 0))
    while d < L:
        g = Vector((0, 0, -1)); t = g - n * g.dot(n)
        if t.length < 0.25: break                       # 아래를 향한 면(턱 밑 등): 떨어져 나간다
        t.normalize()
        wob = n.cross(t) * (float(r.normal(0, 0.5)) + 0.45 * float(np.sin(d * 90 + seed * 1.7)))
        dirv = (t + prev * 0.75 + wob).normalized(); prev = dirv
        q = p + dirv * step; h = skin_tree.find_nearest(q)
        if h[0] is None: break
        p, n = h[0] + h[1] * 0.0001, h[1]; d += step
        k = d / L
        w = w0 * (1 - 0.55 * k) * (0.75 + 0.5 * float(np.sin(d * 140 + seed) * 0.5 + 0.5))
        out.append((np.array(p), w, np.array(n)))
        if branch and r.random() < 0.012 and k < 0.7:    # 갈래
            out += flow(tuple(p), L * (1 - k) * r.uniform(0.3, 0.6), w * 0.55, seed * 7 + int(d * 1e4), False)
    if out:   # 끝에 맺힌 방울
        pe, we, ne = out[-1]; out.append((pe, we * 1.9, ne))
    return out
rngb = np.random.default_rng(17); pts = []
def add_flow(start, L, w, seed): pts.extend(flow(tuple(np.asarray(start, float)), L, w * 1.3, seed))
for s, k in (('L', 1), ('R', -1)):   # 피눈물: 아래 눈꺼풀에서 굵게 두세 줄기
    e = EYE[s]
    for j, (dx, L, w) in enumerate(((-0.002, 0.15, 0.0028), (0.008, 0.045, 0.0015)) if k > 0 else ((0.001, 0.09, 0.0024), (-0.007, 0.13, 0.0018))):
        add_flow((e.x + k * dx, e.y - 0.006, e.z - 0.008 - 0.002 * j), L, w, 100 + j * 10 + k)
for j, ci in enumerate((14, 61, 104)):   # 깨진 틈에서: 길이·굵기가 제각각
    th, zz = CRACK[ci]
    add_flow((HC.x + math.sin(th) * (HR + 0.01), HC.y - math.cos(th) * (HR + 0.01), EZ + zz - 0.002), (0.11, 0.035, 0.07)[j], (0.0024, 0.0012, 0.0018)[j], 200 + j)
for c in CLAW:   # 긁힌 상처에서 배어 나와 흐른 피
    for j, ci in enumerate((len(c) // 4, len(c) // 2, len(c) * 3 // 4)):
        th, zz = c[ci]
        if rngb.random() < 0.35: add_flow((HC.x + math.sin(th) * (HR + 0.01), HC.y - math.cos(th) * (HR + 0.01), EZ + zz - 0.002), rngb.uniform(0.01, 0.04), rngb.uniform(0.0008, 0.0014), 500 + j + int(ci))
add_flow((HC.x + math.sin(CRATER[0]) * (HR + 0.01), HC.y - math.cos(CRATER[0]) * (HR + 0.01), EZ + CRATER[1] - 0.012), 0.16, 0.0032, 250)
for j, (dx, L, w) in enumerate(((-0.004, 0.22, 0.0034), (0.017, 0.07, 0.0016), (-0.018, 0.12, 0.0022))):   # 입: 아랫입술 가운데와 입꼬리에서 턱과 목으로
    add_flow((MOUTH.x + dx, MOUTH.y + 0.006, MOUTH.z - 0.012 - abs(dx) * 0.2), L, w, 300 + j)
add_flow((-0.006, MOUTH.y - 0.004, MOUTH.z + 0.022), 0.05, 0.0016, 400)   # 콧구멍
PP = np.array([q[0] for q in pts]); PW = np.array([q[1] for q in pts]); PN = np.array([q[2] for q in pts])
tree_b = cKDTree(PP)
blood = np.zeros_like(lum); rim = np.zeros_like(lum)
cand = np.nonzero(((np.linalg.norm(P_ - np.array(HC), axis=-1) < 0.2) | (P_[..., 2] > NECK.head_local.z - 0.2)).ravel())[0]
dd, ii = tree_b.query(P_.reshape(-1, 3)[cand], distance_upper_bound=0.008)
okk = np.isfinite(dd)
c2, d2, i2 = cand[okk], dd[okk], ii[okk]
ww = PW[i2]; facing = (nrm.reshape(-1, 3)[c2] * PN[i2]).sum(1) > 0.4
a_ = sstep(ww, ww * 0.55, d2) * facing
blood.ravel()[c2] = a_
rim.ravel()[c2] = (sstep(ww * 0.55, ww * 0.85, d2) * sstep(ww * 1.05, ww * 0.85, d2)) * facing
for s, k in (('L', 1), ('R', -1)):   # 눈 밑에서 볼로 번진 옅은 피(문질러진 듯)
    e = np.array(EYE[s]); q_ = (P_ - e).copy(); q_[..., 2] = np.clip(q_[..., 2], -9, 0) * 0.5 + np.clip(q_[..., 2], 0, 9) * 2.5
    blood = np.maximum(blood, sstep(0.024, 0.01, np.linalg.norm(q_, axis=-1) + 0.012 * fbm(pos, 40, 3, 60 + k)) * 0.45 * (nrm[..., 1] < 0.3))
blood = np.maximum(blood, sstep(0.0135, 0.007, dm + 0.004 * fbm(pos, 60, 3, 77)) * headm * 0.7)
# 튄 피: 얼굴·목에 크고 작은 핏방울
rs = np.random.default_rng(23); spat = np.zeros_like(lum)
for _ in range(55):
    th, zz = rs.uniform(-1.0, 1.0), rs.uniform(-0.1, 0.02)
    h = skin_tree.find_nearest(Vector((HC.x + math.sin(th) * (HR + 0.02), HC.y - math.cos(th) * (HR + 0.02), EZ + zz)))
    if h[0] is None or h[1].y > 0.2: continue
    c3 = np.array(h[0]); rr = rs.choice([0.0007, 0.0011, 0.0018, 0.0028], p=[0.45, 0.3, 0.17, 0.08])
    sel = np.abs(P_[..., 2] - c3[2]) < 0.004
    dd_ = np.where(sel, np.linalg.norm(P_ - c3, axis=-1), 9)
    spat = np.maximum(spat, sstep(rr, rr * 0.6, dd_ + 0.0004 * fbm(pos, 300, 1, _)))
blood = np.maximum(blood, spat * headm * 0.95)
blood = np.clip(blood * (0.8 + 0.3 * fbm(pos, 120, 2, 7)), 0, 1)
# 오래되어 말라붙은 핏자국: 같은 길을 따라 넓고 옅은 갈색으로(먼저 흘렀다 닦인 듯)
old = np.zeros_like(lum)
dd2, ii2 = tree_b.query(P_.reshape(-1, 3)[cand], distance_upper_bound=0.012)
ok2 = np.isfinite(dd2); c3_, d3_, i3_ = cand[ok2], dd2[ok2], ii2[ok2]
old.ravel()[c3_] = sstep(PW[i3_] * 1.9, PW[i3_] * 1.0, d3_) * ((nrm.reshape(-1, 3)[c3_] * PN[i3_]).sum(1) > 0.4)
col = mixc(col, (0.24, 0.13, 0.1), np.clip(old * (0.4 + 0.5 * fbm(pos, 70, 3, 61)), 0, 1) * 0.3)
col = mixc(col, (0.21, 0.015, 0.012), blood * 0.93)
col = mixc(col, (0.06, 0.0, 0.0), np.clip(rim * 0.7 + blood * sstep(0.55, 0.85, fbm(pos, 90, 2, 8)) * 0.5, 0, 1))
print('blood flow points', len(PP))
# 손발: 흙과 피가 엉긴 맨발·손끝, 팔의 긁힌 자국
dirt = sstep(0.35, 0.75, fbm(pos, 25, 4, 8))
col = mixc(col, (0.12, 0.08, 0.05), sstep(0.14, 0.03, P_[..., 2]) * (0.5 + 0.5 * dirt))
for s in 'LR':
    hb = rest_bone(f'hand.{s}'); hh = np.array(hb.head_local); ht_ = np.array(hb.tail_local)
    t = np.clip(((P_ - hh) @ (ht_ - hh)) / ((ht_ - hh) @ (ht_ - hh)), -0.2, 1.3)
    handm = ((np.linalg.norm(P_ - (hh + t[..., None] * (ht_ - hh)), axis=-1) < 0.06) & (t > -0.1)).astype(np.float32)
    col = mixc(col, (0.14, 0.07, 0.05), handm * sstep(0.4, 0.8, dirt) * 0.7)
    col = mixc(col, (0.15, 0.01, 0.01), handm * sstep(0.7, 1.15, t) * 0.85)
scr = 1 - np.abs(np.sin(P_[..., 2] * 260 + fbm(pos, 12, 2, 9) * 20))
armz = (np.abs(P_[..., 0]) > 0.15) & (P_[..., 2] > 0.8) & (P_[..., 2] < 1.3)
col = mixc(col, (0.35, 0.06, 0.05), sstep(0.985, 0.998, scr) * armz * sstep(0.55, 0.7, fbm(pos, 6, 2, 10)))
hb_tree = BVHTree.FromPolygons([v.co for v in hair.data.vertices], [p.vertices[:] for p in hair.data.polygons])
cand = np.nonzero((headm > 0).ravel() & (P_[..., 2].ravel() > EZ + 0.03))[0]
pf = P_.reshape(-1, 3); scalp = np.zeros(len(pf), np.float32)
for i_ in cand:
    h_ = hb_tree.find_nearest(Vector(pf[i_].tolist()), 0.05)
    if h_[0] is not None: scalp[i_] = 1 - min(1, max(0, (h_[3] - 0.014) / 0.02))
scalp = ndimage.gaussian_filter(scalp.reshape(P_.shape[:2]), 2)
col = mixc(col, (0.03, 0.028, 0.026), np.clip(scalp * 1.3, 0, 1) * (0.85 + 0.15 * fbm(pos, 200, 2, 61)))
set_tex(M_SKIN, save_img('skin', col, 'JPEG', 86))

# ───────── 원피스: 밑단을 들쭉날쭉 찢고, 낡은 흰 천에 흙물·피·피 묻은 손자국
dv = np.array([v.co[:] for v in dress.data.vertices])
hem = dv[:, 2].min(); ang_d = np.arctan2(dv[:, 0], -dv[:, 1])
cut = hem + 0.03 + 0.05 * np.abs(np.sin(ang_d * 3.1 + 0.4)) + 0.03 * np.abs(np.sin(ang_d * 9.7)) + rng.uniform(0, 0.02, len(dv))
bm = bmesh.new(); bm.from_mesh(dress.data)
kill = [f for f in bm.faces if all(dv[v.index, 2] < cut[v.index] for v in f.verts)]
bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(dress.data); bm.free()
pos, nrm, msk = raster(dress, 1024)
z = pos[..., 2]
cloth = 0.8 + 0.1 * fbm(pos, 40, 3, 21) + 0.05 * np.sin(pos[..., 2] * 900)
col = np.stack([cloth * 0.9, cloth * 0.88, cloth * 0.82], -1)
col = mixc(col, (0.3, 0.25, 0.18), sstep(0.75, 0.32, z) * (0.6 + 0.4 * fbm(pos, 14, 4, 22)) * 0.8)   # 밑단의 흙물
col = mixc(col, (0.45, 0.42, 0.36), sstep(0.5, 0.8, fbm(pos, 6, 3, 23)) * 0.4)
front = (nrm[..., 1] < 0.2).astype(np.float32)
zlow = 0.95 + 0.18 * fbm(pos, 7, 3, 28)
wid = 0.05 + 0.06 * fbm(pos, 9, 3, 29) + 0.05 * sstep(1.2, 1.45, z)
soak = sstep(0.0, 0.015, wid - np.abs(pos[..., 0] + 0.01)) * sstep(zlow, zlow + 0.06, z) * front
soak = np.maximum(soak, streaks(pos, nrm, [np.array([x0, -0.2, 1.12]) for x0 in (-0.05, -0.01, 0.03, 0.055)], 51, (0.12, 0.38), 0.006, True))
col = mixc(col, (0.28, 0.03, 0.025), soak * 0.9); col = mixc(col, (0.1, 0.0, 0.0), soak * sstep(0.55, 0.85, fbm(pos, 30, 2, 25)) * 0.6)
q = pos - np.array([-0.14, -0.06, 1.0]); band = np.abs(q[..., 1]) < 0.12   # 오른쪽 옆구리를 문지른 피 묻은 손
palm = np.exp(-((q[..., 0] / 0.04) ** 2 + (q[..., 2] / 0.05) ** 2)) * band
fing = np.zeros_like(z)
for k in range(4):
    fing = np.maximum(fing, np.exp(-(((q[..., 0] - (-0.03 + k * 0.02)) / 0.008) ** 2)) * sstep(0.12, 0.05, q[..., 2]) * (q[..., 2] > 0.02) * band)
col = mixc(col, (0.22, 0.02, 0.02), np.clip(palm * 1.4 + fing, 0, 1) * sstep(0.2, 0.6, fbm(pos, 50, 2, 26)) * 0.85)
col = mixc(col, (0.25, 0.02, 0.02), sstep(0.86, 0.9, fbm(pos, 90, 2, 27)) * sstep(0.9, 1.2, z) * 0.8)
set_tex(M_DRESS, save_img('dress', col, 'JPEG', 84))

# ───────── 머리카락(젖어 엉긴 새까만 머리: 원래 그림의 결과 알파를 살린다), 눈썹·속눈썹, 이
ht = load_tex('hair_long01.png', 1024)
hl = ht[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)
vrow = (np.arange(ht.shape[0], dtype=np.float32) / ht.shape[0])[:, None, None]   # 0행 = 그림 아래, 위쪽(v≈1)이 뿌리
ha = ht[..., 3:4] * sstep(1.0, 0.94, vrow)   # 가르마의 카드 뿌리가 톱니처럼 삐죽 보이지 않게 서서히 나타난다
set_tex(M_HAIR, save_img('hair', np.concatenate([np.stack([hl * 0.16 + 0.012, hl * 0.145 + 0.011, hl * 0.135 + 0.01], -1), ha], -1), 'PNG'), alpha=True)
# 가닥 다발용 그림: 투명한 틈 사이로 가늘고 구불구불한 젖은 머리 올들(뿌리는 빽빽, 끝은 가늘어지며 흩어진다)
def strand_tex(Wd=256, Hd=1024, n=46, seed=9):
    r = np.random.default_rng(seed); img = np.zeros((Hd, Wd, 4), np.float32)
    yy = np.arange(Hd)[:, None]; xx = np.arange(Wd)[None, :]
    for _ in range(n):
        x0 = r.uniform(4, Wd - 4); L = r.uniform(0.6, 1.0) * Hd; wd = r.uniform(1.2, 4.5); ph = r.uniform(0, 6.3); amp = r.uniform(1, 6); fr = r.uniform(2, 6)
        cx = x0 + amp * np.sin(yy / Hd * fr + ph) + (yy / Hd) * r.uniform(-8, 8)
        t = np.clip(yy / L, 0, 1); w = wd * (1 - 0.75 * t ** 2) * (yy < L)
        a = np.clip(1 - np.abs(xx - cx) / np.maximum(w, 1e-3), 0, 1) ** 0.6
        v = r.uniform(0.03, 0.12) * (0.7 + 0.6 * np.sin(yy / Hd * 40 + ph) ** 2)
        img[..., 3] = np.maximum(img[..., 3], a); img[..., :3] = np.where(a[..., None] > 0.3, v[..., None] if np.ndim(v) else v, img[..., :3])
    img[..., 3] *= sstep(0.0, 0.07, yy / Hd)   # 뿌리 쪽은 서서히 나타난다(카드 끝이 각지게 보이지 않게)
    return img[::-1]   # 0행 = 그림 아래(끝), 위가 뿌리
M_STRAND = mat('hairstrand', rough=0.42); set_tex(M_STRAND, save_img('hairstrand', strand_tex(), 'PNG'), alpha=True)
for m_, f_ in ((M_LASH, 'eyelashes_eyelashes01.png'), (M_BROW, 'eyebrows_eyebrow001.png')):
    t_ = load_tex(f_, 512); t_[..., :3] = 0.035
    if m_ is M_BROW: t_[..., 3] *= 0.8
    set_tex(m_, save_img(m_.name, t_, 'PNG'), alpha=True)
tt = load_tex('teeth_teeth_base.png', 512)[..., :3]
tt = mixc(tt * np.array([0.78, 0.7, 0.55], np.float32), (0.2, 0.02, 0.02), sstep(0.5, 0.2, tt[..., 1]) * 0.8)   # 누런 이, 피 묻은 잇몸
set_tex(M_TEETH, save_img('teeth', tt, 'JPEG', 85))

# ═════════ 4. 자세 ═════════
# 세계 축 회전으로 정한다: X+ = 앞으로 숙임, Y = 옆으로 꺾임, Z = 돌림
POSES = {
    'far': [('hips', 'X', 0.08), ('hips', 'Y', 0.035), ('spine', 'X', 0.05), ('chest', 'X', 0.06),
            ('neck', 'X', 0.42), ('head', 'X', 0.55), ('head', 'Y', -0.24),
            ('shoulder.R', 'Y', 0.08), ('shoulder.L', 'Y', -0.03), ('upper_arm.R', 'Y', -0.05), ('upper_arm.L', 'Y', 0.04),
            ('upper_arm.R', 'X', -0.05), ('upper_arm.L', 'X', -0.08), ('forearm.L', 'X', 0.3), ('forearm.R', 'X', -0.14),
            ('hand.L', 'X', -0.25), ('hand.R', 'X', -0.2), ('thigh.L', 'Y', -0.03), ('thigh.R', 'Y', 0.03), ('foot.L', 'Z', -0.25), ('foot.R', 'Z', 0.25)],
    'near': [('hips', 'X', 0.05), ('hips', 'Y', 0.03), ('spine', 'X', 0.03), ('chest', 'X', 0.05),
             ('neck', 'X', 0.25), ('head', 'X', -0.48), ('head', 'Y', -0.4),
             ('shoulder.R', 'Y', 0.08), ('upper_arm.R', 'Y', -0.05), ('upper_arm.L', 'Y', 0.04),
             ('upper_arm.R', 'X', -0.08), ('upper_arm.L', 'X', -0.1), ('forearm.L', 'X', 0.3), ('forearm.R', 'X', -0.2),
             ('hand.L', 'X', -0.25), ('hand.R', 'X', -0.2), ('thigh.L', 'Y', -0.03), ('thigh.R', 'Y', 0.03), ('foot.L', 'Z', -0.25), ('foot.R', 'Z', 0.25)],
}
def set_pose(name):
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    bpy.context.view_layer.update()
    if not name: return
    for bn in [b.name for b in rig.data.bones]:   # 부모가 먼저
        for b2, ax, ang in POSES[name]:
            if b2 != bn: continue
            pb = rig.pose.bones[bn]; h = pb.head.copy()
            pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(ang, 4, ax) @ Matrix.Translation(-h) @ pb.matrix; bpy.context.view_layer.update()
def key_pose(name):
    set_pose(name); act = bpy.data.actions.new(name); rig.animation_data_create(); rig.animation_data.action = act
    for pb in rig.pose.bones: pb.keyframe_insert('rotation_quaternion', frame=1)
    rig.animation_data.action = None
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, act); tr.mute = True
for n in POSES: key_pose(n)

# ═════════ 5. 머리카락을 자세마다 늘어뜨린다 ═════════
def bvh_of(obs):
    dg = bpy.context.evaluated_depsgraph_get(); vs, fs = [], []
    for ob in obs:
        e = ob.evaluated_get(dg); m = e.to_mesh(); M = e.matrix_world; o = len(vs)
        vs += [M @ v.co for v in m.vertices]; fs += [[o + i for i in p.vertices] for p in m.polygons]; e.to_mesh_clear()
    return BVHTree.FromPolygons(vs, fs)
def bone_mats(): return {pb.name: (pb.matrix @ pb.bone.matrix_local.inverted()) for pb in rig.pose.bones}
# 가닥 구조: UV의 v가 클수록 뿌리(그림 위쪽). 같은 카드에서 v가 더 큰 이웃이 부모
hme = hair.data
huv = np.zeros(len(hme.loops) * 2, np.float32); hme.uv_layers[0].data.foreach_get('uv', huv); huv = huv.reshape(-1, 2)
lv = np.array([l.vertex_index for l in hme.loops]); vuv = np.zeros((len(hme.vertices), 2)); cnt = np.zeros(len(hme.vertices))
np.add.at(vuv, lv, huv); np.add.at(cnt, lv, 1); vuv /= np.maximum(cnt, 1)[:, None]
HR0 = np.array([v.co[:] for v in hme.vertices])
nbr = [[] for _ in hme.vertices]
for e in hme.edges: a, b = e.vertices; nbr[a].append(b); nbr[b].append(a)
parent = -np.ones(len(HR0), int)
for i in range(len(HR0)):
    best = None
    for j in nbr[i]:
        du, dv_ = vuv[j] - vuv[i]
        if dv_ > 1e-5 and abs(du) < abs(dv_) * 0.8 and (best is None or dv_ > best[0]): best = (dv_, j)
    if best: parent[i] = best[1]
order = np.argsort(-vuv[:, 1], kind='stable')   # 뿌리부터
arc = np.zeros(len(HR0))
for i in order:
    if parent[i] >= 0: arc[i] = arc[parent[i]] + np.linalg.norm(HR0[i] - HR0[parent[i]])
rest_tree = bvh_of([body])   # 쉬는 자세에서 두피(몸)까지 거리: 겹마다 간격을 지킨다
gap0 = np.array([max(0.003, min(0.02, (Vector(p) - rest_tree.find_nearest(Vector(p))[0]).length)) for p in HR0])
print('hair roots', int((parent < 0).sum()), 'max arc', round(float(arc.max()), 3), 'root v', np.percentile(vuv[parent < 0, 1], [0, 10, 50, 90, 100]).round(3), 'all v', np.percentile(vuv[:, 1], [0, 50, 100]).round(3))

nchild = np.zeros(len(HR0)); np.add.at(nchild, parent[parent >= 0], 1)
def drape(style):
    set_pose(style); BM = bone_mats(); Mh = BM['head']; R = Mh.to_3x3()
    tree = bvh_of([body, dress]); P = np.zeros_like(HR0)
    for i in order:
        if parent[i] < 0: P[i] = Mh @ Vector(HR0[i]); continue
        pp = Vector(P[parent[i]]); s = Vector(HR0[i] - HR0[parent[i]]); L = s.length
        if L < 1e-7: P[i] = pp; continue
        stiff = float(np.clip(1 - (arc[i] - 0.05) / 0.22, 0.12, 1))
        g = Vector((0, 0, -1))
        if style == 'far' and HR0[i][1] < HC.y + 0.01:    # 앞쪽 머리는 얼굴 앞으로 모여 쏟아진다
            g = Vector((-np.sign(HR0[i][0]) * 0.22, -0.18, -1)).normalized()
        dd = (R @ s).normalized() * stiff + g * (1 - stiff); dd.normalize()
        q = pp + dd * L
        hit, hn, _, _ = tree.find_nearest(q)
        if hit is not None:
            m = gap0[i] * (0.8 if style == 'near' else 0.6) + 0.002; off = (q - hit).dot(hn)
            if off < m: q = q + hn * (m - off); q = pp + (q - pp).normalized() * L
        P[i] = q
    for i in np.nonzero(arc < 0.035)[0]:   # 뿌리 쪽은 두피에 눕힌다(가르마에서 판 끝이 톱니처럼 서 있지 않게)
        hit, hn, _, _ = tree.find_nearest(Vector(P[i]))
        if hit is not None: P[i] = np.array(hit + hn * (0.0012 + arc[i] * 0.12))
    for _ in range(4):   # 가닥을 따라 부드럽게(부딪혀 밀린 점들이 계단처럼 꺾이지 않게), 뿌리는 그대로
        Q = P.copy(); kids = np.nonzero(parent >= 0)[0]; csum = np.zeros_like(P); np.add.at(csum, parent[kids], P[kids])
        m_ = (parent >= 0) & (nchild > 0)
        Q[m_] = P[m_] * 0.5 + 0.25 * (P[parent[m_]] + csum[m_] / nchild[m_, None])
        P = Q
        for i in np.nonzero(m_)[0]:
            hit, hn, _, _ = tree.find_nearest(Vector(P[i]))
            if hit is not None:
                off = (Vector(P[i]) - hit).dot(hn); mm = gap0[i] * 0.5 + 0.0015
                if off < mm: P[i] = np.array(Vector(P[i]) + hn * (mm - off))
    return P, BM

# 가닥 줄(뿌리 → 끝): 끝점에서 부모를 따라 올라간다
is_par = np.zeros(len(HR0), bool); is_par[parent[parent >= 0]] = True
CHAINS = []
for tip in np.nonzero(~is_par)[0]:
    ch = [tip]
    while parent[ch[-1]] >= 0: ch.append(parent[ch[-1]])
    if len(ch) >= 5 and arc[ch[-1]] == 0: CHAINS.append(ch[::-1])
hme_faces = [p.vertices[:] for p in hme.polygons]; hme_uv = [[tuple(huv[li]) for li in p.loop_indices] for p in hme.polygons]

def clumps(P, style, n=1300, seed=3):
    # 젖어 뭉친 머리 다발: 바탕 머리카락의 가닥을 따라가며 조금씩 벗어나고, 길이·굵기가 제각각이다(원래 머리 그림의 가는 세로 띠를 입힌다)
    r = np.random.default_rng(seed + (0 if style == 'far' else 50))
    Mh = bone_mats()['head']; hc = np.array(Mh @ HC)
    V, F, UV, A = [], [], [], []
    for _ in range(n):
        ch = CHAINS[r.integers(len(CHAINS))]
        frac = r.uniform(0.55, 1.0) if r.random() < 0.85 else r.uniform(0.25, 0.5)
        ch = ch[:max(4, int(len(ch) * frac))]
        w0 = r.uniform(0.008, 0.022); lift = r.uniform(0.002, 0.008); lat = r.uniform(-0.012, 0.012) * (3 if r.random() < 0.08 else 1)
        wan_a, wan_f, ph = r.uniform(0.002, 0.01), r.uniform(8, 25), r.uniform(0, 6.28)
        u0 = r.uniform(0.25, 0.75); du = r.uniform(0.35, 0.5)
        L = arc[ch[-1]] or 1; base = len(V)
        for k, vi in enumerate(ch):
            pk = P[vi]; t = arc[vi] / L
            tan = P[ch[min(k + 1, len(ch) - 1)]] - P[ch[max(k - 1, 0)]]; tan /= max(np.linalg.norm(tan), 1e-6)
            o = pk - hc
            if arc[vi] > 0.1: o[2] = 0          # 늘어진 아래쪽은 몸 바깥(수평) 방향
            o /= max(np.linalg.norm(o), 1e-6)
            sd = np.cross(tan, o); sd /= max(np.linalg.norm(sd), 1e-6)
            c = pk + o * lift * min(1.0, t * 5) * (0.5 + t) + sd * (lat * t + wan_a * t * math.sin(arc[vi] * wan_f + ph))
            w = w0 * (1 - 0.6 * t) * (0.4 if k == len(ch) - 1 else 1) * (0.3 + 0.7 * sstep(0.0, 0.1, t))
            V += [c - sd * w / 2, c + sd * w / 2]; A += [arc[vi], arc[vi]]
            v_ = 1 - t * 0.985
            if k:
                i0 = base + 2 * (k - 1); F.append((i0, i0 + 1, i0 + 3, i0 + 2))
                vp = 1 - (arc[ch[k - 1]] / L) * 0.985; UV.append([(u0 - du / 2, vp), (u0 + du / 2, vp), (u0 + du / 2, v_), (u0 - du / 2, v_)])
    return V, F, UV, A

def skin_posed(ob, P, arcs, BM):
    # 무게: 뿌리 쪽은 head, 늘어진 아래는 자세 잡은 몸의 가까운 곳 무게와 섞는다(고개를 움직이면 같이, 어깨는 뚫지 않게)
    dg = bpy.context.evaluated_depsgraph_get(); e = body.evaluated_get(dg); m = e.to_mesh()
    kd = KDTree(len(m.vertices))
    for v in m.vertices: kd.insert(v.co, v.index)
    kd.balance(); e.to_mesh_clear()
    bw = [{body.vertex_groups[g.group].name: g.weight for g in v.groups} for v in body.data.vertices]
    groups = {}
    for i in range(len(P)):
        f = float(np.clip((arcs[i] - 0.12) / 0.3, 0, 1)) * 0.8
        W = {'head': 1 - f}
        if f > 0:
            acc = {}
            for co, idx, _ in kd.find_n(Vector(P[i]), 6):
                for b_, w_ in bw[idx].items(): acc[b_] = acc.get(b_, 0) + w_
            sacc = sum(acc.values()) or 1
            for b_, w_ in acc.items(): W[b_] = W.get(b_, 0) + f * w_ / sacc
        tot = sum(W.values()); Mb = sum((BM[b_] * (w_ / tot) for b_, w_ in W.items()), Matrix(((0,) * 4,) * 4))
        ob.data.vertices[i].co = Mb.inverted() @ Vector(P[i])   # 자세 잡은 위치 → 쉬는 자세 위치
        for b_, w_ in W.items():
            if w_ / tot > 0.01:
                if b_ not in groups: groups[b_] = ob.vertex_groups.new(name=b_)
                groups[b_].add([i], w_ / tot, 'REPLACE')
    md = ob.modifiers.new('rig', 'ARMATURE'); md.object = rig; ob.parent = rig
def hair_variant(style):
    P, BM = drape(style)
    ob = make_mesh('hair_' + style, P, hme_faces, [x for f in hme_uv for x in f], M_HAIR); skin_posed(ob, P, arc, BM)
    V, F, UV, A = clumps(P, style)
    st = make_mesh('hair_' + style + '_strands', np.array(V), F, [x for f in UV for x in f], M_STRAND); skin_posed(st, np.array(V), np.array(A), BM)
    print('hair', style, len(P), 'strand verts', len(V))
    return ob
hair_far = hair_variant('far'); hair_near = hair_variant('near')
set_pose(None)
bpy.data.objects.remove(hair)

# ═════════ 6. 눈에 맺히는 빛 한 점(가까이 왔을 때만 켠다), 손끝에서 떨어지는 핏방울 ═════════
M_GLINT = mat('glint', (0, 0, 0)); M_BLOOD = mat('blood', (0.1, 0.01, 0.01), 0.2)
for s in 'LR':
    c = EYE[s]
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.0009, location=c + Vector((0.002 if s == 'L' else -0.002, -EYE_R - 0.0005, 0.003)))
    g = bpy.context.active_object; g.name = f'glint.{s}'; g.data.materials.append(M_GLINT)
    mw = g.matrix_world.copy(); g.parent = rig; g.parent_type = 'BONE'; g.parent_bone = 'head'; g.matrix_world = mw
def fingertips(s):  # 손에서 가장 아래(손끝)의 점들
    co = np.array([v.co[:] for v in body.data.vertices]); gi = body.vertex_groups[f'hand.{s}'].index
    w = np.array([max([g.weight for g in v.groups if g.group == gi], default=0) for v in body.data.vertices])
    cand = co[w > 0.9]; cand = cand[np.argsort(cand[:, 2])][:80]; picks = [cand[0]]
    for c in cand:
        if all(np.linalg.norm(c - p) > 0.015 for p in picks): picks.append(c)
        if len(picks) >= 2: break
    return picks
for s in 'LR':
    for p in fingertips(s):
        p = Vector(p.tolist())
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.0014, radius2=0.003, depth=0.04, location=p + Vector((0, 0, -0.02)))
        b = bpy.context.active_object; b.data.materials.append(M_BLOOD)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.0032, location=p + Vector((0, 0, -0.04)))
        b2 = bpy.context.active_object; b2.data.materials.append(M_BLOOD)
        activate(b); b2.select_set(True); bpy.ops.object.join(); b = bpy.context.active_object; b.name = 'drip'
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        vg = b.vertex_groups.new(name=f'hand.{s}'); vg.add(list(range(len(b.data.vertices))), 1.0, 'REPLACE')
        b.parent = rig; md = b.modifiers.new('rig', 'ARMATURE'); md.object = rig

# ═════════ 7. 내보내기 ═════════
set_pose(None)
for o in scn.objects: o.select_set(o.type in ('MESH', 'ARMATURE'))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_skins=True, export_animations=True, export_animation_mode='NLA_TRACKS',
                          export_force_sampling=True, export_optimize_animation_size=False, export_apply=False, export_yup=True,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO')
print('wrote', OUT)
