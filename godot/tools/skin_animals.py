"""Joins each animal's body, neck, head and legs into one smooth skin, instead of parts pushed into each other.
Eyes, ears, horns, manes and tails are kept as they are.
   pip install numba numpy scipy scikit-image trimesh fast-simplification
   python3 tools/skin_animals.py [kind...]      then run tools/build_extras.gd"""
import json, struct, sys, os, glob
from concurrent.futures import ProcessPoolExecutor
import numpy as np
os.environ.setdefault('OMP_NUM_THREADS', '1')
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import trimesh, fast_simplification, numba
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'animals')
ATT = ["position", "normal", "color", "aPart", "aPivot", "aWeight", "aKnee", "aPat"]

def read(k):
    b = open(f'{D}/{k}.bin', 'rb').read(); L = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + L]); o = 4 + L; g = {}
    for a in ATT:
        if a in h['at']:
            n = h['n'] * h['at'][a]; g[a] = np.frombuffer(b, np.float32, n, o).reshape(h['n'], -1); o += n * 4
    return g, (np.frombuffer(b, np.uint32, h['idx'], o).reshape(-1, 3) if h['idx'] else np.arange(h['n']).reshape(-1, 3))

def write(k, g, idx):
    h = json.dumps({'n': len(g['position']), 'idx': idx.size, 'at': {a: g[a].shape[1] for a in ATT if a in g}}).encode()
    with open(f'{D}/skin/{k}.bin', 'wb') as f:
        f.write(struct.pack('<I', len(h)) + h)
        for a in ATT:
            if a in g: f.write(g[a].astype('<f4').tobytes())
        f.write(idx.astype('<u4').tobytes())

@numba.njit(fastmath=True, cache=True)
def inside(q, t):
    """How many times the surface goes round each point: about 1 inside, 0 outside."""
    o = np.zeros(len(q), np.float32)
    for i in range(len(q)):
        w = 0.0
        for j in range(len(t)):
            ax, ay, az = t[j, 0, 0] - q[i, 0], t[j, 0, 1] - q[i, 1], t[j, 0, 2] - q[i, 2]
            bx, by, bz = t[j, 1, 0] - q[i, 0], t[j, 1, 1] - q[i, 1], t[j, 1, 2] - q[i, 2]
            cx, cy, cz = t[j, 2, 0] - q[i, 0], t[j, 2, 1] - q[i, 1], t[j, 2, 2] - q[i, 2]
            la, lb, lc = np.sqrt(ax*ax + ay*ay + az*az), np.sqrt(bx*bx + by*by + bz*bz), np.sqrt(cx*cx + cy*cy + cz*cz)
            det = ax * (by*cz - bz*cy) + ay * (bz*cx - bx*cz) + az * (bx*cy - by*cx)
            w += np.arctan2(det, la*lb*lc + (ax*bx + ay*by + az*bz) * lc + (bx*cx + by*cy + bz*cz) * la + (cx*ax + cy*ay + cz*az) * lb)
        o[i] = w / (2 * np.pi)
    return o

def smin(a, b, k):
    h = np.clip(1 - np.abs(a - b) / k, 0, 1)
    return np.minimum(a, b) - h * h * k * .25

def caps(u, fi):
    """Lids for tubes that are open at an end, so that inside and outside are clear."""
    e = np.concatenate([fi[:, [0, 1]], fi[:, [1, 2]], fi[:, [2, 0]]]); have = set(map(tuple, e)); nxt = {b: a for a, b in have if (b, a) not in have}
    T = []; N = []
    while nxt:
        s, c = next(iter(nxt.items())); loop = [s]; del nxt[s]
        while c != s and c in nxt: loop.append(c); c = nxt.pop(c)
        if len(loop) < 3: continue
        q = u[loop]; m = q.mean(0); r = np.roll(q, -1, 0); n = np.cross(q - m, r - m).sum(0); n = n / (np.linalg.norm(n) + 1e-12)
        for lo, hi in ((0, .34), (.34, .67), (.67, 1)):        # rings, so that the samples lie close together
            a, b, c1, d = m + (q - m) * lo, m + (r - m) * lo, m + (r - m) * hi, m + (q - m) * hi
            T += [np.stack([a, d, c1], 1), np.stack([a, c1, b], 1)]; N += [np.broadcast_to(n, (len(q) * 2, 3, 3))]
    return (np.concatenate(T), np.concatenate(N)) if T else (np.zeros((0, 3, 3)), np.zeros((0, 3, 3)))

def work(k):
    g, idx = read(k); P = g['position']; part = np.round(g['aPart'][:, 0]).astype(int) if 'aPart' in g else np.zeros(len(P), int)
    u, inv = np.unique(np.round(P, 4), axis=0, return_inverse=True); f = inv.reshape(-1)[idx]
    cc = trimesh.graph.connected_components(np.vstack([f[:, :2], f[:, 1:]]), nodes=np.arange(len(u)))
    lab = np.zeros(len(u), int)
    for i, c in enumerate(cc): lab[c] = i
    vl = lab[inv.reshape(-1)]
    size = P.max(0) - P.min(0); H = size[1]; sea = k.startswith('sea_'); bird = k.startswith('bird_')
    full = max(size[1], size[2])
    fuse = []
    for i in range(len(cc)):
        w = vl == i; e = P[w].max(0) - P[w].min(0); n = len(np.unique(inv.reshape(-1)[w])); p = part[w][0]
        thin = np.sort(e)[0] < .035 * full
        big = n >= 130 or (n == 106 and p == 5 and k == 'elephant') or (n == 82 and p == 6 and k == 'kangaroo') or (bird and p == 0 and e.max() > .12 and n > 100)
        if sea: big = e.max() > .2 * full * .6
        if big and (not thin or sea and k != 'sea_turtle') and p not in (7, 8) and n != 66: fuse.append(i)
    if not fuse or sea: return k, 0
    res = 118 if not (sea or bird) else 90
    keep = np.isin(vl, fuse); lo = P[keep].min(0); hi = P[keep].max(0); st = (hi - lo).max() / res; lo = lo - 4 * st; dim = (np.ceil((hi - lo) / st) + 5).astype(int)
    ax = [lo[i] + st * np.arange(dim[i]) for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32); Q = G.reshape(-1, 3)
    span = .05 * full if not sea else .06 * full
    kk = span * (.12 + .88 * np.clip((Q[:, 1] - (.30 * H + P[:, 1].min())) / (.22 * H), 0, 1)) if not (sea or bird) else np.full(len(Q), span)
    total = None; torso = None
    order = sorted(fuse, key=lambda i: (part[vl == i][0] != 0, -np.prod(P[vl == i].max(0) - P[vl == i].min(0))))
    for i in order:
        fi = f[(lab[f[:, 0]] == i)]
        m = trimesh.Trimesh(u, fi, process=False)
        n = np.zeros_like(u); vn = np.zeros((len(u), 3)); np.add.at(vn, inv.reshape(-1)[vl == i], g['normal'][vl == i])
        pts = m.triangles_center; W = [(1 / 3, 1 / 3, 1 / 3), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8), (.5, .5, 0), (0, .5, .5), (.5, 0, .5)]
        tri = m.triangles; tn = vn[fi]; ct, cn = caps(u, fi); tri = np.concatenate([tri, ct]); tn = np.concatenate([tn, cn]); S = np.concatenate([np.einsum('ijk,j->ik', tri, np.array(w)) for w in W]); N = np.concatenate([np.einsum('ijk,j->ik', tn, np.array(w)) for w in W])
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        near = np.all((Q > S.min(0) - 3 * span) & (Q < S.max(0) + 3 * span), 1)
        d = np.full(len(Q), 3 * span, np.float32); dd, j = cKDTree(S).query(Q[near], k=4)
        lo2, hi2 = tri.reshape(-1, 3).min(0), tri.reshape(-1, 3).max(0); d[near] = dd[:, 0]
        box = near & np.all((Q > lo2) & (Q < hi2), 1); w = np.abs(inside(Q[box].astype(np.float32), tri.astype(np.float32)))
        d[box] = np.where(w > .5, -d[box], d[box])
        if part[vl == i][0] == 0 and (torso is None): torso = d.copy()
        total = d if total is None else smin(total, d, kk)
    from scipy.ndimage import gaussian_filter
    V = gaussian_filter(total.reshape(dim), .9)
    v, fc, nn, _ = marching_cubes(V, 0.0, spacing=(st,) * 3); v = v + lo
    goal = 6200 if not (sea or bird) else 2600
    if len(fc) > goal: v, fc = fast_simplification.simplify(v.astype(np.float32), fc.astype(np.int32), target_reduction=1 - goal / len(fc), agg=5)
    m = trimesh.Trimesh(v, fc, process=True); parts = m.split(only_watertight=False); m = max(parts, key=lambda x: len(x.faces)) if len(parts) > 1 else m
    v, fc = np.asarray(m.vertices), np.asarray(m.faces)
    from scipy.interpolate import RegularGridInterpolator as RGI
    VG = [RGI(ax, x, bounds_error=False, fill_value=None) for x in np.gradient(V, st)]
    n = np.stack([x(v) for x in VG], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    # colours, legs and knees come from the old surface next to it
    src = np.where(keep)[0]; t = cKDTree(P[src]); dd, j = t.query(v, k=8); w = 1 / (dd + .006 * full) ** 2; w /= w.sum(1, keepdims=True); j = src[j]
    out = {'position': v, 'normal': n, 'color': np.einsum('ij,ijk->ik', w, g['color'][j])}
    if 'aPart' in g:
        near = j[:, 0]; td = RGI(ax, torso.reshape(dim), bounds_error=False, fill_value=None)(v) if torso is not None else np.full(len(v), 9.)
        for a in ('aPart', 'aPivot', 'aKnee', 'aPat', 'aWeight'):
            if a in g: out[a] = g[a][near].copy()
        same = (part[j] == part[near][:, None]) * w; same /= same.sum(1, keepdims=True)
        out['aWeight'] = np.einsum('ij,ijk->ik', same, g['aWeight'][j]); out['aKnee'][:, 3:] = np.einsum('ij,ijk->ik', same, g['aKnee'][j][:, :, 3:])
        leg = np.isin(part[near], (1, 2, 3, 4)); b = np.clip((td + .012 * full) / (.065 * full), 0, 1); b = b * b * (3 - 2 * b)
        out['aWeight'][leg] *= b[leg][:, None]
        if 'aPat' in out and (part == 0).any(): out['aPat'][leg & (b < .55)] = np.median(g['aPat'][part == 0])
    rest = ~keep; ri = np.where(rest)[0]; mp = -np.ones(len(P), int); mp[ri] = np.arange(len(ri)) + len(v)
    for a in out: out[a] = np.vstack([out[a], g[a][ri]])
    fi = idx[np.all(rest[idx], 1)]
    write(k, out, np.vstack([fc, mp[fi]]) if len(fi) else fc)
    return k, len(fc) + len(fi)

if __name__ == '__main__':
    ks = sys.argv[1:] or [os.path.basename(x)[:-4] for x in sorted(glob.glob(f'{D}/*.bin'))]
    with ProcessPoolExecutor(3) as ex:
        for r in ex.map(work, ks): print(*r)
