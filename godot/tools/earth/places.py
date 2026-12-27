"""Second step: where the towns lie, how the rivers run and how high the land is in the game.
python3 -I places.py <raw folder> <work folder> <web towns json>"""
import sys, json, math, re, unicodedata, numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
RAW, OUT, WEB = sys.argv[1:4]
M = 3000.0; CELL = 150.0; W, H = 7200, 3600
h = np.load(f'{OUT}/height.npy'); coast = np.load(f'{OUT}/coast.npy'); lake = np.load(f'{OUT}/lake.npy'); country = np.load(f'{OUT}/country.npy'); cin = np.load(f'{OUT}/country_in.npy')
def load(n): return json.load(open(f'{RAW}/ne/{n}.geojson'))['features']
def world(lon, lat): return lon * M, -lat * M
def cell(x, z): return (x / M + 180) * 20 - .5, (90 + z / M) * 20 - .5
def at(g, x, z):
    u, v = cell(np.asarray(x, float), np.asarray(z, float))
    return nd.map_coordinates(g, [np.atleast_1d(v), np.atleast_1d(u)], order=1, mode='nearest')
C = load('ne_10m_admin_0_countries'); CP = [c['properties'] for c in C]

# ---- heights: a little more than twice as steep as real, so that hills are hills at this size
dry = coast > 0
g = 2.6 + 0.055 * np.maximum(h, 0) ** 0.985
ix = nd.distance_transform_edt(~dry, return_distances=False, return_indices=True)
g = np.where(dry, g, g[ix[0], ix[1]]).astype(np.float32)
soft = nd.gaussian_filter(g, 1.0)
g = np.where(coast > 0, 0.65 * g + 0.35 * soft, soft).astype(np.float32)
rough = np.clip(nd.maximum_filter(g, 3) - nd.minimum_filter(g, 3), 0, 255)

# ---- the level of lakes
lv = np.zeros((H, W), np.float32)
n = lake.max()
low = nd.minimum(np.where(True, 2.6 + 0.055 * np.maximum(h, 0) ** 0.985, 0), lake, range(1, n + 1))
low = np.concatenate([[0], np.nan_to_num(np.asarray(low, float), nan=0, posinf=0)])
low = np.maximum(low - 1.6, 0)
CASP = [i for i, f in enumerate([f for f in load('ne_10m_lakes') if f['geometry'] and (f['properties']['scalerank'] or 0) <= 8]) if 'aspian' in str(f['properties'].get('name'))]
for i in CASP: low[i + 1] = 0
wet = (lake > 0) | (coast <= 0)
lv = np.where(lake > 0, low[lake], 0.0)
ix = nd.distance_transform_edt(~wet, return_distances=False, return_indices=True)
lv = lv[ix[0], ix[1]].astype(np.float32)
lv = np.where(wet, lv, nd.gaussian_filter(lv, 1.2)).astype(np.float32)

# ---- the eight great cities, by hand
BOX = (-700, 900, -704, 704)
HERO = {'accra': ('Accra', 5.68, -0.30), 'london': ('London', 51.55, -0.16), 'paris': ('Paris', 48.86, 2.33), 'newyork': ('New York', 40.95, -74.12), 'rio': ('Rio de Janeiro', -22.62, -43.25), 'cairo': ('Cairo', 30.02, 31.62), 'tokyo': ('Tokyo', 35.80, 139.55), 'sydney': ('Sydney', -33.85, 150.85)}
EXITS = {'accra': [(250, -704), (250, 704)], 'london': [(250, -704), (250, 704)], 'paris': [(150, -704), (150, 704)], 'newyork': [(250, -704), (250, 704)], 'rio': [(380, -704), (-40, 704)], 'cairo': [(150, -704), (-200, -704)], 'tokyo': [(250, -704), (-100, 704)], 'sydney': [(150, 704)]}
hx = {k: world(v[2], v[1]) for k, v in HERO.items()}
zz, xx = np.meshgrid((np.arange(H) + .5) * CELL - 90 * M, (np.arange(W) + .5) * CELL - 180 * M, indexing='ij')
def window(x, z, r):
    u, v = cell(x, z); k = int(r / CELL) + 2
    return slice(max(0, int(v) - k), int(v) + k + 2), slice(max(0, int(u) - k), int(u) + k + 2)
sea_tree = None
def nearest_sea(x, z):
    s = window(x, z, 30000); m = (coast[s] < -400) & (lake[s] == 0)
    d = np.hypot(xx[s] - x, zz[s] - z); d[~m] = 1e9; i = np.unravel_index(d.argmin(), d.shape)
    return xx[s][i], zz[s][i]
for k, (x, z) in hx.items():
    s = window(x, z, 2500)
    o = np.maximum(np.maximum(x + BOX[0] - xx[s], xx[s] - x - BOX[1]), np.maximum(z + BOX[2] - zz[s], zz[s] - z - BOX[3]))
    coast[s] = np.maximum(coast[s], 420 - o)
extra = []
for k in ('rio', 'sydney'):          # the bay west of them, out to the ocean
    x, z = hx[k]
    a = np.array([x - 1000, z]); b = np.array(nearest_sea(x - 1100, z + (900 if k == 'rio' else 0)))
    way = [a, np.array([x - 1300, z + (1000 if k == 'rio' else -900)]), b]
    for p, q in zip(way, way[1:]):
        for t in np.linspace(0, 1, 40):
            c = p + (q - p) * t; s = window(*c, 1500)
            coast[s] = np.minimum(coast[s], np.hypot(xx[s] - c[0], zz[s] - c[1]) - 620)
for k, off, half in (('london', -205, 62), ('newyork', -250, 112), ('paris', -390, 38)):
    x, z = hx[k]
    b = nearest_sea(x + off, z + 720)
    extra.append((k + ' river', half, [(x + off, z + 690), (x + off, z + 1100), ((x + off + b[0]) / 2 - 200, (z + 1100 + b[1]) / 2 + 300), b]))
    extra.append((k + ' river', half, [(x + off, z - 690), (x + off, z - 1100), (x + off - 500, z - 2600), (x + off - 300, z - 4200)]))

# ---- rivers
def smooth(p, step):
    p = np.asarray(p, float); d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    keep = np.concatenate([[True], np.diff(d) > 1]); p, d = p[keep], d[keep]
    if len(p) < 2: return p
    k = max(2, int(d[-1] / step) + 1); t = np.linspace(0, d[-1], k)
    q = np.stack([np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])], 1)
    if k > 6:
        e0, e1 = q[0].copy(), q[-1].copy()
        q = nd.gaussian_filter1d(q, 1.6, axis=0, mode='nearest'); q[0], q[-1] = e0, e1
    return q
rng = np.random.default_rng(5)
rivers = []
def add_river(name, half, pts, fixed=None):
    q = smooth(pts, 50)
    if len(q) < 4: return
    if fixed is None:                      # small windings the map is too coarse for
        t = np.gradient(q, axis=0); t /= np.hypot(*t.T)[:, None] + 1e-6
        w = nd.gaussian_filter1d(rng.normal(size=len(q)), 5, mode='nearest') * 95 * np.minimum(1, np.minimum(np.arange(len(q)), np.arange(len(q))[::-1]) / 10)
        q = q + np.stack([-t[:, 1], t[:, 0]], 1) * w[:, None]
    if fixed is not None: y = np.full(len(q), fixed, float)
    else:
        y = nd.gaussian_filter1d(nd.minimum_filter1d(at(g, q[:, 0], q[:, 1]), 5), 3, mode='nearest') - 2.6
        if y[-len(y) // 4:].mean() > y[:max(1, len(y) // 4)].mean(): q, y = q[::-1], y[::-1]
        y = np.minimum.accumulate(y)
        c = at(coast, q[:, 0], q[:, 1]); l = at(lv, q[:, 0], q[:, 1])
        y = np.maximum(y, 0); y = np.where(c < 20, l, y)
        for i in range(1, len(y)):
            if c[i] >= 20: y[i] = min(y[i], y[i - 1])
        for i in range(len(y) - 2, -1, -1): y[i] = min(y[i], y[i + 1] + 7.0) if c[i] >= 20 else y[i]
    rivers.append([name, half, q, y])
R = sorted([f for f in load('ne_10m_rivers_lake_centerlines') if f['geometry'] and f['properties']['scalerank'] <= 8], key=lambda f: f['properties']['scalerank'])
for f in R:
    r = f['properties']['scalerank']; half = 26 if r <= 2 else (19 if r <= 4 else (13 if r <= 6 else 9))
    G = f['geometry']
    for l in ([G['coordinates']] if G['type'] == 'LineString' else G['coordinates']):
        a = np.asarray(l)[:, :2]
        x, z = a[:, 0] * M, -a[:, 1] * M
        # leave out what runs through the great cities
        ok = np.ones(len(x), bool)
        for X, Z in hx.values(): ok &= ~((np.abs(x - X - 100) < 1500) & (np.abs(z - Z) < 1400))
        runs = np.split(np.arange(len(x)), np.where(np.diff(ok.astype(int)) != 0)[0] + 1)
        for s in runs:
            if ok[s[0]] and len(s) > 2: add_river(f['properties'].get('name_en') or f['properties'].get('name') or 'River', half, np.stack([x[s], z[s]], 1))
for n, half, p in extra: add_river(n, half, p, 0.0)
# side rivers come in at the level of the river they join
tree = cKDTree(np.concatenate([r[2] for r in rivers])); owner = np.concatenate([[i] * len(r[2]) for i, r in enumerate(rivers)]); ly = np.concatenate([r[3] for r in rivers])
for i, r in enumerate(rivers):
    for q in tree.query_ball_point(r[2][-1], 110):
        if owner[q] != i and rivers[owner[q]][1] >= r[1]:
            t = ly[q]; m = len(r[3]); r[3] = np.minimum(r[3], t + 3.0 * np.arange(m)[::-1] ** .8) if t < r[3][-1] else r[3]
            break
print('rivers', len(rivers), sum(len(r[2]) for r in rivers))
rtree = cKDTree(np.concatenate([r[2] for r in rivers])); rhalf = np.concatenate([np.full(len(r[2]), r[1]) for r in rivers])

# ---- towns
def plain(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower())
T = []
for f in load('ne_10m_populated_places'):
    p = f['properties']; lon, lat = f['geometry']['coordinates'][:2]
    cap = p['FEATURECLA'] in ('Admin-0 capital', 'Admin-0 capital alt', 'Admin-0 region capital')
    T.append({'n': p['NAME'], 'lat': lat, 'lon': lon, 'pop': max(p['POP_MAX'] or 0, 0), 'cap': cap, 'a3': p['ADM0_A3'], 'reg': p['ADM1NAME'] or '', 'land': p['ADM0NAME']})
have = cKDTree([(t['lon'], t['lat']) for t in T])
for w in json.load(open(WEB)):
    near = have.query_ball_point((w['lon'], w['lat']), 0.6)
    if any(plain(T[i]['n'])[:5] == plain(w['name'])[:5] for i in near) or any(math.hypot(T[i]['lon'] - w['lon'], T[i]['lat'] - w['lat']) < 0.12 for i in near): continue
    T.append({'n': w['name'], 'lat': w['lat'], 'lon': w['lon'], 'pop': {3: 1500000, 2: 300000}.get(w['tier'], 40000), 'cap': False, 'a3': '', 'reg': '', 'land': w['country']})
ISLES = [('Marigot', 18.07, -63.08, 'MAF'), ('Philipsburg', 18.02, -63.04, 'SXM'), ('Saint-Pierre', 46.78, -56.18, 'SPM'), ('Adamstown', -25.07, -130.1, 'PCN'), ('Brades', 16.79, -62.21, 'MSR'), ('Gustavia', 17.9, -62.85, 'BLM'), ('The Valley', 18.22, -63.05, 'AIA'), ('Road Town', 18.43, -64.62, 'VGB'), ('Jamestown', -15.93, -5.72, 'SHN'), ('Saint Helier', 49.19, -2.1, 'JEY'), ('Saint Peter Port', 49.46, -2.54, 'GGY'), ('Kingston', -29.06, 167.96, 'NFK'), ('Mata-Utu', -13.28, -176.17, 'WLF'), ('Yaren', -0.55, 166.92, 'NRU'), ('Port-aux-Francais', -49.35, 70.22, 'ATF'), ('Flying Fish Cove', -10.42, 105.68, 'IOA'), ('Diego Garcia', -7.31, 72.41, 'IOT')]
for n, la, lo, a in ISLES:
    if not any(plain(t['n']) == plain(n) and abs(t['lat'] - la) < 1 for t in T): T.append({'n': n, 'lat': la, 'lon': lo, 'pop': 5000, 'cap': True, 'a3': a, 'reg': '', 'land': ''})
print('candidates', len(T))
def tier(t): p = t['pop']; k = 4 if p >= 5e6 else (3 if p >= 1e6 else (2 if p >= 2.5e5 else (1 if p >= 4e4 else 0))); return max(k, 2 if t['cap'] and p > 1e5 else (1 if t['cap'] else 0))
RAD = [80, 110, 150, 190, 235]
placed, grid = [], {}
def rect(x, z, R, port): r = R * 1.6 + 40; return (x - r, max(x + r, x + 770) if port else x + r, z - max(r, 520 if port else 0), z + max(r, 520 if port else 0))
def cells(b): return [(i, j) for i in range(int(b[0] // 3000), int(b[1] // 3000) + 1) for j in range(int(b[2] // 3000), int(b[3] // 3000) + 1)]
def free(b, m=130):
    seen = set()
    for c in cells((b[0] - m, b[1] + m, b[2] - m, b[3] + m)):
        for i in grid.get(c, ()):
            if i in seen: continue
            seen.add(i); q = placed[i]['box']
            if b[0] - m < q[1] and b[1] + m > q[0] and b[2] - m < q[3] and b[3] + m > q[2]: return False
    return True
def put(t, x, z, R, port, base):
    t.update(x=float(x), z=float(z), R=R, port=port, box=rect(x, z, R, port) if not t.get('hero') else (x + BOX[0] - 60, x + BOX[1] + 60, z + BOX[2] - 60, z + BOX[3] + 60), y=float(base))
    placed.append(t)
    for c in cells(t['box']): grid.setdefault(c, []).append(len(placed) - 1)
for k, (n, lat, lon) in HERO.items():
    x, z = hx[k]; s = next((t for t in T if plain(t['n']) == plain(n) and abs(t['lat'] - lat) < 1.5 and abs(t['lon'] - lon) < 1.5), None)
    T.remove(s); s['hero'] = k; s['k'] = 4; put(s, x, z, 240, True, 2.4)
OFF = [(0.0, 0.0)] + [(r * math.cos(a), r * math.sin(a)) for r in (160, 330, 520, 740, 980) for a in np.arange(0, 2 * math.pi, 2 * math.pi / 12)]
FAR = OFF + [(r * math.cos(a), r * math.sin(a)) for r in (1300, 1700, 2200, 2800, 3500) for a in np.arange(0, 2 * math.pi, 2 * math.pi / 16)]
T.sort(key=lambda t: (-t['cap'], -tier(t), -t['pop']))
lost = 0; slope = rough / 300.0
for t in T:
    k = tier(t); x0, z0 = world(t['lon'], t['lat'])
    done = False
    for port in ((True, False) if k >= 2 or t['cap'] else (False,)):
        for kk in ([k] if not t['cap'] else range(k, -1, -1)):
            R = RAD[kk]; o = np.array(FAR if t['cap'] else OFF); X = x0 + o[:, 0]; Z = z0 + o[:, 1]
            Z = np.clip(Z, -84 * M, 89 * M)
            c = at(coast, X, Z); s = at(slope, X, Z); rd, ri = rtree.query(np.stack([X, Z], 1)); rd = rd - rhalf[ri]
            cost = np.hypot(o[:, 0], o[:, 1]) + 500 * s + 4 * np.maximum(0, R * 1.02 - c) + 25 * np.maximum(0, R + 30 - rd)
            if port: cost = cost + 1.0 * np.maximum(0, 300 - at(coast, X + 600, Z)) + 900 * at(slope, X + 600, Z) + 6 * np.maximum(0, 60 - (rtree.query(np.stack([X + 600, Z], 1))[0]))
            for i in np.argsort(cost):
                if cost[i] > (6000 if t['cap'] else 1500): break
                if free(rect(X[i], Z[i], R, port)):
                    t['k'] = kk; put(t, X[i], Z[i], R, port, max(3.0, float(at(g, X[i], Z[i])[0]))); done = True; break
            if done: break
        if done: break
    if not done: lost += 1
print('placed', len(placed), 'lost', lost, 'airports', sum(t['port'] for t in placed), [sum(t['k'] == i for t in placed) for i in range(5)])
a3 = {}
for i, p in enumerate(CP): a3.setdefault(p['ADM0_A3'], i); a3.setdefault(p['ISO_A3'], i)
for t in placed:
    i = a3.get(t['a3'])
    if i is None:
        u, v = cell(*world(t['lon'], t['lat'])); i = int(country[int(np.clip(v, 0, H - 1)), int(np.clip(u, 0, W - 1))]) - 1
    t['c'] = i
print('countries with a town', len({t['c'] for t in placed}), 'of', len(CP), [CP[i]['NAME'] for i in range(len(CP)) if i not in {t['c'] for t in placed}])
for t in placed:
    if t['a3'] == '' : t['a3'] = CP[t['c']]['ADM0_A3']
np.savez(f'{OUT}/land.npz', g=g, rough=rough.astype(np.uint8), coast=coast, lv=lv)
import pickle; pickle.dump({'towns': placed, 'rivers': rivers, 'exits': EXITS, 'countries': [{k: p[k] for k in ('NAME', 'NAME_LONG', 'NAME_EN', 'ADM0_A3', 'CONTINENT', 'SUBREGION', 'REGION_WB', 'SOVEREIGNT')} for p in CP]}, open(f'{OUT}/places.pkl', 'wb'))
