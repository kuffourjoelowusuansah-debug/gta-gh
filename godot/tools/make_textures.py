"""Prepares the photo textures, shop signs and sky. python3 make_textures.py <folder with unpacked packs> <fonts folder> <out>
Photos: "free urban textures", "real asphalt texture pack", "60 CC0 vegetation textures", palm trees by Nobiax (all CC0, opengameart.org)."""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src, fonts, out = sys.argv[1:4]
rng = np.random.default_rng(7)
save = lambda a, n, **k: Image.fromarray(np.clip(a * 255, 0, 255).astype('u1')).save(f'{out}/{n}', **k)
arr = lambda im: np.asarray(im.convert('RGB'), float) / 255

def blur(h, r):
    k = np.exp(-0.5 * (np.fft.fftfreq(h.shape[0])[:, None] ** 2 + np.fft.fftfreq(h.shape[1])[None] ** 2) * (2 * np.pi * r) ** 2)
    return np.fft.ifft2(np.fft.fft2(h) * k).real
def normal(h, s):
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5
def photo(f, n, size=1024, strength=3.0, flat=0.0, gain=1.0, sat=1.0):
    a = arr(Image.open(f'{src}/{f}').convert('RGB').resize((size, size), Image.LANCZOS)); g = a.mean(-1)
    if flat: a = a * (1 - flat + flat * g.mean() / np.maximum(blur(g, size / 14), 0.02))[..., None]   # no big blotches, so tiling does not show
    a = a.mean(-1, keepdims=True) + (a - a.mean(-1, keepdims=True)) * sat
    save(a * gain, n + '.png'); g = a.mean(-1); save(normal(blur(g, 1) * 0.7 + blur(g, 4) * 0.8, strength), n + '_n.png')

photo('x_a/ground_asphalt_old_06.png', 'asphalt', strength=5, flat=0.8)
photo('x_g/ground_brick_parker.png', 'paving', strength=5, flat=0.5)
photo('x_g/grass_patchy.png', 'ground', strength=3, flat=0.6)
photo('Concrete.png', 'concrete', 512, strength=5, flat=0.7)

# stained wall: the clean strips beside the window of a photographed old wall, mirrored so that it repeats
w = arr(Image.open(f'{src}/x_b/building_front3.png').convert('RGB').resize((1024, 1024), Image.LANCZOS))
s = w[95:800, 6:250]; s = np.concatenate([s, s[:, ::-1]], 1); s = np.concatenate([s, s[::-1]], 0)
s = arr(Image.fromarray((s * 255).astype('u1')).resize((1024, 1024), Image.LANCZOS)); s = s / s.mean((0, 1)); save(np.clip(s * 0.72, 0, 1), 'wall.png'); save(normal(blur(s.mean(-1), 1.2), 4), 'wall_n.png')
for f, n in (('building_garage.png', 'shutter'),):
    im = Image.open(f'{src}/x_b/{f}').convert('RGB'); W, H = im.size
    if n == 'shutter': im = im.crop((int(W * 0.715), int(H * 0.17), int(W * 0.955), int(H * 0.985)))
    im.resize((512, 512), Image.LANCZOS).save(f'{out}/{n}.png')

# palm: trunk and leaf, with see-through edges bled outwards so no black rim shows
def leaf(im, n, size, gain):
    im = im.convert('RGBA').resize(size, Image.LANCZOS); a = np.asarray(im, float) / 255; c, m = a[..., :3], a[..., 3]
    hard = (m > 0.6).astype(float)[..., None]; acc, wt = c * hard, hard.copy()
    for r in (2, 6, 16, 48):
        b = np.stack([blur(acc[..., k], r) for k in range(3)], -1) / np.maximum(blur(wt[..., 0], r), 1e-3)[..., None]; miss = wt[..., 0] < 0.5; f = blur(wt[..., 0], r) > 0.02
        q = miss & f; acc[q] = b[q]; wt[q] = 1
    Image.fromarray((np.clip(np.dstack([np.clip(acc * gain, 0, 1), m]), 0, 1) * 255).astype('u1'), 'RGBA').save(f'{out}/{n}.png')
leaf(Image.open(f'{src}/x_palm3/diffuse.tga'), 'palm', (1024, 1024), np.array([1.5, 1.6, 1.3]))
Image.open(f'{src}/x_palm3/normal.tga').convert('RGB').resize((1024, 1024)).save(f'{out}/palm_n.png')
sheet = Image.new('RGBA', (1024, 1024))   # four branches for the round trees and bushes
for i, k in enumerate((47, 46, 47, 45)):
    im = Image.open(f'{src}/x_pl/plant_{k}.png').convert('RGBA'); im = im.crop(im.getbbox()); im.thumbnail((500, 500)); sheet.paste(im, (i % 2 * 512 + (512 - im.width) // 2, i // 2 * 512 + 512 - im.height))
leaf(sheet, 'leaves', (1024, 1024), 1.15)

# soft noise for big stains and patches
def fbm(n, octs, base=4):
    t = np.zeros((n, n)); f = np.sqrt(np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2) * n
    for o in range(octs):
        z = np.fft.fft2(rng.standard_normal((n, n))); b = base * 2 ** o; t += (lambda q: q / q.std())(np.fft.ifft2(z * np.exp(-((f - b) / (b * 0.4)) ** 2)).real) * 0.5 ** o
    return np.clip(t / t.std() * 0.2 + 0.5, 0, 1)
save(np.stack([fbm(512, 5), fbm(512, 5, 8), fbm(512, 4, 24)], -1), 'noise.png')

# sixteen shop signs, painted and a little worn
F = lambda s, w=800: (lambda f: (f.set_variation_by_axes([w]), f)[1])(ImageFont.truetype(f'{fonts}/sofia.ttf', s))
G = lambda s, w=700: (lambda f: (f.set_variation_by_axes([w]), f)[1])(ImageFont.truetype(f'{fonts}/overpass.ttf', s))
SIGNS = [('Makola Fabrics', 'Wax prints, lace and tailoring', '7a1f2b', 'f4e3b5'), ('Osu Pharmacy', 'Open every day until 10', '0b6b4a', 'ffffff'), ('Coastline Phones', 'Repairs, screens and chargers', '123a6b', 'ffd23f'), ('Harbour Grill', 'Tilapia, rice and cold drinks', '1d1b18', 'f2a23a'),
         ('Unity Hardware', 'Paint, cement, pipes and tools', 'c8531c', 'fff4e2'), ('Bright Star Salon', 'Braids, cuts and colour', '5b2a6e', 'f7d6ea'), ('City Savings Bank', 'Loans and accounts', 'f1efe8', '16324f'), ('Kojo Motors', 'Tyres, oil and batteries', 'ecc21b', '1a1a1a'),
         ('Sunrise Bakery', 'Fresh bread from 5 am', 'fbe9c6', '8a3b12'), ('Palm Court Hotel', 'Rooms and conference hall', '0f3d3e', 'e9d8a6'), ('Laterite Studio', 'Photos and passport pictures', 'b3432b', 'ffffff'), ('Eastgate Clinic', 'Walk in, no appointment', 'e8f3f5', '0d6e8a'),
         ('Blue Kiosk', 'Airtime and mobile money', '1756a9', 'ffffff'), ('Ring Road Books', 'School and stationery', '2f4a26', 'f3ead2'), ('Atlantic Foods', 'Rice, oil and provisions', 'd9d4c7', 'a3161f'), ('Volta Electricals', 'Fans, fridges and TVs', '20262c', '7fd1f7')]
hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
o = Image.new('RGB', (2048, 2048)); wear = np.asarray(Image.open(f'{out}/noise.png'), float) / 255
for i, (t, u, bg, fg) in enumerate(SIGNS):
    im = Image.new('RGB', (1024, 256), hexc(bg)); d = ImageDraw.Draw(im); s = 150
    while d.textlength(t, F(s)) > 900: s -= 4
    left = i % 3 != 1; x = 56 if left else 512
    d.text((x, 100), t, fill=hexc(fg), font=F(s), anchor='lm' if left else 'mm'); d.text((x, 204), u, fill=hexc(fg), font=G(40), anchor='lm' if left else 'mm')
    if i % 4 == 0: d.rectangle([0, 0, 1023, 12], fill=hexc(fg)); d.rectangle([0, 243, 1023, 255], fill=hexc(fg))
    a = np.asarray(im, float) / 255; n = np.tile(wear, (1, 2, 1))[(i * 60) % 250:(i * 60) % 250 + 256]
    a = a * (0.86 + 0.2 * n[..., :1]); chip = np.clip((n[..., 2:] - 0.86) * 9, 0, 1) * 0.5; a = a * (1 - chip) + 0.55 * chip; a *= 1 - 0.25 * np.clip(1 - np.arange(256)[:, None, None] / 40, 0, 1) * n[..., 1:2]
    o.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')), (i % 2 * 1024, i // 2 * 256))
o.save(f'{out}/signs.png')

# late afternoon sky, whole circle: haze at the horizon, heaped clouds that are lit from the sun's side
W, H = 2048, 1024
el = (0.5 - (np.arange(H) + 0.5) / H) * np.pi; az = (np.arange(W) + 0.5) / W * 2 * np.pi
A, E = np.meshgrid(az, el); d = np.stack([np.cos(E) * np.sin(A), np.sin(E), -np.cos(E) * np.cos(A)], -1)
sun = np.array([np.cos(0.66) * np.sin(2.2), np.sin(0.66), -np.cos(0.66) * np.cos(2.2)]); mu = d @ sun; up = np.clip(d[..., 1], 0, 1)
sky = np.array([0.16, 0.36, 0.70]) * (1 - up[..., None] ** 0.45) * 0 + (np.array([0.70, 0.78, 0.84]) * np.exp(-up * 5.5)[..., None] + np.array([0.17, 0.38, 0.72]) * (1 - np.exp(-up * 5.5))[..., None])
sky += np.array([1.0, 0.86, 0.62]) * (np.clip(mu, 0, 1) ** 12 * 0.22 + np.clip(mu, 0, 1) ** 300 * 0.5)[..., None]
N = 1024; cl = fbm(N, 7, 3); big = fbm(N, 3, 2)
def look(tex, x, z):
    x, z = (x % 1) * N, (z % 1) * N; i, j = x.astype(int) % N, z.astype(int) % N; fx, fz = x - np.floor(x), z - np.floor(z)
    return (tex[j, i] * (1 - fx) + tex[j, (i + 1) % N] * fx) * (1 - fz) + (tex[(j + 1) % N, i] * (1 - fx) + tex[(j + 1) % N, (i + 1) % N] * fx) * fz
t = 1 / (np.clip(d[..., 1], 0, 1) + 0.10); px, pz = d[..., 0] * t * 0.13 + 0.3, d[..., 2] * t * 0.13 + 0.1
dens = lambda ox, oz: np.clip((look(cl, px + ox, pz + oz) * 0.75 + look(big, px * 0.6, pz * 0.6) * 0.45 - 0.62) * 4.5, 0, 1)
c0 = dens(0, 0); shade = sum(dens(sun[0] * 0.012 * k, sun[2] * 0.012 * k) for k in (1, 2, 3)) / 3
col = np.array([1.0, 0.97, 0.92]) * (1 - 0.24 * shade[..., None]) * (1 - 0.10 * c0[..., None]) + np.array([0.02, 0.04, 0.08]) * shade[..., None]
al = c0 * np.clip(up * 9, 0, 1) * 0.95; sky = sky * (1 - al[..., None]) + col * al[..., None]
below = np.clip(-d[..., 1] * 12, 0, 1)[..., None]; sky = sky * (1 - below) + np.array([0.42, 0.40, 0.36]) * below
save(sky, 'sky.png'); print(sorted(os.listdir(out)))
