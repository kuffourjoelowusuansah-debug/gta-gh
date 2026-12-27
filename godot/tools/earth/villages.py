"""Every village and suburb of the GeoNames list (places of 500 people and more): a small village with houses where there is room, a named part of the next town where there is not.
python3 -I villages.py <geonamescache wheel> <work folder> <godot folder>"""
import sys, json, math, re, struct, zipfile, unicodedata, pickle, numpy as np, zstandard
from scipy.spatial import cKDTree
from scipy import ndimage as nd
WHL, OUT, GD = sys.argv[1:4]
M = 3000.0; CELL = 150.0; W, H = 7200, 3600; SP = 300.0
L = np.load(f'{OUT}/land.npz'); g, rough, coast, lv = L['g'], L['rough'], L['coast'], L['lv']; country = np.load(f'{OUT}/country.npy')
P = pickle.load(open(f'{OUT}/places.pkl', 'rb')); T, rivers = P['towns'], P['rivers']; roads = pickle.load(open(f'{OUT}/roads.pkl', 'rb'))
def plain(s): return re.sub(r'[^a-z0-9 ]', '', unicodedata.normalize('NFKD', s.replace('ø', 'o').replace('ł', 'l').replace('đ', 'd').replace('ß', 'ss').replace('æ', 'ae').replace('ı', 'i').replace('-', ' ')).encode('ascii', 'ignore').decode().lower()).strip()
def at(a, x, z):
    u, v = (np.asarray(x, float) / M + 180) * 20 - .5, (90 + np.asarray(z, float) / M) * 20 - .5
    return nd.map_coordinates(a, [np.atleast_1d(v), np.atleast_1d(u)], order=1, mode='nearest')
def land(x, z): return int(country[int(np.clip((90 + z / M) * 20, 0, H - 1)), int(np.clip((x / M + 180) * 20, 0, W - 1))])
V = list(json.loads(zipfile.ZipFile(WHL).read('geonamescache/data/cities500.json')).values())
V.sort(key=lambda v: -v['population'])
tt = cKDTree([(t['x'], t['z']) for t in T]); tl = cKDTree([(t['lon'], t['lat']) for t in T]); tn = [plain(t['n']) for t in T]
rp = np.concatenate([r['q'] for r in roads]); ro = np.concatenate([np.full(len(r['q']), i) for i, r in enumerate(roads)]); rk = np.concatenate([np.arange(len(r['q'])) for r in roads]); rb = np.concatenate([r['br'] for r in roads]).astype(bool)
rl = np.concatenate([[len(r['q'])] * len(r['q']) for r in roads])
# not on a bridge nor next to one, and not at the ends
bad = np.concatenate([nd.binary_dilation(np.asarray(r['br'], bool), iterations=3) for r in roads]) | (rk < 3) | (rk > rl - 4)
ok = np.where(~bad)[0]; ok = ok[(at(coast, rp[ok, 0], rp[ok, 1]) > 45)]
road = cKDTree(rp[ok]); rv = cKDTree(np.concatenate([r[2] for r in rivers])); rh = np.concatenate([np.full(len(r[2]), r[1]) for r in rivers])
used = {}
def near_used(x, z):
    i, j = int(x // SP), int(z // SP)
    return any(math.hypot(x - a, z - b) < SP for p in (-1, 0, 1) for q in (-1, 0, 1) for a, b in used.get((i + p, j + q), ()))
def clear_town(x, z):
    for i in tt.query_ball_point((x, z), 1350):
        t = T[i]
        if t.get('hero'):
            if -700 - 160 < x - t['x'] < 900 + 160 and abs(z - t['z']) < 704 + 160: return False
        else:
            if math.hypot(x - t['x'], z - t['z']) < t['R'] + 190: return False
            if t['port'] and -60 < x - t['x'] < 800 and abs(z - t['z']) < 580: return False
    return True
slope = rough / 300.0
RING = [(0, 0)] + [(r * math.cos(a), r * math.sin(a)) for r in (170, 330) for a in np.arange(0, 6.28, 6.29 / 8)]
rec = []; names = []; seen = {}; n0 = n1 = n2 = skip = 0
rng = np.random.default_rng(3)
for v in V:
    lon, lat = v['longitude'], v['latitude']; x, z = lon * M, -lat * M
    if abs(z) > 268000: continue
    p = plain(v['name'])
    if any(tn[i] == p or (len(p) > 4 and (tn[i].startswith(p) or p.startswith(tn[i]) and len(tn[i]) > 4)) for i in tl.query_ball_point((lon, lat), .3)): skip += 1; continue
    alt = {plain(a) for a in v['alternatenames']}
    if any(tn[i] in alt for i in tl.query_ball_point((lon, lat), .22)): skip += 1; continue
    key = (p, round(lon * 12), round(lat * 12))
    if key in seen: skip += 1; continue
    seen[key] = 1
    pop = v['population']; many = 4 if pop < 1200 else (6 if pop < 4000 else (9 if pop < 15000 else 13))
    d, i = tt.query((x, z)); t = T[i]
    if t.get('hero'): inside = -850 < x - t['x'] < 1050 and abs(z - t['z']) < 860
    else: inside = d < t['R'] * 1.35 + 60
    got = None
    if not inside:
        me = land(x, z)
        for q in sorted(road.query_ball_point((x, z), 420), key=lambda q: (rp[ok[q], 0] - x) ** 2 + (rp[ok[q], 1] - z) ** 2)[::2]:
            a, b = rp[ok[q]]
            if near_used(a, b) or land(a, b) != me or not clear_town(a, b): continue
            if at(slope, a, b)[0] > .3: continue
            got = (a, b, 1, many, int(ro[ok[q]]), int(rk[ok[q]])); break
        if not got:
            o = np.array(RING); X, Z = x + o[:, 0], z + o[:, 1]
            c = at(coast, X, Z); s = at(slope, X, Z); rd, ri = rv.query(np.stack([X, Z], 1)); rr, _ = road.query(np.stack([X, Z], 1))
            for k in range(len(o)):
                if c[k] < 75 or s[k] > .16 or rd[k] < rh[ri[k]] + 60 or rr[k] < 110: continue
                if near_used(X[k], Z[k]) or not clear_town(X[k], Z[k]) or land(X[k], Z[k]) != me: continue
                e = 45.0; gx = at(g, X[k] + e, Z[k])[0] - at(g, X[k] - e, Z[k])[0]; gz = at(g, X[k], Z[k] + e)[0] - at(g, X[k], Z[k] - e)[0]
                an = math.atan2(gx, -gz) if abs(gx) + abs(gz) > .2 else float(rng.uniform(0, 3.14))        # the lane runs along the slope
                got = (X[k], Z[k], 2, many, int((an % math.pi) / math.pi * 255), int(round(max(float(at(g, X[k], Z[k])[0]), 3.2) * 20))); break
    if got:
        used.setdefault((int(got[0] // SP), int(got[1] // SP)), []).append(got[:2])
        if got[2] == 1: n1 += 1
        else: n2 += 1
    else:
        got = (x, z, 0, 0, int(i), 0); n0 += 1
    rec.append(got); names.append(v['name'].replace('\n', ' '))
print('villages by a road', n1, 'on their own', n2, 'parts of towns', n0, 'already there', skip)
# in squares of 3 km, row by row
sq = [(int((r[1] + 270000) // 3000), int((r[0] + 540000) // 3000) % 360) for r in rec]
o = sorted(range(len(rec)), key=lambda i: (sq[i], -rec[i][2]))
start = np.zeros(180 * 360 + 1, np.int64)
for i in o: start[sq[i][0] * 360 + sq[i][1] + 1] += 1
start = np.cumsum(start)
R = [rec[i] for i in o]; N = [names[i] for i in o]
b = [n.encode() for n in N]; off = np.concatenate([[0], np.cumsum([len(k) for k in b])])
Zs = zstandard.ZstdCompressor(level=19)
with open(f'{GD}/earth/villages.dat', 'wb') as f:
    for a in (start.astype('<i4').tobytes(), np.array([round(r[0] * 10) for r in R], '<i4').tobytes() + np.array([round(r[1] * 10) for r in R], '<i4').tobytes(), np.array([r[2] for r in R], np.uint8).tobytes() + np.array([r[3] for r in R], np.uint8).tobytes(), np.array([r[4] for r in R], '<i4').tobytes(), np.array([r[5] for r in R], '<i4').tobytes(), off.astype('<i4').tobytes(), b''.join(b), ('\n' + '\n'.join(plain(n) for n in N) + '\n').encode()):
        c = Zs.compress(a); f.write(struct.pack('<II', len(a), len(c))); f.write(c)
import os; print(len(R), 'places', os.path.getsize(f'{GD}/earth/villages.dat') // 1024, 'KB')
