"""What grows where: a small picture of ground colours and one of landscapes, from the satellite picture.
python3 -I life.py <work folder> <godot folder>"""
import sys, numpy as np
from scipy import ndimage as nd
from PIL import Image
OUT, GD = sys.argv[1:3]
a = np.load(f'{OUT}/colour.npy').astype(np.float32).reshape(900, 2, 1800, 2, 3).mean((1, 3))
Z = np.load(f'{OUT}/land.npz'); g = Z['g'].reshape(900, 4, 1800, 4).mean((1, 3))
lat = 90 - (np.arange(900) + .5) / 5; lat = np.abs(lat)[:, None] * np.ones((1, 1800)); lon = (-180 + (np.arange(1800) + .5) / 5)[None] * np.ones((900, 1)); sl = 90 - (np.arange(900)[:, None] + .5) / 5 * np.ones((1, 1800))
n = nd.gaussian_filter(np.random.default_rng(3).normal(size=lat.shape), 9); n /= n.std(); true = lat.copy(); lat = lat + n * 1.7; fine = nd.gaussian_filter(np.random.default_rng(4).normal(size=lat.shape), 1.6); fine /= fine.std()
r, gr, b = a[..., 0], a[..., 1], a[..., 2]; L = a.mean(-1); warm = r - b; green = gr - r
NAMES = ['ice', 'tundra', 'taiga', 'woods', 'farm', 'med', 'steppe', 'sand', 'rock', 'savanna', 'jungle', 'tropic']
k = np.full(L.shape, 4)
hot = lat < 24
arid = (warm > 38) & (L > 95)
k[(lat >= 48) & (L < 62)] = 2
k[(lat < 48) & (lat >= 24) & (L < 58)] = 3
k[(lat >= 48) & (L >= 62)] = 4
k[(lat >= 35) & (lat < 46) & (warm > 28) & (L >= 58)] = 6
k[(lat >= 24) & (lat < 35) & (warm > 28) & (L >= 58)] = 6
k[hot & (L < 58) & (warm < 34)] = 10
k[hot & (L >= 58)] = 9
k[hot & (L >= 48) & (L < 66) & (warm < 32)] = 11
k[arid & (lat < 38)] = 8
k[(warm > 62) & (L > 128) & (lat < 38)] = 7
k[(lat > 56) & (L >= 62)] = 2
eu = (sl > 43) & (sl < 58) & (lon > -11) & (lon < 58) & ~arid & (L < 90); k[eu] = np.where(fine > 0.25, 3, 4)[eu]
us = (sl > 30) & (sl < 46) & (lon > -98) & (lon < -70) & (L > 46) | (sl > 22) & (sl < 40) & (lon > 104) & (lon < 122); k[us] = np.where(fine > 0.1, 3, 4)[us]
med = ((sl > 30) & (sl < 44.5) & (lon > -10) & (lon < 37) | (sl > 32) & (sl < 40) & (lon < -117) & (lon > -125) | (sl < -30) & (sl > -38) & (lon < -69) & (lon > -74) | (sl < -31.5) & (lon > 17) & (lon < 20) | (sl < -30) & (lon > 114) & (lon < 118.5)) & ~arid
k[med] = 5
k[(lat > 67) & (L >= 55)] = 1; k[(lat > 60) & (g > 45)] = 1; k[(true < 45) & (g > 185)] = 6; k[(true < 45) & (g > 225) & (L > 70)] = 1
k[(L > 190) & (true > 40) | (sl < -61) | (g > 330 - np.maximum(true - 25, 0) * 4.6) & (g > 90)] = 0
k = nd.median_filter(k, 3)
# the colour of the ground, lighter than from space
c = a.copy(); m = c.mean(-1, keepdims=True); c = m + (c - m) * 1.15; c = np.clip(c * 1.25 + 26, 0, 255)
Image.fromarray(c.astype(np.uint8)).save(f'{GD}/earth/tint.png', optimize=True); Image.fromarray(k.astype(np.uint8)).save(f'{GD}/earth/life.png', optimize=True)
PAL = np.array([[250, 250, 255], [170, 175, 160], [30, 80, 60], [40, 120, 50], [150, 190, 90], [180, 170, 80], [200, 190, 130], [240, 215, 150], [200, 150, 100], [220, 190, 80], [0, 90, 20], [90, 160, 60]], np.uint8)
land = Z['coast'].reshape(900, 4, 1800, 4).mean((1, 3)) > 0
v = PAL[k]; v[~land] = [40, 80, 130]; Image.fromarray(v).save(f'{OUT}/life_view.png')
