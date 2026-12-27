"""The Moon as one long picture (longitude across, latitude down), with seas, craters and bright rays.
   python3 tools/make_moon.py"""
import numpy as np
from PIL import Image
W, H = 2048, 1024
rng = np.random.default_rng(7)
lon = (np.arange(W) + .5) / W * 2 * np.pi - np.pi
lat = np.pi / 2 - (np.arange(H) + .5) / H * np.pi
LO, LA = np.meshgrid(lon, lat)
P = np.stack([np.cos(LA) * np.sin(LO), np.sin(LA), np.cos(LA) * np.cos(LO)], -1).astype(np.float32)

def noise(f, seed):
    r = np.random.default_rng(seed); o = np.zeros((H, W), np.float32)
    for _ in range(26):
        d = r.normal(size=3); d /= np.linalg.norm(d)
        o += np.sin(P @ d.astype(np.float32) * f * r.uniform(.6, 1.6) + r.uniform(0, 6.28))
    return o / 26 ** .5
rough = sum(noise(f, 10 + i) / (i + 1.4) for i, f in enumerate([4, 9, 20, 44, 95]))
col = .60 + .035 * rough
sea = np.zeros_like(col)
for lo, la, r in [(-.55, .55, .36), (.3, .5, .22), (.5, .15, .28), (.95, .28, .13), (.75, -.1, .2), (-.75, .05, .5), (-.35, -.35, .22), (.6, -.25, .14), (-.7, -.4, .14)]:
    c = np.array([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)])
    d = np.arccos(np.clip(P @ c, -1, 1)) + rough * .045
    sea = np.maximum(sea, np.clip((r - d) / .1 + .5, 0, 1))
col -= .2 * sea * (1 + .25 * rough)
hgt = rough * .02
n = 2600
for k in range(n):
    c = rng.normal(size=3); c /= np.linalg.norm(c)
    r = min(.10, .0045 / rng.random() ** .62)
    y = int((np.pi / 2 - np.arcsin(c[1])) / np.pi * H); m = int(r * 5 / np.pi * H) + 2
    a, b = max(0, y - m), min(H, y + m)
    d = np.sqrt(np.maximum(0, 2 - 2 * (P[a:b] @ c))) / r
    bowl = np.where(d < 1, d ** 2 - 1, 0) * .7 + np.exp(-((d - 1) / .16) ** 2) * .42
    hgt[a:b] += bowl * min(r * 9, .35)
    col[a:b] += np.where(d < .9, -.035, 0) + np.exp(-((d - 1) / .13) ** 2) * .05
for lo, la, r in [(-.2, -.75, .03), (-.35, .17, .03), (-.65, .14, .015), (1.0, -.15, .02), (2.4, .3, .03), (-2.2, -.4, .035)]:
    c = np.array([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)])
    u = np.cross(c, [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(c, u)
    d = np.arccos(np.clip(P @ c, -1, 1)); a = np.arctan2(P @ v, P @ u)
    ray = np.clip(np.sin(a * 7 + 1) * .5 + np.sin(a * 13 + lo) * .4 + np.sin(a * 29) * .3 - .25, 0, 1)
    col += ray * .17 * np.exp(-d / (r * 9)) * (d > r) + .12 * np.exp(-(d / (r * 1.8)) ** 2)
gx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1); gy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
col = np.clip(col, .12, .95)
rgb = np.stack([col * 1.0, col * .985, col * .955], -1)
Image.fromarray((rgb * 255).astype(np.uint8)).save('textures/moon.jpg', quality=92)
nn = np.stack([-gx * 9, gy * 9, np.ones_like(gx)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
Image.fromarray(((nn * .5 + .5) * 255).astype(np.uint8)).save('textures/moon_n.png')
