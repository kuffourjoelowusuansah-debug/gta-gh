"""The Earth as seen from space: land, ice and lakes from Natural Earth (public domain), climate by place, and clouds.
   python3 -I tools/make_earth.py <folder with the three ne_50m .geojson files saved as .json>"""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'textures')
W, H = 4096, 2048
def mask(f):
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    for ft in json.load(open(f'{src}/{f}.json'))['features']:
        g = ft['geometry']
        for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            for k, r in enumerate(poly): d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y, *_ in r], fill=0 if k else 255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), np.float32) / 255
land, ice, lake = mask('ne_50m_land'), mask('ne_50m_glaciated_areas'), mask('ne_50m_lakes')
w, h = W // 2, H // 2
lon = ((np.arange(w) + .5) / w * 360 - 180); lat = 90 - (np.arange(h) + .5) / h * 180
LO, LA = np.meshgrid(lon, lat); a, b = np.radians(LO), np.radians(LA)
P = np.stack([np.cos(b) * np.sin(a), np.sin(b), np.cos(b) * np.cos(a)], -1).astype(np.float32)
def lattice(p, seed):
    r = np.random.default_rng(seed); t = r.random((64, 64, 64), np.float32)
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                k = (f[..., 0] if x else 1 - f[..., 0]) * (f[..., 1] if y else 1 - f[..., 1]) * (f[..., 2] if z else 1 - f[..., 2])
                o = o + k * t[(i[..., 0] + x) % 64, (i[..., 1] + y) % 64, (i[..., 2] + z) % 64]
    return o
def fbm(p, f, n, seed): return sum(lattice(p * f * 2 ** i + 31.7, seed + i) * .5 ** i for i in range(n)) / sum(.5 ** i for i in range(n)) - .5
n1 = fbm(P, 5, 7, 1); n2 = fbm(P, 22, 6, 20)
def blob(cx, cy, rx, ry, e=.35):
    d = np.hypot((LO - cx) / rx, (LA - cy) / ry) + n1 * 1.1
    return np.clip((1 - d) / e + .5, 0, 1)
dry = np.zeros((h, w), np.float32)
for q in [(-5, 22, 15, 9), (15, 23, 17, 9), (30, 23, 9, 9), (46, 23, 11, 9), (54, 30, 8, 6), (62, 40, 13, 6), (72, 27, 6, 4), (85, 40, 14, 5), (105, 42, 11, 5), (130, -25, 15, 8), (18, -24, 7, 7), (-70, -24, 3, 9), (-69, -44, 4, 7), (-112, 33, 8, 7), (-104, 26, 5, 5), (46, 7, 6, 6)]: dry = np.maximum(dry, blob(*q))
semi = np.zeros_like(dry)
for q in [(5, 14, 30, 4), (28, -20, 14, 9), (-105, 40, 9, 11), (-64, -34, 8, 9), (-42, -8, 6, 6), (140, -24, 14, 13), (118, -28, 8, 7), (75, 20, 7, 9), (40, 38, 24, 5), (70, 48, 30, 5), (36, 0, 8, 10), (-3, 40, 7, 4)]: semi = np.maximum(semi, blob(*q, .6))
wet = np.zeros_like(dry)
for q in [(-62, -4, 14, 9), (22, 0, 11, 6), (113, 0, 14, 8), (140, -5, 9, 5), (103, 14, 8, 9), (-84, 12, 6, 5), (-8, 7, 8, 3), (94, 25, 5, 5)]: wet = np.maximum(wet, blob(*q, .5))
def c(x): return np.array([int(x[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
def mix(A, B, k): return A + (B - A) * np.clip(k, 0, 1)[..., None]
al = np.abs(LA + n1 * 9)
g = np.broadcast_to(c('4d6232'), (h, w, 3)).astype(np.float32)
g = mix(g, c('2f4a28'), (al - 46) / 8); g = mix(g, c('6d6b51'), (al - 62) / 6)
g = mix(g, c('8d8455'), semi * (1 - wet)); g = mix(g, c('1f4420'), wet); 
sand = mix(np.broadcast_to(c('c9a470'), (h, w, 3)), c('b0764a'), np.clip(n2 * 3 + .45, 0, 1)); g = mix(g, sand, 0 * dry) + (sand - g) * dry[..., None]
for q in [(86, 32, 13, 4), (-71, -20, 4, 16), (-112, 47, 7, 11), (10, 46, 5, 1.6), (75, 37, 7, 4), (42, 42, 6, 1.6)]:
    m = blob(*q, .5) * np.clip(.55 + n2 * 3, 0, 1); g = mix(g, c('857a66'), m * .8); g = mix(g, c('eceff0'), m * np.clip(n2 * 9 - .6, 0, 1))
g = mix(g, c('e8edf0'), (al - 72) / 5); g *= (1 + n2 * .75)[..., None]
def up(x): return np.stack([np.asarray(Image.fromarray(x[..., i].astype(np.float32)).resize((W, H), Image.BICUBIC)) for i in range(x.shape[-1])], -1)
g = up(g); g = mix(g, c('eef3f6'), ice)
near = np.asarray(Image.fromarray((land * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32) / 255
sea = mix(np.broadcast_to(c('0b2547'), (H, W, 3)), c('1c5470'), near * 1.5); sea *= (1 + .35 * up(n1[..., None]))
polar = up(np.clip((LA - 79 + n1 * 14) / 3, 0, 1)[..., None])[..., 0]
sea = mix(sea, c('dfe8ee'), polar)
col = mix(sea, g, land); col = mix(col, c('17405c'), lake * land)
Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(f'{out}/earth.jpg', quality=90)
# clouds: bent by a slow swirl, more of them near the equator and in the westerlies
sw = np.stack([fbm(P, 2.2, 4, 50 + i * 9) for i in range(3)], -1)
cl = fbm(P * np.array([1, 1.5, 1], np.float32) + sw * .9, 3.4, 8, 90)
belt = .16 * np.exp(-(LA / 9) ** 2) + .13 * np.exp(-((np.abs(LA) - 52) / 14) ** 2) - .15 * np.exp(-((np.abs(LA) - 23) / 9) ** 2)
k = np.clip((cl + belt * .75 - .02) * 4.2, 0, 1) ** 1.15
Image.fromarray((k * 255).astype(np.uint8)).save(f'{out}/earth_clouds.png')
