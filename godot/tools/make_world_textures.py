"""Pictures for the wider world: brick, stone, slate, grass, rock, sand, leaves, shop signs of each city and the world map.
python3 make_world_textures.py <folder with unpacked packs> <fonts folder> <countryBorders.ts> <out folder>
Photos: the same CC0 packs as make_textures.py. Outlines: Natural Earth, public domain. Lettering: Overpass, Sofia Sans, Noto Sans JP and Arabic (OFL)."""
import sys, re, json, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src, fonts, borders, out = sys.argv[1:5]
rng = np.random.default_rng(5)
save = lambda a, n: Image.fromarray(np.clip(a * 255, 0, 255).astype('u1')).save(f'{out}/{n}.png')
load = lambda f: Image.open(f'{src}/{f}').convert('RGB')
arr = lambda im: np.asarray(im.convert('RGB'), float) / 255
def blur(h, r):
    k = np.exp(-0.5 * (np.fft.fftfreq(h.shape[0])[:, None] ** 2 + np.fft.fftfreq(h.shape[1])[None] ** 2) * (2 * np.pi * r) ** 2)
    return np.fft.ifft2(np.fft.fft2(h) * k).real
def normal(h, s):
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5
def flat(a, k, r=14):
    g = a.mean(-1); return a * (1 - k + k * g.mean() / np.maximum(blur(g, a.shape[0] / r), 0.02))[..., None]
def fbm(n, octs, base=4, gain=0.5):
    t = np.zeros((n, n)); f = np.sqrt(np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2) * n
    for o in range(octs):
        z = np.fft.fft2(rng.standard_normal((n, n))); b = base * 2 ** o; q = np.fft.ifft2(z * np.exp(-((f - b) / (b * 0.4)) ** 2)).real; t += q / q.std() * gain ** o
    return np.clip(t / t.std() * 0.2 + 0.5, 0, 1)

# grey-toned masonry that every building tints with its own colour: [rows, bricks per row, mortar width, unevenness]
def masonry(n, size, rows, per, mortar, uneven, name, strength, grain):
    y, x = np.mgrid[0:size, 0:size] / size
    r = np.floor(y * rows).astype(int); fy = y * rows - r; off = (r % 2) * 0.5
    c = np.floor(x * per + off).astype(int) % per; fx = (x * per + off) % 1
    tone = rng.uniform(1 - uneven, 1 + uneven * 0.6, (rows, per))[r, c]; warm = rng.uniform(-1, 1, (rows, per))[r, c]
    wob = (fbm(size, 4, 16) - 0.5) * 0.35
    ex = np.minimum(fx, 1 - fx) / per * size; ey = np.minimum(fy, 1 - fy) / rows * size
    e = np.clip((np.minimum(ex, ey) - mortar + wob * mortar * 2) / (mortar * 0.8), 0, 1)
    g = 0.86 + (fbm(size, 5, 20, 0.75) - 0.5) * grain; big = 0.9 + fbm(size, 3, 2) * 0.2
    a = np.stack([tone * g * (1 + warm * uneven * 0.12), tone * g, tone * g * (1 - warm * uneven * 0.12)], -1) * 0.78
    a = a * e[..., None] + np.array([0.80, 0.78, 0.74]) * (0.75 + 0.3 * fbm(size, 4, 30)[..., None]) * (1 - e[..., None])
    save(a * big[..., None], name); save(normal(blur(e * (0.7 + 0.3 * tone) + g * 0.35, 1.0), strength), name + '_n')
masonry(1, 1024, 32, 10, 2.2, 0.22, 'brick', 3.2, 0.5)
masonry(1, 1024, 8, 5, 1.6, 0.07, 'stone', 2.2, 0.28)
masonry(1, 512, 24, 14, 0.8, 0.2, 'slate', 3.0, 0.35)
masonry(1, 512, 32, 32, 0.8, 0.08, 'tile', 1.6, 0.06)

def photo(f, n, size, strength, k=0.6, gain=1.0):
    a = flat(arr(load(f).resize((size, size), Image.LANCZOS)), k); save(a * gain, n); g = a.mean(-1); save(normal(blur(g, 1) * 0.7 + blur(g, 4) * 0.8, strength), n + '_n')
photo('x_g/grass_rough.png', 'grass', 1024, 3)
photo('x_g/ground_dead_leaves1.png', 'forest', 1024, 4)
photo('x_g/ground_cobblestone5.png', 'cobbles', 1024, 5)
photo('x_g/ground_brick_parker2.png', 'pavers', 1024, 4)
# rock: ridged noise with cracks and layers; sand: ripples
n = 1024; y, x = np.mgrid[0:n, 0:n] / n
a, b, c = fbm(n, 7, 6, 0.8), fbm(n, 6, 5, 0.6), fbm(n, 6, 20, 0.85)
layer = (y * 17 + (a - 0.5) * 2.6) % 1; bed = np.abs(layer - 0.5) * 2; split = (x * 9 + (b - 0.5) * 3.5 + np.floor(y * 17 + (a - 0.5) * 2.6) * 0.37) % 1
crack = np.clip((1 - bed) * 7, 0, 1) * 0.6 + 0.4 * np.clip(np.abs(split - 0.5) * 22, 0, 1); h = crack * 0.45 + bed * -0.12 + a * 0.45 + c * 0.35
g = np.clip(0.50 + (h - h.mean()) * 0.62, 0.05, 1); save(np.stack([g * 1.08, g, g * 0.93], -1), 'rock'); save(normal(blur(h, 1.0), 7), 'rock_n')
w = 0.5 + 0.5 * np.sin(2 * np.pi * (y * 14 + (fbm(n, 4, 2) - 0.5) * 3.2)); w = w ** 1.6; f = fbm(n, 4, 90, 0.8)
save(np.stack([0.80 + 0 * w, 0.68 + 0 * w, 0.50 + 0 * w], -1) * (0.86 + 0.1 * w + 0.12 * (f - 0.5))[..., None], 'sand'); save(normal(w * 0.8 + f * 0.25, 5), 'sand_n')
# a flecked salt-and-pepper mosaic in waves, as on the promenade of Rio
wave = np.sin(2 * np.pi * x) * 0.115; inside = ((y * 2 + wave) % 1) < 0.5; tone = np.where(inside, 0.86, 0.13)
cell = 64; jr = rng.uniform(0.85, 1.1, (cell, cell)); yy, xx = (y * cell).astype(int), (x * cell).astype(int); fx, fy = x * cell % 1, y * cell % 1
gap = np.clip(np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * 9, 0.45, 1); t = tone * jr[yy, xx] * gap; save(np.stack([t, t * 0.98, t * 0.94], -1), 'waves'); save(normal(gap, 2), 'waves_n')

# leaves: each sheet holds four branches; the see-through edge is bled outwards so that no dark rim shows
def sheet(ids, name, gain, size=512):
    s = Image.new('RGBA', (size * 2, size * 2))
    for i, k in enumerate(ids):
        im = Image.open(f'{src}/x_pl/plant_{k}.png').convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()); im.thumbnail((size - 12, size - 12), Image.LANCZOS)
        s.paste(im, (i % 2 * size + (size - im.width) // 2, i // 2 * size + size - 6 - im.height))
    a = np.asarray(s, float) / 255; c, m = a[..., :3], a[..., 3]; hard = (m > 0.6).astype(float)[..., None]; acc, wt = c * hard, hard.copy()
    for r in (2, 6, 16, 48):
        f = np.maximum(blur(wt[..., 0], r), 1e-3); b = np.stack([blur(acc[..., k], r) for k in range(3)], -1) / f[..., None]; q = (wt[..., 0] < 0.5) & (f > 0.02); acc[q] = b[q]; wt[q] = 1
    Image.fromarray((np.clip(np.dstack([np.clip(acc * np.array(gain), 0, 1), m]), 0, 1) * 255).astype('u1'), 'RGBA').save(f'{out}/{name}.png')
sheet((30, 34, 30, 34), 'fir', [0.85, 1.15, 0.85])
sheet((41, 44, 41, 47), 'gum', [1.35, 1.35, 1.1])
sheet((26, 23, 25, 39), 'jungle', [1.15, 1.25, 0.9])
sheet((36, 37, 36, 26), 'tufts', [1.25, 1.3, 1.0])

# shop signs
def font(f, s, w):
    t = ImageFont.truetype(f'{fonts}/{f}.ttf', s)
    try: t.set_variation_by_axes([w] if f != 'notosansarabic' else [w, 100])
    except Exception: pass
    return t
B = [('123a6b', 'ffffff'), ('0b4a35', 'f4e3b5'), ('7a1f2b', 'f4e3b5'), ('1a1a1a', 'f2efe6'), ('f1efe8', '16324f'), ('ecc21b', '1a1a1a'), ('2f4a5c', 'ffffff'), ('5b2a6e', 'f7d6ea'), ('fbe9c6', '8a3b12'), ('0f3d3e', 'e9d8a6'), ('b3432b', 'ffffff'), ('e8f3f5', '0d6e8a'), ('1756a9', 'ffffff'), ('2f4a26', 'f3ead2'), ('d9d4c7', 'a3161f'), ('20262c', '7fd1f7')]
SIGNS = {
 'london': 'Harrow & Pike|Books, old and new;The Copper Kettle|Tea and scones;Thames Cycles|Sales and repairs;The Lord Nelson|Ales, wines and pies;Albion Chemist|Open until late;Fenwick Hats|Since 1891;Blue Door Records|Vinyl bought and sold;Mayfair Flowers|Fresh every morning;Golden Fry|Fish and chips;Kings Cross Keys|Cut while you wait;The Red Teapot|Cafe;Barclay Lane Dental|New patients welcome;Union Tailors|Suits and alterations;Greenleaf Grocers|Fruit and vegetables;Piccadilly Prints|Maps and pictures;Oxford Optics|Eyes tested',
 'paris': 'Boulangerie Martin|Pain, croissants, tartes;Café du Coin|Bar, brasserie;Pharmacie Centrale|Ouvert tous les jours;Fromagerie Blanche|Fromages affinés;Librairie Saint-Louis|Livres neufs et anciens;Au Petit Marché|Fruits et légumes;Fleurs de Lune|Bouquets et plantes;Chez Colette|Cuisine maison;Pressing Voltaire|Nettoyage à sec;La Belle Robe|Mode et accessoires;Tabac des Arts|Journaux, timbres;Vins du Sud|Caves et dégustation;Hôtel Lafayette|Chambres;Coiffure Élise|Femmes, hommes;Bijouterie Rivoli|Or, argent, montres;Chocolats Dubois|Maison fondée en 1902',
 'newyork': "Tony's Slice|Pizza by the slice;Empire Deli|Bagels, coffee, heroes;Liberty Drugs|Prescriptions, 24 hours;Fifth Street Books|Used and rare;Midtown Electronics|Phones, cameras, repairs;Brooklyn Roast|Coffee;Hudson Hardware|Keys made here;Lucky Nail Bar|Walk in;Steinberg & Sons|Diamonds bought;Union Diner|Breakfast all day;Park Avenue Cleaners|Same day;Big Apple Gifts|Hats, shirts, magnets;Subs & Soda|Eat in or take out;First City Bank|Open Saturdays;Village Vinyl|Records and tapes;Metro Gym|First week free",
 'rio': 'Padaria Ipanema|Pão quente toda hora;Suco da Praia|Açaí e sucos naturais;Farmácia Carioca|Aberto 24 horas;Boteco do Zé|Petiscos e chope;Surfe & Sol|Pranchas e biquínis;Livraria Atlântica|Livros e revistas;Lanches Copa|Pastel, coxinha, café;Sapataria Real|Conserto na hora;Flor do Rio|Buquês e plantas;Banca da Esquina|Jornais e recargas;Hotel Guanabara|Quartos com vista;Mercado Verde|Frutas da estação;Salão Bela Vista|Corte e cor;Moda Tropical|Roupas de verão;Ótica Lagoa|Óculos de sol;Churrasco Gaúcho|Rodízio',
 'sydney': 'Harbour Pies|Baked fresh daily;Bondi Boards|Surf hire and lessons;The Rocks Hotel|Cold beer, counter meals;Flat White Bar|Coffee;Southern Cross Books|New and second hand;Koala Chemist|Open 7 days;Paddo Vintage|Clothes and hats;Circular Cycles|Hire and repairs;Barbie Butchers|Snags, steaks, chops;Reef Dive Shop|Trips every weekend;Opal House|Stones and rings;Golden Wattle Florist|We deliver;Sunny Side Bakery|Lamingtons;Manly Fish Market|Prawns and barra;Outback Outfitters|Boots and swags;Kookaburra Toys|Games and kites',
 'tokyo': 'ラーメン一番|Ramen;本屋さくら|Books;薬局みどり|Pharmacy;寿司 海|Sushi;カラオケ 星|Karaoke, 24 hours;喫茶 月|Coffee;電気の森|Cameras and phones;居酒屋 山ちゃん|Izakaya;花屋ひまわり|Flowers;パン工房|Bakery;時計店 松本|Watches;ゲームセンター|Arcade;うどん 富士|Udon;文房具 青空|Stationery;カレーの家|Curry;美容室 ゆき|Hair',
 'cairo': 'مخبز النيل|Nile Bakery;مقهى القاهرة|Cairo Cafe;صيدلية الشفاء|Pharmacy;عطور الشرق|Perfume and oils;كشري السلطان|Koshary;مكتبة المعرفة|Books;ذهب وفضة|Gold and silver;توابل خان|Spices;فندق الأهرام|Hotel;نحاس وفوانيس|Brass and lanterns;قماش الدلتا|Cotton;عصير قصب|Sugar cane juice;سجاد يدوي|Carpets;موبايل سنتر|Phones;حلويات لؤلؤة|Sweets;سوق الخضار|Vegetables'}
wear = np.asarray(Image.open(f'{out}/noise.png'), float) / 255
for city, s in SIGNS.items():
    o = Image.new('RGB', (2048, 2048))
    for i, e in enumerate(s.split(';')):
        t, u = e.split('|'); bg, fg = B[(i * 5 + len(city)) % 16]; f0 = {'tokyo': 'notosansjp', 'cairo': 'notosansarabic'}.get(city, 'sofia')
        im = Image.new('RGB', (1024, 256), '#' + bg); d = ImageDraw.Draw(im); z = 150
        while d.textlength(t, font(f0, z, 800)) > 900: z -= 4
        x, al = (56, 'l') if i % 3 != 1 and city != 'cairo' else (512, 'm')
        d.text((x, 98), t, fill='#' + fg, font=font(f0, z, 800), anchor=al + 'm'); d.text((x, 208), u, fill='#' + fg, font=font('overpass', 40, 700), anchor=al + 'm')
        if i % 4 == 0: d.rectangle([12, 12, 1011, 243], outline='#' + fg, width=5)
        a = np.asarray(im, float) / 255; q = np.tile(wear, (1, 2, 1))[(i * 60) % 250:(i * 60) % 250 + 256]; a = a * (0.88 + 0.18 * q[..., :1])
        o.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')), (i % 2 * 1024, i // 2 * 256))
    o.resize((1024, 2048), Image.LANCZOS).save(f'{out}/signs_{city}.png')
# upright signs for Tokyo, lit boards for New York
o = Image.new('RGB', (1024, 1024)); d = ImageDraw.Draw(o)
for i, t in enumerate('カラオケ 居酒屋 ラーメン 寿司 薬局 カフェ ホテル 本屋'.split()):
    bg, fg = [('c8102e', 'ffffff'), ('ffffff', 'b3121d'), ('f2c230', '16181b'), ('0b3d91', 'ffffff'), ('0b8f57', 'ffffff'), ('16181b', 'ffcf4a'), ('6a2c91', 'ffffff'), ('ff6b1a', 'ffffff')][i]; x = i % 4 * 256; y = i // 4 * 512
    d.rectangle([x, y, x + 255, y + 511], fill='#' + bg); z = min(190, 470 // len(t))
    for k, ch in enumerate(t): d.text((x + 128, y + 256 + (k - (len(t) - 1) / 2) * z), ch, fill='#' + fg, font=font('notosansjp', int(z * 0.92), 800), anchor='mm')
o.save(f'{out}/upright.png')
o = Image.new('RGB', (1024, 1024)); d = ImageDraw.Draw(o)
for i, (t, u, a, b) in enumerate([('Sky High', 'The musical', 'd81e5b', '5b1a8e'), ('Nova Cola', 'Ice cold', 'e01b22', '8c0a12'), ('Fly tonight', 'New York to Tokyo', '0a6fd6', '0a2f6e'), ('Moon Rock', 'Live on stage', '141414', '3a1f6b'), ('Taxi!', 'Eight shows a week', 'f6c21a', 'e0801a'), ('Lumen', 'The new phone', 'f3f4f6', 'b9c8d8'), ('Run faster', 'Vento shoes', '10b07a', '0a5f6e'), ('News', 'Every hour, on the hour', 'ffffff', 'dfe6ea')]):
    x, y = i % 2 * 512, i // 2 * 256; ca, cb = [np.array([int(h[k:k + 2], 16) for k in (0, 2, 4)]) for h in (a, b)]; g = np.linspace(0, 1, 512)[None, :, None] * 0.7 + np.linspace(0, 1, 256)[:, None, None] * 0.3
    o.paste(Image.fromarray((ca * (1 - g) + cb * g).astype('u1')), (x, y)); fg = '#16181b' if ca.sum() > 560 else 'white'
    d.text((x + 256, y + 105), t, fill=fg, font=font('sofia', 130, 900), anchor='mm'); d.text((x + 256, y + 205), u, fill=fg, font=font('overpass', 34, 700), anchor='mm')
o.save(f'{out}/boards.png')

# the world map
W, H = 2048, 1024; k = 2; im = Image.new('RGB', (W * k, H * k), '#0f2b35'); d = ImageDraw.Draw(im)
rings = [json.loads(r) for r in re.findall(r'"rings"?: (\[\[.*?\]\])', re.sub(r'\brings\b', '"rings"', open(borders).read().split('COUNTRY_SHAPES')[1]))]
P = lambda r: [((r[i] + 180) / 360 * W * k, (90 - r[i + 1]) / 180 * H * k) for i in range(0, len(r), 2)]
for g in rings:
    for r in g: d.polygon(P(r), fill='#2f6b5b')
for g in rings:
    for r in g: d.line(P(r) + P(r)[:1], fill='#0f2b35', width=3)
im.resize((W, H), Image.LANCZOS).save(f'{out}/../ui/world.png'); print('done', len(rings))
