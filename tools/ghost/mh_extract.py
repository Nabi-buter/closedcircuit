# MakeHuman(CC0) 자료(ara3d-data의 .pack: gzip + 'MHP1' + JSON 머리 + 배열)를 풀어 체형·표정 타깃을 섞은 사람을 npz로 만든다
#   python3 -I mh_extract.py <assets 폴더>/ human.npz "$(cat mh_mods.json)"   → build_ghost.py가 읽는다
import sys, json, gzip, struct, numpy as np
DT = {'Uint32Array': np.uint32, 'Float32Array': np.float32, 'Uint16Array': np.uint16, 'Uint8Array': np.uint8,
      'Int32Array': np.int32, 'Int16Array': np.int16, 'Int8Array': np.int8, 'Float64Array': np.float64}
def load(f):  # → 머리(JSON), 배열 영역, 배열 이름별 (위치, 형, 길이)
    b = gzip.decompress(open(f, 'rb').read()); assert b[:4] == b'MHP1'
    n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n])
    return h, b[8 + n:], {a['name']: (a['offset'], DT[a['type']], a['length']) for a in h['arrays']}
def arr(body, spec): o, dt, l = spec; return np.frombuffer(body, dtype=dt, count=l, offset=o)
A = sys.argv[1]; OUT = sys.argv[2]; MODS = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
h, body, arrs = load(A + 'base.pack'); meta = h['meta']
P = arr(body, arrs['positions']).reshape(-1, 3).astype(np.float64).copy()
th, tb, ta = load(A + 'targets.pack'); T = th['meta']['targets']
idx = arr(tb, ta['idx']); lo = {c: arr(tb, ta[c + 'lo']) for c in 'xyz'}; hi = {c: arr(tb, ta[c + 'hi']) for c in 'xyz'}
def target(name):
    s, n, sc = T[name]; d = np.zeros((n, 3))
    for k, c in enumerate('xyz'):
        v = (lo[c][s:s + n].astype(np.int64) | (hi[c][s:s + n].astype(np.int64) << 8))
        v = np.cumsum(v) & 0xffff; v = np.where(v >= 32768, v - 65536, v); d[:, k] = v * sc
    return np.cumsum(idx[s:s + n].astype(np.int64)), d   # 정점 번호도 차분으로 저장돼 있다
def Tw(e, a, b, c): return [(a, 1 - e * 2), (b, e * 2)] if e < .5 else [(b, 2 - e * 2), (c, e * 2 - 1)]
W = {}
def add(n, w):
    if abs(w) > 1e-5: W[n] = W.get(n, 0) + w
mus = Tw(0.3, 'minmuscle', 'averagemuscle', 'maxmuscle'); wei = Tw(0.12, 'minweight', 'averageweight', 'maxweight')
add('macrodetails/asian-female-young', 1)
cup = Tw(0.35, 'mincup', 'averagecup', 'maxcup'); firm = Tw(0.3, 'minfirmness', 'averagefirmness', 'maxfirmness')
for m, a in mus:
    for w, b in wei:
        c = a * b; add(f'macrodetails/universal-female-young-{m}-{w}', c)
        add(f'macrodetails/height/female-young-{m}-{w}-maxheight', c * 0.25)
        add(f'macrodetails/proportions/female-young-{m}-{w}-idealproportions', c * 0.5)
        for cu, x in cup:
            for fi, y in firm:
                if not (cu == 'averagecup' and fi == 'averagefirmness'): add(f'breast/female-young-{m}-{w}-{cu}-{fi}', c * x * y)
for k, v in MODS.items(): add(k, v)
miss = [k for k in W if k not in T]
if miss: print('missing', miss)
for n, w in W.items():
    if n in T: i, d = target(n); P[i] += d * w
reg = arr(body, arrs['regions'])
fv = arr(body, arrs['faceVerts']).reshape(-1, 4); fuv = arr(body, arrs['faceUVs']).reshape(-1, 4); uvs = arr(body, arrs['uvs']).reshape(-1, 2)
wOff = arr(body, arrs['wOff']); wBone = arr(body, arrs['wBone']); wVal = arr(body, arrs['wVal'])
bones = meta['bones']; joints = {k: P[np.array(v)].mean(0) for k, v in meta['joints'].items()}
out = dict(pos=P, reg=reg, fv=fv, fuv=fuv, uvs=uvs, wOff=wOff, wBone=wBone, wVal=wVal,
           bones=json.dumps([(b['name'], b['parent'], joints[b['head']].tolist(), joints[b['tail']].tolist()) for b in bones]))
nb = len(bones)
def bw_dense(vi):  # 본 무게(정점 → nb)
    o = np.zeros(nb); o[wBone[wOff[vi]:wOff[vi + 1]]] = wVal[wOff[vi]:wOff[vi + 1]]; return o
def proxy(name, key):
    ph, pb, pa = load(A + 'proxies/' + name + '.pack'); m = ph['meta']
    refs = arr(pb, pa['refs']).reshape(-1, 3); wts = arr(pb, pa['weights']).reshape(-1, 3); off = arr(pb, pa['offsets']).reshape(-1, 3)
    sc = [abs(P[e[0], i] - P[e[1], i]) / e[2] if e else 1 for i, e in enumerate(m['scale'])]
    pos = (P[refs] * wts[..., None]).sum(1) + off * np.array(sc)
    fs = arr(pb, pa['faceSizes']); pfv = arr(pb, pa['faceVerts']); pfu = arr(pb, pa['faceUVs']); puv = arr(pb, pa['uvs']).reshape(-1, 2)
    bw = np.zeros((len(pos), nb))
    for j in range(3):
        for vi in range(len(pos)): bw[vi] += wts[vi, j] * bw_dense(refs[vi, j])
    out.update({key + '_pos': pos, key + '_fs': fs, key + '_fv': pfv, key + '_fu': pfu, key + '_uv': puv, key + '_bw': bw.astype(np.float32),
                key + '_del': arr(pb, pa['deleteVerts']), key + '_meta': json.dumps(m)})
for name, key in [('hair_long01', 'hair'), ('eyes_high-poly', 'eyes'), ('teeth_teeth_base', 'teeth'), ('tongue_tongue01', 'tongue'),
                  ('eyelashes_eyelashes01', 'lash'), ('eyebrows_eyebrow001', 'brow'), (sys.argv[4] if len(sys.argv) > 4 else 'outfit_toigo_halter_dress_midi', 'dress')]:
    proxy(name, key)
np.savez_compressed(OUT, **out); print('ok', OUT, P[:, 1].min(), P[:, 1].max(), len(W))
