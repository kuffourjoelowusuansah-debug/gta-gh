"""Third step: highways between neighbouring towns, round the hills and over the water, and everything written for the game.
python3 -I roads.py <work folder> <godot folder>"""
import sys, json, math, re, struct, pickle, unicodedata, numpy as np, zstandard
from scipy import ndimage as nd
from scipy.spatial import Delaunay, cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from skimage.graph import route_through_array
from PIL import Image
OUT, GD = sys.argv[1:3]
M = 3000.0; CELL = 150.0; W, H = 7200, 3600
D = pickle.load(open(f'{OUT}/places.pkl', 'rb')); T, rivers, EXITS, CP = D['towns'], D['rivers'], D['exits'], D['countries']
Z = np.load(f'{OUT}/land.npz'); g, rough, coast, lv = Z['g'], Z['rough'], Z['coast'], Z['lv']
country = np.load(f'{OUT}/country.npy')
def cell(x, z): return (np.asarray(x) / M + 180) * 20 - .5, (90 + np.asarray(z) / M) * 20 - .5
def at(a, x, z, o=1):
    u, v = cell(x, z); return nd.map_coordinates(a, [np.atleast_1d(v), np.atleast_1d(u)], order=o, mode='nearest')
rp = np.concatenate([r[2] for r in rivers]); rh = np.concatenate([np.full(len(r[2]), r[1]) for r in rivers]); ry = np.concatenate([r[3] for r in rivers]); rt = cKDTree(rp)

cost = 1 + rough.astype(np.float32) / 9 + np.where(coast < 30, 9, 0)
u, v = cell(rp[:, 0], rp[:, 1]); ui, vi = np.clip(np.round(u).astype(int), 0, W - 1), np.clip(np.round(v).astype(int), 0, H - 1)
cost[vi, ui] += 5
for t in T:
    b = (t['x'] - t['R'] * 1.25, t['x'] + t['R'] * 1.25, t['z'] - t['R'] * 1.25, t['z'] + t['R'] * 1.25) if not t.get('hero') else t['box']
    for q in [b] + ([(t['x'] + 330, t['x'] + 760, t['z'] - 540, t['z'] + 540)] if t['port'] and not t.get('hero') else []):
        u0, v0 = cell(q[0], q[2]); u1, v1 = cell(q[1], q[3]); cost[int(round(float(v0))):int(round(float(v1))) + 1, int(round(float(u0))):int(round(float(u1))) + 1] += 40
P = np.array([(t['x'], t['z']) for t in T]); tri = Delaunay(P)
E = {tuple(sorted((int(a), int(b)))) for s in tri.simplices for a, b in ((s[0], s[1]), (s[1], s[2]), (s[0], s[2]))}
pt = cKDTree(P)
cand = []
for a, b in E:
    L = math.dist(P[a], P[b])
    if L > 90000: continue
    m = (P[a] + P[b]) / 2; near = pt.query_ball_point(m, L / 2 * .97)
    cand.append((L * (1.0 if not [i for i in near if i not in (a, b)] else 1.6), L, a, b))
cand.sort()
adj = {i: {} for i in range(len(T))}
if len(sys.argv) > 3: cand = []          # only the files again
import heapq
def short(a, b, lim):
    best = {a: 0}; q = [(0, a)]
    while q:
        d, i = heapq.heappop(q)
        if i == b: return d
        if d > best.get(i, 1e18) or d > lim: continue
        for j, l in adj[i].items():
            if d + l < min(lim, best.get(j, 1e18)): best[j] = d + l; heapq.heappush(q, (d + l, j))
    return 1e18
ends = [0] * len(T); hx = {i: [list(e) + [0] for e in EXITS[t['hero']]] for i, t in enumerate(T) if t.get('hero')}
def end(i, other):
    t = T[i]
    if not t.get('hero'): return (t['x'], t['z'], None)
    e = [(math.dist((t['x'] + q[0], t['z'] + q[1]), other) + 4000 * q[2], n) for n, q in enumerate(hx[i])]
    n = min(e)[1]; q = hx[i][n]; return (t['x'] + q[0], t['z'] + q[1], n)
roads = []
for sea, (w, L, a, b) in [(False, c) for c in cand] + [(True, c) for c in cand]:
    if b in adj[a]: continue
    if sea and short(a, b, max(L * 6, 24000)) < 1e17: continue
    if short(a, b, L * 1.35) < L * 1.35: continue
    if (T[a].get('hero') and ends[a] >= len(hx[a]) * 1) or (T[b].get('hero') and ends[b] >= len(hx[b])): continue
    if ends[a] >= 5 or ends[b] >= 5: continue
    A = end(a, P[b]); B = end(b, P[a])
    ua, va = cell(A[0], A[1]); ub, vb = cell(B[0], B[1])
    pad = int(8 + L / CELL * .3)
    u0, u1 = max(0, int(min(ua, ub)) - pad), min(W, int(max(ua, ub)) + pad + 2); v0, v1 = max(0, int(min(va, vb)) - pad), min(H, int(max(va, vb)) + pad + 2)
    c = cost[v0:v1, u0:u1].copy()
    for e, i in ((A, a), (B, b)):
        if T[i].get('hero'): continue
        k = int(T[i]['R'] * 1.25 / CELL) + 1; uu, vv = int(round(float(cell(e[0], e[1])[0]))) - u0, int(round(float(cell(e[0], e[1])[1]))) - v0
        s = (slice(max(0, vv - k), vv + k + 1), slice(max(0, uu - k), uu + k + 1)); c[s] = np.where(c[s] > 40, c[s] - 40, c[s])
    q0 = (int(np.clip(round(float(va)) - v0, 0, v1 - v0 - 1)), int(np.clip(round(float(ua)) - u0, 0, u1 - u0 - 1))); q1 = (int(np.clip(round(float(vb)) - v0, 0, v1 - v0 - 1)), int(np.clip(round(float(ub)) - u0, 0, u1 - u0 - 1)))
    if q0 == q1: continue
    way, _ = route_through_array(c, q0, q1, fully_connected=True, geometric=True)
    way = np.array(way); d = coast[way[:, 0] + v0, way[:, 1] + u0]; seaw = (d < 0)
    if not sea and seaw.sum() > 2: continue
    if seaw.sum() * CELL * 1.2 > 1500 or c[way[:, 0], way[:, 1]].max() > 60 and not (T[a].get('hero') or T[b].get('hero')): continue
    x = (way[:, 1] + u0 + .5) * CELL - 180 * M; z = (way[:, 0] + v0 + .5) * CELL - 90 * M
    p = np.stack([x, z], 1); p[0] = A[:2]; p[-1] = B[:2]
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); n = max(4, int(s[-1] / 75)); t = np.linspace(0, s[-1], n + 1)
    p = np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1)
    e0, e1 = p[0].copy(), p[-1].copy(); p = nd.gaussian_filter1d(p, 1.7, axis=0, mode='nearest'); p[0], p[-1] = e0, e1
    ln = float(np.hypot(*np.diff(p, axis=0).T).sum())
    adj[a][b] = adj[b][a] = ln; ends[a] += 1; ends[b] += 1
    if A[2] is not None: hx[a][A[2]][2] += 1
    if B[2] is not None: hx[b][B[2]][2] += 1
    cost[way[:, 0] + v0, way[:, 1] + u0] += 3
    roads.append({'a': a, 'b': b, 'p': p, 'ea': A[2], 'eb': B[2]})
if len(sys.argv) > 3:
    roads = pickle.load(open(f'{OUT}/ways.pkl', 'rb'))
    for r in roads: adj[r['a']][r['b']] = adj[r['b']][r['a']] = 1
print('roads', len(roads), 'km', sum(sum(np.hypot(*np.diff(r['p'], axis=0).T)) for r in roads) / 1000)

pickle.dump(roads, open(f'{OUT}/ways.pkl', 'wb'))
# ---- where each road enters its towns
gates = {i: [] for i in range(len(T))}
for n, r in enumerate(roads):
    for side, i in ((0, r['a']), (1, r['b'])):
        if T[i].get('hero'): continue
        p = r['p'] if side == 0 else r['p'][::-1]; d = np.hypot(p[:, 0] - T[i]['x'], p[:, 1] - T[i]['z']); k = int(np.argmax(d > T[i]['R'] * 1.7)) or len(p) - 1
        gates[i].append([math.atan2(p[k, 1] - T[i]['z'], p[k, 0] - T[i]['x']), n, side])
for i, l in gates.items():
    fixed = [0.0] if T[i]['port'] else []
    gap = min(0.62, 2 * math.pi / (len(l) + len(fixed) + .5))
    for _ in range(60):
        for q in l:
            for o in [z[0] for z in l if z is not q] + fixed:
                d = (q[0] - o + math.pi) % (2 * math.pi) - math.pi
                if abs(d) < gap: q[0] += (gap - abs(d)) * .55 * (1 if d >= 0 else -1)
    for q in l:
        q[0] = (q[0] + math.pi) % (2 * math.pi) - math.pi; roads[q[1]]['g%d' % q[2]] = q[0]
STEP = 48.0
bridges = 0
for r in roads:
    p = r['p']; head = []; tail = []
    for side, i in ((0, r['a']), (1, r['b'])):
        t = T[i]
        if t.get('hero'):
            e = EXITS[t['hero']][r['ea'] if side == 0 else r['eb']]; o = np.array([0, -1.0]) if e[1] < 0 else np.array([0, 1.0]); c = np.array([t['x'] + e[0], t['z'] + e[1]])
            l = [c, c + o * 50, c + o * 110]; d = np.hypot(*(p - c).T); keep = d > 230
        else:
            c = np.array([t['x'], t['z']]); o = np.array([math.cos(r['g%d' % side]), math.sin(r['g%d' % side])]); R = t['R']
            l = [c + o * (R + 6), c + o * (R + 45), c + o * (R + 95)]; keep = np.hypot(*(p - c).T) > R + 190
        k = np.where(keep)[0]
        if side == 0: p = p[k[0]:] if len(k) else p[-1:]; head = l
        else: p = p[:k[-1] + 1] if len(k) else p[:1]; tail = l[::-1]
    q = np.concatenate([head, p, tail]); q = q[np.concatenate([[True], np.hypot(*np.diff(q, axis=0).T) > 4])]
    # a round line through them
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T) ** .5)])
    t = np.gradient(q, s, axis=0); out = []
    for k in range(len(q) - 1):
        d = s[k + 1] - s[k]; m = max(1, int(round(math.dist(q[k], q[k + 1]) / STEP)))
        for j in range(m):
            f = j / m; out.append((2*f**3-3*f*f+1) * q[k] + (f**3-2*f*f+f) * d * t[k] + (3*f*f-2*f**3) * q[k + 1] + (f**3-f*f) * d * t[k + 1])
    out.append(q[-1]); q = np.array(out)
    ya, yb = T[r['a']]['y'], T[r['b']]['y']
    y = np.maximum(at(g, q[:, 0], q[:, 1]), 3.0); y = nd.gaussian_filter1d(y, 2, mode='nearest')
    c = at(coast, q[:, 0], q[:, 1]); l = at(lv, q[:, 0], q[:, 1]); need = np.where(c < 45, l + 5.5, 0)
    d, i = rt.query(q); over = d < rh[i] + 14; need = np.maximum(need, np.where(over, ry[i] + 5.0, 0))
    y = np.maximum(y, need); n = len(y); seg = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
    lim = .085
    y[:1] = ya; y[-1:] = yb
    up = np.maximum.accumulate((np.maximum(y, need)) - 0)     # room for the ramps
    lo = np.maximum(ya - lim * seg, yb - lim * (seg[-1] - seg)); hi = np.minimum(ya + lim * seg, yb + lim * (seg[-1] - seg))
    for _ in range(3):
        y = np.minimum(np.maximum(y, lo), np.maximum(hi, need))
        for k in range(1, n): y[k] = max(y[k], y[k - 1] - lim * (seg[k] - seg[k - 1]))
        for k in range(n - 2, -1, -1): y[k] = max(y[k], y[k + 1] - lim * (seg[k + 1] - seg[k]))
        y = nd.gaussian_filter1d(y, 2, mode='nearest'); y = np.maximum(y, need - .5); y[0] = ya; y[-1] = yb
    y[1] = ya * .9 + y[1] * .1; y[-2] = yb * .9 + y[-2] * .1
    b = (c < 25) & (y > l + 2.5) | (d < rh[i] + 9)
    b = nd.binary_dilation(b, iterations=1); b[:2] = b[-2:] = False
    r['q'], r['y'], r['br'] = q, y, b; bridges += int((np.diff(b.astype(int)) == 1).sum())
print('bridges', bridges, 'points', sum(len(r['q']) for r in roads))
con = {}
def find(x):
    while con.setdefault(x, x) != x: x = con[x]
    return x
for r in roads: con[find(r['a'])] = find(r['b'])
from collections import Counter
print('largest networks', Counter(find(i) for i in range(len(T))).most_common(8), 'alone', sum(1 for i in range(len(T)) if not adj[i]))

# ---- files
def slug(s): return re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()).strip('-') or 'town'
seen = set(T[i]['hero'] for i in range(8)); out = []
for t in T:
    i = t.get('hero') or slug(t['n'])
    if not t.get('hero'):
        if i in seen: i += '-' + t['a3'].lower()
        while i in seen: i += 'x'
        seen.add(i)
    out.append([i, t['n'], t['c'], round(t['x'], 1), round(t['z'], 1), round(t['y'], 2), t['k'], t['R'], int(t['port']), int(t['cap']), t['reg'], int(t['pop'])])
gt = [[[round(q[0], 3), q[1]] for q in sorted(gates[i])] for i in range(len(T))]
names = [[c['NAME_EN'] or c['NAME'], c['ADM0_A3'], c['CONTINENT'], c['SUBREGION']] for c in CP]
json.dump({'towns': out, 'gates': gt, 'countries': names, 'rivers': [[r[0], r[1]] for r in rivers]}, open(f'{GD}/earth/world.json', 'w'), ensure_ascii=False, separators=(',', ':'))
Zs = zstandard.ZstdCompressor(level=19)
def pack(f, b): c = Zs.compress(b); f.write(struct.pack('<II', len(b), len(c))); f.write(c)
with open(f'{GD}/earth/lines.dat', 'wb') as f:
    f.write(struct.pack('<II', len(roads), len(rivers)))
    # every road pressed on its own, so that only those near you are read
    body = []; o = 0; ix = []
    for r in roads:
        q = r['q']; c = Zs.compress(np.round(q * 10).astype('<i4').T.tobytes() + np.round(r['y'] * 20).astype('<i2').tobytes() + r['br'].astype(np.uint8).tobytes())
        lo, hi = q.min(0), q.max(0); ix.append(struct.pack('<iiiiiiII', r['a'], r['b'], *[int(k) for k in (lo[0], lo[1], hi[0], hi[1])], len(q), o)); body.append(c); o += len(c)
    pack(f, b''.join(ix)); f.write(struct.pack('<I', o)); f.write(b''.join(body))
    body = []; o = 0; ix = []
    for r in rivers:
        q = r[2]; c = Zs.compress(np.round(q * 10).astype('<i4').T.tobytes() + np.round(r[3] * 20).astype('<i2').tobytes())
        lo, hi = q.min(0), q.max(0); ix.append(struct.pack('<iiiiiiII', int(r[1]), 0, *[int(k) for k in (lo[0], lo[1], hi[0], hi[1])], len(q), o)); body.append(c); o += len(c)
    pack(f, b''.join(ix)); f.write(struct.pack('<I', o)); f.write(b''.join(body))
S = 120
tiles = []
hh = np.round(g * 20).astype('<i2'); cc = np.round(np.clip(coast / 5, -127, 127)).astype(np.int8); ll = np.round(lv * 20).astype('<i2'); kk = country.astype('<u2')
def ext(a, y, x): return a[np.clip(np.arange(y, y + S + 1), 0, H - 1)][:, np.arange(x, x + S + 1) % W]      # one more row and column, so that edges meet
hh[coast < -600] = 0
for y in range(0, H, S):
    for x in range(0, W, S): tiles.append(Zs.compress(ext(hh, y, x).tobytes() + ext(cc, y, x).tobytes() + ext(rough, y, x).tobytes() + ext(ll, y, x).tobytes() + ext(kk, y, x).tobytes()))
with open(f'{GD}/earth/ground.dat', 'wb') as f:
    o = 8 + 4 * (len(tiles) + 1); f.write(struct.pack('<II', S, len(tiles)))
    for t in tiles: f.write(struct.pack('<I', o)); o += len(t)
    f.write(struct.pack('<I', o)); [f.write(t) for t in tiles]
pickle.dump(roads, open(f'{OUT}/roads.pkl', 'wb'))
import os; print({n: os.path.getsize(f'{GD}/earth/{n}') // 1024 for n in os.listdir(f'{GD}/earth')})
