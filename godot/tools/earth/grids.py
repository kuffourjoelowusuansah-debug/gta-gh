"""First step of the Earth: grids of 0.05 degrees made from public map data.
python3 -I grids.py <raw folder> <work folder>
raw/ne: Natural Earth 10m geojson; raw/dem: terrarium height tiles, zoom 5; raw/blue: Blue Marble picture."""
import sys, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
RAW, OUT = sys.argv[1], sys.argv[2]
W, H, M = 7200, 3600, 3000.0          # cells, and metres to a degree
which = sys.argv[3:] or ['height', 'coast', 'land', 'colour']

def load(n): return json.load(open(f'{RAW}/ne/{n}.geojson'))['features']
def polys(g):
    if g is None: return
    for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): yield p
def draw(im, feats, val, k):
    d = ImageDraw.Draw(im)
    for f, v in zip(feats, val):
        for p in polys(f['geometry']):
            for i, r in enumerate(p):
                a = np.asarray(r)[:, :2]
                q = np.stack([(a[:, 0] + 180) * 20 * k, (90 - a[:, 1]) * 20 * k], 1)
                if len(q) > 2: d.polygon([tuple(t) for t in q], fill=int(v) if i == 0 else 0)

if 'height' in which:
    n = 8192
    dem = np.zeros((n, n), np.float32)
    for x in range(32):
        for y in range(32):
            t = np.asarray(Image.open(f'{RAW}/dem/{x}_{y}.png').convert('RGB')).astype(np.float32)
            dem[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    lat = np.clip(90 - (np.arange(H) + .5) / 20, -85, 85)
    v = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n - .5
    u = (np.arange(W) + .5) / W * n - .5
    vv, uu = np.meshgrid(v, u, indexing='ij')
    h = nd.map_coordinates(dem, [vv, uu], order=1, mode='nearest').astype(np.float32)
    np.save(f'{OUT}/height.npy', h); print('height', h.min(), h.max())

if 'coast' in which:
    k = 2
    land = Image.new('L', (W * k, H * k), 0)
    L = load('ne_10m_land') + load('ne_10m_minor_islands')
    draw(land, L, [1] * len(L), k)
    lakes = [f for f in load('ne_10m_lakes') if f['geometry'] and (f['properties']['scalerank'] or 0) <= 8]
    lk = Image.new('I', (W * k, H * k), 0)
    draw(lk, lakes, range(1, len(lakes) + 1), k)
    lake = np.asarray(lk).astype(np.int32)
    solid = (np.asarray(land) > 0)
    # lakes smaller than a few cells are left out
    cnt = np.bincount(lake.ravel()); small = np.where(cnt < 10)[0]; lake[np.isin(lake, small)] = 0
    dry = solid & (lake == 0)
    cell = M / 20 / k
    inn = nd.distance_transform_edt(dry).astype(np.float32); outt = nd.distance_transform_edt(~dry).astype(np.float32)
    d = np.where(dry, inn - .5, .5 - outt) * cell
    d = d.reshape(H, k, W, k).mean((1, 3))
    np.save(f'{OUT}/coast.npy', d.astype(np.float32))
    np.save(f'{OUT}/lake.npy', lake[::k, ::k].astype(np.int32))
    print('coast', (d > 0).mean(), 'lakes', len(np.unique(lake)) - 1)

if 'land' in which:
    C = load('ne_10m_admin_0_countries')
    im = Image.new('I', (W, H), 0); draw(im, C, range(1, len(C) + 1), 1)
    a = np.asarray(im).astype(np.int32)
    ix = nd.distance_transform_edt(a == 0, return_distances=False, return_indices=True)
    near = a[ix[0], ix[1]].astype(np.uint16)       # the sea takes the nearest country
    np.save(f'{OUT}/country.npy', near); np.save(f'{OUT}/country_in.npy', a.astype(np.uint16))
    print('countries', len(C))

if 'colour' in which:
    im = Image.open(f'{RAW}/blue/package/example/img/earth-blue-marble.jpg').convert('RGB').resize((3600, 1800), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    d = np.load(f'{OUT}/coast.npy').reshape(1800, 2, 3600, 2).mean((1, 3))
    ok = (d > 60) & ~((a[..., 2] > a[..., 0] + 8) & (a[..., 2] > a[..., 1]) & (a.sum(-1) < 260))
    ix = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    a = a[ix[0], ix[1]]
    np.save(f'{OUT}/colour.npy', a.astype(np.uint8)); print('colour', ok.mean())
