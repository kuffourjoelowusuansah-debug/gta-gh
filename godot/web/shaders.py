#!/usr/bin/env python3
"""Packs the graphics programs that shaders.cjs wrote down into web/shaders.gz, which the page prepares before the game starts.

  python3 godot/web/shaders.py computer.json phone.json

To be made anew when materials, shaders or the engine change. An old list does no harm: what is missing is made during the game."""
import gzip, json, os, sys

pieces, at, progs = [], {}, []
def cut(s):
    out = []
    for p in s.split('\n\n'):
        if p not in at: at[p] = len(pieces); pieces.append(p)
        out.append(at[p])
    return out
kinds = []
for f in sys.argv[1:3]:
    kinds.append([[*(cut(s) for s in x['s']), x.get('tf')] for x in json.load(open(f))])
texts, no = [], {}
def text(c):
    k = tuple(c)
    if k not in no: no[k] = len(texts); texts.append(c)
    return no[k]
kinds = [[[text(f), text(v), *([tf] if tf else [])] for f, v, tf in k] for k in kinds]      # the engine attaches the fragment shader first
b = gzip.compress(json.dumps({'pieces': pieces, 'texts': texts, 'computer': kinds[0], 'phone': kinds[1]}, separators=(',', ':')).encode(), 9, mtime=0)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shaders.gz'), 'wb').write(b)
print(len(pieces), 'pieces', len(texts), 'texts', [len(k) for k in kinds], 'programs', len(b), 'bytes')
