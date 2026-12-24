# Builds src/game/countryBorders.ts from Natural Earth 1:110m admin-0 countries (public domain).
# usage: python3 scripts/build-country-borders.py ne_110m_admin_0_countries.geojson src/game/countryBorders.ts
import json, sys
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
RENAME = {'United States of America': 'United States', 'Dem. Rep. Congo': 'DR Congo', "Côte d'Ivoire": 'Ivory Coast',
          'United Arab Emirates': 'UAE', 'Czech Rep.': 'Czechia', 'Dominican Rep.': 'Dominican Republic',
          'Central African Rep.': 'Central African Republic', 'S. Sudan': 'South Sudan', 'Bosnia and Herz.': 'Bosnia and Herzegovina',
          'Eq. Guinea': 'Equatorial Guinea', 'W. Sahara': 'Western Sahara', 'eSwatini': 'Eswatini', 'Solomon Is.': 'Solomon Islands',
          'Falkland Is.': 'Falkland Islands', 'Fr. S. Antarctic Lands': 'French Southern Lands', 'N. Cyprus': 'Northern Cyprus',
          'Macedonia': 'North Macedonia', 'Timor-Leste': 'East Timor'}
def simplify(pts, tol):
    # Douglas-Peucker on lon/lat
    if len(pts) < 4: return pts
    import math
    keep = [False]*len(pts); keep[0]=keep[-1]=True
    stack=[(0,len(pts)-1)]
    while stack:
        a,b=stack.pop()
        ax,ay=pts[a]; bx,by=pts[b]; dx,dy=bx-ax,by-ay; L=math.hypot(dx,dy) or 1e-9
        best=-1; bi=-1
        for i in range(a+1,b):
            px,py=pts[i]
            dd=abs(dy*px-dx*py+bx*ay-by*ax)/L if L>1e-9 else math.hypot(px-ax,py-ay)
            if dd>best: best=dd; bi=i
        if best>tol: keep[bi]=True; stack.append((a,bi)); stack.append((bi,b))
    return [p for p,k in zip(pts,keep) if k]
lines=['/* Country outlines (lon/lat, simplified) from Natural Earth 1:110m admin-0 countries, public domain. Generated; do not edit. */',
       'export const COUNTRY_SHAPES: Array<{ name: string; rings: number[][] }> = [']
n=0
for f in d['features']:
    name=f['properties']['NAME']; name=RENAME.get(name,name)
    if name=='Antarctica': continue
    g=f['geometry']; polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    rings=[]
    for p in polys:
        r=simplify(p[0],0.04)
        if len(r)<4: continue
        flat=[]
        for x,y in r: flat += [round(x,2), round(y,2)]
        rings.append('['+','.join(('%g'%v) for v in flat)+']')
        n+=len(r)
    if rings: lines.append('  { name: %s, rings: [%s] },' % (json.dumps(name), ','.join(rings)))
lines.append('];')
open(out,'w').write('\n'.join(lines)+'\n')
print('points',n)
