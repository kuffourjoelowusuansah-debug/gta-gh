"""Borders, coasts and the names of countries for the map. usage: borders.py <ne50.geojson> <godot dir>"""
import json, struct, sys, collections
d = json.load(open(sys.argv[1])); out = sys.argv[2]
seen = collections.Counter(); rings = []
key = lambda p: (round(p[0], 4), round(p[1], 4))
for f in d['features']:
    g = f['geometry']
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        for r in poly:
            r = [key(p) for p in r]; rings.append(r)
            for a, b in zip(r, r[1:]):
                if a != b: seen[(min(a, b), max(a, b))] += 1
done = set(); lines = []
for r in rings:
    cur = []; kind = None
    for a, b in zip(r, r[1:]):
        e = (min(a, b), max(a, b))
        if a == b: continue
        k = 1 if seen[e] > 1 else 0
        cut = abs(a[0]) > 179.99 and abs(b[0]) > 179.99 or a[1] < -84.9 and b[1] < -84.9
        if e in done or cut:
            if len(cur) > 1: lines.append((kind, cur))
            cur = []; continue
        done.add(e)
        if cur and k == kind: cur.append(b)
        else:
            if len(cur) > 1: lines.append((kind, cur))
            cur = [a, b]; kind = k
    if len(cur) > 1: lines.append((kind, cur))
with open(out + '/earth/borders.dat', 'wb') as f:
    n = 0
    for k, l in lines:
        for i in range(0, len(l) - 1, 120):          # short pieces, so that only those in sight are drawn
            q = l[i:i + 121]; n += 1
            f.write(struct.pack('<BH', k, len(q)))
            for x, y in q: f.write(struct.pack('<hh', round(x * 180), round(-y * 180)))
names = []
for f in d['features']:
    p = f['properties']
    names.append([p['NAME_LONG'] if len(p['NAME_LONG']) < 26 else p['NAME'], round(p['LABEL_X'], 2), round(p['LABEL_Y'], 2), int(p['LABELRANK'])])
json.dump(names, open(out + '/earth/names.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'lines', len(names), 'names')
