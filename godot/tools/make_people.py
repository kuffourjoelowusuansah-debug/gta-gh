"""Turns the browser game's bodies into Godot people with recorded human movement.

python3 godot/tools/make_people.py <people-hi.bin[,more.bin]> <folder with CMU .bvh files> <out folder> [ids...]

Writes one body per person, and two sets of movements (moves-m.glb, moves-f.glb) that everybody shares.

Bodies: MakeHuman (CC0), written by scripts/build-human-models.mjs.
Movement: CMU Graphics Lab Motion Capture Database (free for any use), mocap.cs.cmu.edu.
"""
import json, struct, sys, os
import numpy as np

SRC, MOC, OUT = sys.argv[1:4]
ONLY = sys.argv[4:]
FPS = 30


# ------------------------------------------------------------------ small maths
def norm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def arc(a, b):
    """Shortest turn taking direction a to b."""
    a, b = norm(np.asarray(a, float)), norm(np.asarray(b, float))
    v, c = np.cross(a, b), float(a @ b)
    if c < -0.9999:
        return about(norm(np.cross(a, [1, 0, 0.1])), np.pi)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)

def about(axis, ang):
    x, y, z = norm(np.asarray(axis, float))
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(ang) * k + (1 - np.cos(ang)) * k @ k

def quat(m):
    """Matrices (n,3,3) to quaternions (n,4) xyzw, without sign flips along time."""
    m = np.asarray(m)
    t = np.stack([1 + m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2], 1 - m[:, 0, 0] + m[:, 1, 1] - m[:, 2, 2],
                  1 - m[:, 0, 0] - m[:, 1, 1] + m[:, 2, 2], 1 + m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2]], 1)
    i = t.argmax(1)
    q = np.zeros((len(m), 4))
    a, b, c = m[:, 2, 1] - m[:, 1, 2], m[:, 0, 2] - m[:, 2, 0], m[:, 1, 0] - m[:, 0, 1]
    xy, xz, yz = m[:, 0, 1] + m[:, 1, 0], m[:, 0, 2] + m[:, 2, 0], m[:, 1, 2] + m[:, 2, 1]
    for k, cols in enumerate([(t[:, 0], xy, xz, a), (xy, t[:, 1], yz, b), (xz, yz, t[:, 2], c), (a, b, c, t[:, 3])]):
        s = i == k
        q[s] = np.stack(cols, 1)[s]
    q = norm(q)
    for k in range(1, len(q)):
        if q[k] @ q[k - 1] < 0:
            q[k] = -q[k]
    return q

def mat(q):
    x, y, z, w = norm(q).T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z),
                     2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)


# ------------------------------------------------------------------ recordings
def read_bvh(path):
    lines = open(path).read().split('\n')
    joints, stack, k = [], [], 0
    while not lines[k].startswith('MOTION'):
        w = lines[k].split()
        if w and w[0] in ('ROOT', 'JOINT'):
            joints.append({'name': w[1], 'parent': stack[-1] if stack else -1, 'ch': []}); cur = len(joints) - 1
        elif w and w[0] == 'End':
            cur = None
        elif w and w[0] == '{':
            stack.append(cur)
        elif w and w[0] == '}':
            stack.pop()
        elif w and w[0] == 'OFFSET' and stack[-1] is not None:
            joints[stack[-1]]['off'] = np.array(list(map(float, w[1:4])))
        elif w and w[0] == 'CHANNELS':
            joints[stack[-1]]['ch'] = w[2:]
        k += 1
    dt = float(lines[k + 2].split()[-1])
    data = np.array([list(map(float, l.split())) for l in lines[k + 3:] if l.strip()])
    rot, pos, at = {}, {}, 0
    for j in joints:
        n = len(data)
        r, p = np.repeat(np.eye(3)[None], n, 0), np.repeat(j['off'][None], n, 0)
        for c in j['ch']:
            v = data[:, at]; at += 1
            a = 'XYZ'.index(c[0])
            if c.endswith('position'):
                p = p.copy(); p[:, a] = v
            else:
                t = np.radians(v); m = np.repeat(np.eye(3)[None], n, 0); b, d = (a + 1) % 3, (a + 2) % 3
                m[:, b, b] = m[:, d, d] = np.cos(t); m[:, b, d] = -np.sin(t); m[:, d, b] = np.sin(t)
                r = r @ m
        if j['parent'] >= 0:
            q = joints[j['parent']]['name']
            pos[j['name']] = pos[q] + np.einsum('nij,nj->ni', rot[q], p)
            rot[j['name']] = rot[q] @ r
        else:
            pos[j['name']], rot[j['name']] = p, r
    return pos, rot, dt

SRC_JOINTS = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LowerBack', 'Spine', 'Spine1', 'Neck', 'Head',
              'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']

class Clip:
    """One looping movement: how far each joint has turned from the T-pose, in the world."""
    def __init__(self, path, lo, hi, period=None, moving=True, mirror=False):
        pos, rot, dt = read_bvh(path)
        self.t = {j: rot[j][0] for j in SRC_JOINTS}                      # frame 0 is the T-pose
        self.dir = {a: norm(pos[b][0] - pos[a][0]) for a, b in [('LeftUpLeg', 'LeftLeg'), ('LeftLeg', 'LeftFoot'), ('RightUpLeg', 'RightLeg'), ('RightLeg', 'RightFoot'),
                    ('LeftArm', 'LeftForeArm'), ('LeftForeArm', 'LeftHand'), ('RightArm', 'RightForeArm'), ('RightForeArm', 'RightHand')]}
        self.leg = np.linalg.norm(pos['LeftUpLeg'][0] - pos['LeftLeg'][0]) + np.linalg.norm(pos['LeftLeg'][0] - pos['LeftFoot'][0])
        turn = {j: quat(rot[j] @ self.t[j].T) for j in SRC_JOINTS}
        hips = pos['Hips']
        n = len(hips); lo, hi = max(2, int(lo / dt)), min(n - 1, int(hi / dt))
        feat = np.concatenate([(pos[j] - hips) for j in SRC_JOINTS], 1)
        feat = np.concatenate([feat, np.gradient(feat, axis=0) * 8], 1)
        best = None
        pmin, pmax = [int(p / dt) for p in period]
        for a in range(lo, hi - pmin, 3):
            for b in range(a + pmin, min(a + pmax, hi), 2):
                e = np.linalg.norm(feat[a] - feat[b])
                if not moving:
                    e += np.linalg.norm(hips[a] - hips[b]) * 4 - (b - a) * 0.004
                if best is None or e < best[0]:
                    best = (e, a, b)
        self.err, a, b = best
        self.secs = (b - a) * dt
        go = hips[b] - hips[a]; go[1] = 0
        self.dist = float(np.linalg.norm(go)) if moving else 0
        m = max(2, round(self.secs * FPS)); self.n = m + 1
        at = a + (b - a) * np.arange(m + 1) / m
        fade = min(a, int((b - a) * 0.3)) if moving else min(a - 1, int(0.7 / dt))
        yaw = about([0, 1, 0], -np.arctan2(go[0], go[2])) if moving else about([0, 1, 0], -np.arctan2(*(rot['Hips'][a] @ self.t['Hips'].T @ [0, 0, 1.0])[[0, 2]]))
        def sample(x, s):
            i = np.clip(np.floor(s).astype(int), 0, len(x) - 2); f = (s - i)[:, None]
            return x[i] * (1 - f) + x[i + 1] * f
        w = np.clip((at - (b - fade)) / max(fade, 1), 0, 1)[:, None]; w = w * w * (3 - 2 * w)   # the end melts into the beginning
        self.turn = {j: yaw @ mat(sample(q, at) * (1 - w) + np.where((sample(q, at) * sample(q, at - (b - a))).sum(1, keepdims=True) < 0, -1, 1) * sample(q, np.maximum(at - (b - a), 0)) * w) for j, q in turn.items()}
        line = hips[a] + go * ((at - a) / (b - a))[:, None]
        early = hips[a] + go * ((at - (b - a) - a) / (b - a))[:, None]
        h = (sample(hips, at) - line) * (1 - w) + (sample(hips, np.maximum(at - (b - a), 0)) - early) * w
        h[:, 1] += hips[a][1]
        self.hips = h @ yaw.T
        if moving:
            self.hips[:, [0, 2]] -= self.hips[:, [0, 2]].mean(0)
        else:
            self.hips[:, [0, 2]] -= self.hips[0, [0, 2]]

class Shot:
    """A movement that plays once, on the spot."""
    def __init__(self, path, lo, hi, lying=False):
        pos, rot, dt = read_bvh(path)
        self.t = {j: rot[j][0] for j in SRC_JOINTS}
        pairs = [('LeftUpLeg', 'LeftLeg'), ('LeftLeg', 'LeftFoot'), ('RightUpLeg', 'RightLeg'), ('RightLeg', 'RightFoot'), ('LeftArm', 'LeftForeArm'), ('LeftForeArm', 'LeftHand'), ('RightArm', 'RightForeArm'), ('RightForeArm', 'RightHand')]
        self.dir = {a: norm(pos[b][0] - pos[a][0]) for a, b in pairs}
        self.leg = np.linalg.norm(pos['LeftUpLeg'][0] - pos['LeftLeg'][0]) + np.linalg.norm(pos['LeftLeg'][0] - pos['LeftFoot'][0])
        a, b = int(lo / dt), min(int(hi / dt), len(pos['Hips']) - 1); self.secs = (b - a) * dt; self.dist = 0; self.err = 0; self.lying = lying
        m = max(2, round(self.secs * FPS)); at = a + (b - a) * np.arange(m + 1) / m
        i = np.clip(np.floor(at).astype(int), 0, len(pos['Hips']) - 2); f = (at - i)[:, None]
        k = b if lying else a                                       # face the way they stand in the end
        go = (rot['Hips'][k] @ self.t['Hips'].T @ [0, 0, 1.0]); yaw = about([0, 1, 0], -np.arctan2(go[0], go[2]))
        self.turn = {}
        for j in SRC_JOINTS:
            q = quat(rot[j] @ self.t[j].T); self.turn[j] = yaw @ mat(q[i] * (1 - f) + q[i + 1] * f)
        h = pos['Hips'][i] * (1 - f) + pos['Hips'][i + 1] * f; t = np.linspace(0, 1, m + 1)[:, None]
        line = h[0] * (1 - t) + h[-1] * t; line[:, 1] = 0; self.hips = (h - line) @ yaw.T

M2 = MOC + '/more'
CLIPS = {
    'walk': Clip(f'{MOC}/07_01.bvh', 0.3, 2.6, (0.85, 1.35)),
    'jog': Clip(f'{MOC}/35_17.bvh', 0.05, 1.4, (0.6, 0.95)),
    'run': Clip(f'{MOC}/09_01.bvh', 0.05, 1.2, (0.55, 0.9)),
    'idle': Clip(f'{M2}/79_73.bvh', 5.95, 7.35, (0.9, 1.35), moving=False),
    'aim': Clip(f'{M2}/80_03.bvh', 2.35, 3.3, (0.6, 0.85), moving=False),
    'stretch': Clip(f'{MOC}/40_10.bvh', 0.12, 7.2, (5, 7), moving=False),
    'guard': Clip(f'{M2}/13_17.bvh', 6.3, 8.4, (0.7, 1.3), moving=False),
    'cower': Clip(f'{M2}/79_73.bvh', 2.6, 5.2, (1.2, 2.4), moving=False),
    'phone': Clip(f'{M2}/79_36.bvh', 1.95, 2.98, (0.7, 1.0), moving=False),
    'talk': Clip(f'{M2}/18_08.bvh', 5.0, 13.5, (4.0, 7.0), moving=False),
    'jab': Shot(f'{M2}/14_01.bvh', 4.82, 5.32),
    'cross': Shot(f'{M2}/14_01.bvh', 5.18, 5.72),
    'hook': Shot(f'{M2}/13_17.bvh', 4.95, 5.55),
    'kick': Shot(f'{M2}/74_05.bvh', 1.0, 2.0),
    'jump': Shot(f'{M2}/02_04.bvh', 0.55, 2.0),
    'getup': Shot(f'{M2}/77_18.bvh', 0.9, 5.0, lying=True),
    'getup_front': Shot(f'{M2}/77_17.bvh', 0.6, 5.4, lying=True),
}
LOOPS = ('aim', 'stretch', 'walk', 'jog', 'run', 'idle', 'guard', 'cower', 'phone', 'talk', 'drive', 'sit', 'okada', 'superbike')
for k, c in CLIPS.items():
    print(k, 'loop', round(c.secs, 2), 's, mismatch', round(c.err, 2), 'cadence', round(120 / c.secs))


# ------------------------------------------------------------------ one person
FOLLOW = {  # our bone -> (recorded joint, share)
    'root': 'Hips', 'spine05': 'LowerBack', 'spine03': 'Spine', 'spine01': 'Spine1', 'neck01': 'Neck', 'head': 'Head',
}
LIMBS = {
    'upperleg01': ('UpLeg', 'lowerleg01'), 'lowerleg01': ('Leg', 'foot'), 'upperarm01': ('Arm', 'lowerarm01'), 'lowerarm01': ('ForeArm', 'wrist'),
}

def person(H, buf, moves=False):
    hd = {b['name']: np.array(b['head']) for b in H['bones']}
    names = [b['name'] for b in H['bones']]; par = [b['parent'] for b in H['bones']]
    f = lambda k, t, w: np.frombuffer(buf, t, H[k]['length'], H[k]['offset']).reshape(-1, w)
    P = f('position', '<i2', 3) / 10000.0; J = f('joints', 'u1', 4); W = f('weights', 'u1', 4).astype(np.uint8); C = f('color', 'u1', 3)
    idx, cls = [], np.zeros(len(P), np.uint8)
    for lod in H['lods'].values():
        for c, e in enumerate(lod):
            cls[np.frombuffer(buf, '<u2', e['length'], e['offset'])] = c
    idx = np.concatenate([np.frombuffer(buf, '<u2', e['length'], e['offset']) for e in H['lods']['hi']]).astype(np.uint32)
    used = np.unique(idx); back = np.zeros(len(P), np.uint32); back[used] = np.arange(len(used)); idx = back[idx]
    P, J, W, C, cls = P[used], J[used], W[used], C[used], cls[used]
    T = P[idx.reshape(-1, 3)]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, idx.reshape(-1, 3)[:, k], fn)
    N = norm(N)

    def hand(s):
        w = hd[f'wrist.{s}']; fd = norm(hd[f'finger3-1.{s}'] - w); ac = norm(hd[f'finger5-1.{s}'] - hd[f'finger2-1.{s}'])
        p = norm(np.cross(fd, ac)); return fd, (p if (hd[f'finger1-2.{s}'] - w) @ p > 0 else -p)
    def fingers(s, amount):
        fd, palm = hand(s); ax = norm(np.cross(fd, palm)); out = {}
        for i in range(2, 6):
            for j, a in enumerate(amount):
                out[f'finger{i}-{j + 1}.{s}'] = about(ax, a)
        out[f'finger1-2.{s}'] = about(ax, amount[0] * 0.5); out[f'finger1-3.{s}'] = about(ax, amount[2] * 0.6)
        return out
    def twist_to(base, s, limb, want):
        """Turn the forearm about itself so that the palm looks towards `want`."""
        p = base @ hand(s)[1]; pr = lambda v: norm(v - limb * (v @ limb)); a, b = pr(p), pr(np.asarray(want, float))
        return about(limb, np.arctan2(np.cross(a, b) @ limb, a @ b)) @ base

    def local(world):
        """World turns (missing bones follow their parent) to turns inside the parent."""
        n = len(next(iter(world.values()))); W_ = []; out = []
        for i, nm in enumerate(names):
            p = W_[par[i]] if par[i] >= 0 else np.repeat(np.eye(3)[None], n, 0)
            if isinstance(world.get(nm), tuple):
                w = p @ world[nm][0]
            else:
                w = world.get(nm, p)
            W_.append(w); out.append(np.swapaxes(p, 1, 2) @ w)
        return W_, out
    def place(world, root):
        pos = []
        for i, nm in enumerate(names):
            pos.append(root if par[i] < 0 else pos[par[i]] + np.einsum('nij,j->ni', world[par[i]], hd[nm] - hd[names[par[i]]]))
        return pos
    shoe = np.where(cls == 4)[0]
    body = np.arange(0, len(P), 9)
    def soles(world, pos, shoe=shoe):
        low = np.full(len(pos[0]), 9.0)
        Hd = np.array([hd[n] for n in names]); w = W[shoe] / 255.0
        for t in range(len(low)):
            R = np.array([x[t] for x in world]); O = np.array([x[t] for x in pos])
            v = sum(w[:, [k]] * (np.einsum('vij,vj->vi', R[J[shoe, k]], P[shoe] - Hd[J[shoe, k]]) + O[J[shoe, k]]) for k in range(4))
            low[t] = v[:, 1].min()
        return low

    leg = np.linalg.norm(hd['upperleg01.L'] - hd['lowerleg01.L']) + np.linalg.norm(hd['lowerleg01.L'] - hd['foot.L'])
    clips = {}
    speeds = {}
    for name, c in (CLIPS.items() if moves else ()):
        k = leg / c.leg; S = c.turn; world = {b: S[j] for b, j in FOLLOW.items()}
        for s, side in (('L', 'Left'), ('R', 'Right')):
            world[f'clavicle.{s}'] = S[f'{side}Shoulder']
            for b, (j, nxt) in LIMBS.items():
                A = arc(hd[f'{nxt}.{s}'] - hd[f'{b}.{s}'], c.dir[side + j])
                if b == 'lowerarm01':
                    A = twist_to(A, s, c.dir[side + j], [0, -1, 0])
                    world[f'wrist.{s}'] = S[f'{side}Hand'] @ A
                world[f'{b}.{s}'] = S[side + j] @ A
            world[f'foot.{s}'] = S[f'{side}Foot']
            for b, r in fingers(s, {'guard': (1.35, 1.5, 0.9), 'jab': (1.4, 1.55, 0.9), 'cross': (1.4, 1.55, 0.9), 'hook': (1.4, 1.55, 0.9), 'kick': (1.2, 1.4, 0.8), 'jog': (0.8, 0.95, 0.6), 'run': (0.8, 0.95, 0.6), 'phone': (0.9, 1.1, 0.6), 'cower': (0.5, 0.6, 0.4)}.get(name, (0.3, 0.45, 0.35))).items():
                world[b] = (r,)
        root = c.hips * k; w, loc = local(world); pos = place(w, root)
        if getattr(c, 'lying', False):                 # the lowest part of the body rests on the ground
            low = soles(w, pos, body); low = np.convolve(np.pad(low, 4, 'edge'), np.ones(9) / 9, 'valid'); root = root - np.stack([low * 0, low, low * 0], 1)
        elif name == 'jump':
            low = soles(w, pos); root = root - [0, low[0], 0]
        else:
            low = soles(w, pos); root = root - [0, np.percentile(low, 25 if name in ('idle', 'walk') else 12), 0]
        clips[name] = (loc, root, c.secs); speeds[name] = round(c.dist * k / c.secs, 3)

    # sitting at the wheel: hips on the seat, hands at quarter to three
    one = lambda m: m[None]
    lean = about([1, 0, 0], -0.30); world = {'root': one(lean), 'neck01': one(about([1, 0, 0], -0.12)), 'head': one(about([1, 0, 0], 0.02))}
    hip = np.array([0, 0.0, 0.0])
    def seat(world, reach):
        for s, x in (('L', 1), ('R', -1)):
            for b, nxt, d in (('upperleg01', 'lowerleg01', [x * 0.12, 0.26, 1]), ('lowerleg01', 'foot', [x * 0.02, -0.62, 0.78])):
                world[f'{b}.{s}'] = one(arc(hd[f'{nxt}.{s}'] - hd[f'{b}.{s}'], d))
            world[f'foot.{s}'] = one(about([1, 0, 0], -0.55))
            sh = lean @ (hd[f'upperarm01.{s}'] - hd['root']) ; goal = np.array(reach) * [x, 1, 1]
            up = np.linalg.norm(hd[f'lowerarm01.{s}'] - hd[f'upperarm01.{s}']); fo = np.linalg.norm(hd[f'wrist.{s}'] - hd[f'lowerarm01.{s}'])
            d = goal - sh; L = min(np.linalg.norm(d), (up + fo) * 0.985); u = norm(d); a = (up * up - fo * fo + L * L) / (2 * L)
            pole = norm(np.array([x * 0.75, -1, -0.1]) - u * (np.array([x * 0.75, -1, -0.1]) @ u)); el = sh + u * a + pole * np.sqrt(max(0, up * up - a * a))
            world[f'upperarm01.{s}'] = one(arc(hd[f'lowerarm01.{s}'] - hd[f'upperarm01.{s}'], el - sh)); fdir = norm(sh + u * L - el)
            A = twist_to(arc(hd[f'wrist.{s}'] - hd[f'lowerarm01.{s}'], fdir), s, fdir, [-x, -0.25, 0.1]); world[f'lowerarm01.{s}'] = one(A)
            for b, r in fingers(s, (1.0, 1.25, 0.8) if reach[2] > 0.3 else (0.3, 0.4, 0.3)).items():
                world[b] = (r,)
        return world
    for nm, reach in (('drive', [0.175, 0.36, 0.50]), ('sit', [0.10, 0.10, 0.27])):
        w, loc = local(seat(dict(world), reach)); clips[nm] = ([np.repeat(m, 2, 0) for m in loc], np.zeros((2, 3)), 1.0)
    for nm, tilt, grip, foot in (('okada', 0.10, [0.35, 0.0, 0.689], [0.21, -0.63, 0.36]), ('superbike', 0.62, [0.32, -0.189, 0.803], [0.20, -0.49, 0.10])):
        R = about([1, 0, 0], tilt); wd = {'root': one(R), 'neck01': one(about([1, 0, 0], tilt * 0.4)), 'head': one(about([1, 0, 0], tilt * 0.1))}
        for s, x in (('L', 1), ('R', -1)):
            def bend(a, b, c, goal, pole):
                p0 = R @ (hd[f'{a}.{s}'] - hd['root']); u1 = np.linalg.norm(hd[f'{b}.{s}'] - hd[f'{a}.{s}']); u2 = np.linalg.norm(hd[f'{c}.{s}'] - hd[f'{b}.{s}'])
                d = np.array(goal) * [x, 1, 1] - p0; L = min(np.linalg.norm(d), (u1 + u2) * 0.985); u = norm(d); k1 = (u1 * u1 - u2 * u2 + L * L) / (2 * L)
                pl = np.array(pole) * [x, 1, 1]; pl = norm(pl - u * (pl @ u)); return p0, p0 + u * k1 + pl * np.sqrt(max(0, u1 * u1 - k1 * k1)), p0 + u * L
            for a, b, c, goal, pole in (('upperleg01', 'lowerleg01', 'foot', foot, [0.35, 0.3, 1]), ('upperarm01', 'lowerarm01', 'wrist', [grip[0], grip[1] + 0.03, grip[2] - 0.07], [0.8, -0.6, -0.2])):
                p0, p1, p2 = bend(a, b, c, goal, pole)
                wd[f'{a}.{s}'] = one(arc(hd[f'{b}.{s}'] - hd[f'{a}.{s}'], p1 - p0)); A = arc(hd[f'{c}.{s}'] - hd[f'{b}.{s}'], p2 - p1)
                if c == 'wrist':
                    A = twist_to(A, s, norm(p2 - p1), [0, -1, 0.2])
                wd[f'{b}.{s}'] = one(A)
            wd[f'foot.{s}'] = one(about([1, 0, 0], 0.15))
            for b, r in fingers(s, (1.0, 1.25, 0.8)).items(): wd[b] = (r,)
        w, loc = local(wd); clips[nm] = ([np.repeat(m, 2, 0) for m in loc], np.zeros((2, 3)), 1.0)
    return dict(P=P, N=N, C=C, J=J, W=W, cls=cls, idx=idx, hd=hd, names=names, par=par, clips=clips, speeds=speeds)


def write_glb(path, H, d, moves=False):
    blob, views, acc = bytearray(), [], []
    def add(a, typ, target=None, norm_=False, mm=False):
        a = np.ascontiguousarray(a); comp = {'f4': 5126, 'u1': 5121, 'u4': 5125, 'u2': 5123}[a.dtype.str[1:]]
        while len(blob) % 4: blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes}
        if target: v['target'] = target
        views.append(v); blob.extend(a.tobytes()); e = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if norm_: e['normalized'] = True
        if mm: e['min'], e['max'] = np.atleast_1d(a.min(0)).tolist(), np.atleast_1d(a.max(0)).tolist()
        acc.append(e); return len(acc) - 1
    P, N, cls = d['P'].astype('<f4'), d['N'].astype('<f4'), d['cls'].astype('<f4')
    rgba = np.concatenate([d['C'], np.full((len(P), 1), 255, np.uint8)], 1)
    at = {'POSITION': add(P, 'VEC3', 34962, mm=True), 'NORMAL': add(N, 'VEC3', 34962), 'COLOR_0': add(rgba, 'VEC4', 34962, True),
          'JOINTS_0': add(d['J'], 'VEC4', 34962), 'WEIGHTS_0': add(d['W'], 'VEC4', 34962, True),
          # the resting body, so that the shader's skin and cloth stay glued on while it moves
          'TEXCOORD_0': add(np.stack([cls, cls], 1), 'VEC2', 34962), 'TEXCOORD_1': add(np.zeros((len(P), 2), '<f4'), 'VEC2', 34962),
          'TEXCOORD_2': add(P[:, :2], 'VEC2', 34962), 'TEXCOORD_3': add(np.stack([P[:, 2], cls], 1), 'VEC2', 34962),
          'TEXCOORD_4': add(N[:, :2], 'VEC2', 34962), 'TEXCOORD_5': add(np.stack([N[:, 2], cls], 1), 'VEC2', 34962)}
    ind = add(d['idx'].astype('<u4'), 'SCALAR', 34963)
    nodes = []
    for i, nm in enumerate(d['names']):
        p = d['par'][i]; nodes.append({'name': nm.replace('.', '_'), 'translation': (d['hd'][nm] - (d['hd'][d['names'][p]] if p >= 0 else 0)).tolist()})
        if p >= 0: nodes[p].setdefault('children', []).append(i)
    inv = np.repeat(np.eye(4, dtype='<f4')[None], len(nodes), 0); inv[:, 3, :3] = -np.array([d['hd'][n] for n in d['names']])
    ib = add(inv.reshape(-1, 16), 'MAT4'); nb = len(nodes)
    nodes += [{'name': 'Body', 'mesh': 0, 'skin': 0}, {'name': H['id'], 'children': [0, nb]}]
    anims = []
    for nm, (loc, root, secs) in (d['clips'].items() if moves else ()):
        n = len(root); ti = add(np.linspace(0, secs, n).astype('<f4'), 'SCALAR', mm=True); sm, ch = [], []
        for i, m in enumerate(loc):
            q = quat(m).astype('<f4')
            if np.abs(q - [0, 0, 0, 1]).max() < 1e-4 and nm != 'idle': pass
            if np.abs(q - q[0]).max() < 1e-4:
                k = add(np.array([0, secs], '<f4'), 'SCALAR', mm=True); q = q[[0, -1]]
            else: k = ti
            sm.append({'input': k, 'output': add(q, 'VEC4'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': i, 'path': 'rotation'}})
        sm.append({'input': ti, 'output': add(root.astype('<f4'), 'VEC3'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': 0, 'path': 'translation'}})
        anims.append({'name': nm + ('-loop' if nm in LOOPS else ''), 'samplers': sm, 'channels': ch})
    g = {'asset': {'version': '2.0', 'generator': 'make_people.py'}, 'scene': 0, 'scenes': [{'nodes': [nb + 1]}], 'nodes': nodes, 'meshes': [{'name': 'Body', 'primitives': [{'attributes': at, 'indices': ind, 'material': 0}]}],
         'materials': [{'name': 'body', 'doubleSided': True}], 'skins': [{'joints': list(range(nb)), 'skeleton': 0, 'inverseBindMatrices': ib}], 'animations': anims, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))


info = {}
os.makedirs(OUT, exist_ok=True)
for src in SRC.split(','):
    raw = open(src, 'rb').read(); count = struct.unpack('<I', raw[:4])[0]; at = 4 + 4 * count
    for i in range(count):
        hl = struct.unpack('<I', raw[at:at + 4])[0]; H = json.loads(raw[at + 4:at + 4 + hl]); body = raw[at + 4 + hl:]
        at += struct.unpack('<I', raw[4 + 4 * i:8 + 4 * i])[0]
        if ONLY and H['id'] not in ONLY: continue
        lead = {'kwame': 'moves-m', 'abena': 'moves-f'}.get(H['id'])
        d = person(H, body, bool(lead)); write_glb(f"{OUT}/{H['id']}.glb", H, d)
        if lead:
            tiny = dict(d); keep = d['idx'][:3]; tiny.update({k: d[k][keep] for k in 'PNCJW'}, cls=d['cls'][keep], idx=np.arange(3, dtype=np.uint32))
            write_glb(f'{OUT}/{lead}.glb', H, tiny, True); info[lead] = {'speeds': d['speeds'], 'hip': float(d['hd']['root'][1]), 'secs': {k: round(v[2], 3) for k, v in d['clips'].items()}}
        eye = d['P'][d['cls'] == 6]; L, R = eye[eye[:, 0] > 0].mean(0), eye[eye[:, 0] <= 0].mean(0)
        f = d['P'][(d['cls'] == 0) & (abs(d['P'][:, 0]) < 0.015) & (d['P'][:, 1] < L[1] - 0.01) & (d['P'][:, 1] > L[1] - 0.07)]
        info[H['id']] = {'height': H['height'], 'female': H['gender'] == 'female', 'straight': bool(H['straight']), 'gear': H['gear'], 'grey': bool(H['grey']), 'beard': H['beard'], 'hip': float(d['hd']['root'][1]),
                         'eye_l': L.round(4).tolist(), 'eye_r': R.round(4).tolist(), 'nose': f[f[:, 2].argmax()].round(4).tolist(), 'levels': [d['hd']['neck01'][1], d['hd']['root'][1], d['hd']['lowerleg01.L'][1]]}
        print(H['id'], len(d['idx']) // 3, 'triangles', os.path.getsize(f"{OUT}/{H['id']}.glb") // 1024, 'KB')
json.dump(info, open(f'{OUT}/people.json', 'w'), indent=1)
