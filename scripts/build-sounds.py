#!/usr/bin/env python3
"""Builds public/sounds and src/game/soundManifest.ts.

  python3 scripts/build-sounds.py <FreeFirearmsSFXLibrary checkout> <game-sound-effects package> <folder with the car pack> <folder with the places and animals> <unzipped australwaves pack> <folder with the wounds>
  python3 scripts/build-sounds.py --wounds <game-sound-effects package> <folder with the wounds>   (only those)

Guns, footsteps, skids, crashes, planes and explosions are cut from public-domain (CC0) recordings, listed
in public/sounds/CREDITS.md. Car, bike and boat engines are worked out here from the engine itself: when
each cylinder fires, how the exhaust pipe rings, what the muffler takes away. Cars also carry a real one,
recorded running, underneath. Needs numpy and ffmpeg.
"""
import json, os, subprocess, sys, tempfile
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'sounds')
PAD = 0.15  # loops carry a bit of themselves at both ends, so the seam never lands on an mp3 gap
manifest = {}


def read(path, channels=1, rate=1.0):
    """Decode to float; rate below 1 plays it slower and deeper."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(int(SR / rate)), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels).astype(np.float64)


def spectrum(x, curve):
    """Filter with a gain curve over frequency."""
    n = len(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * curve(f).reshape((-1,) + (1,) * (x.ndim - 1)), n, axis=0)


def low(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order))


def high(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * order))


def onset(x, level=0.12):
    a = np.abs(x).max(axis=1)
    return int(np.argmax(a > a.max() * level))


def cut(x, length, lead=0.002, fade=0.35):
    """From just before the first bang, stopping before a second one, with a faded tail."""
    s = max(0, onset(x) - int(lead * SR))
    x = x[s:s + int(length * SR)].copy()
    env = np.abs(x).max(axis=1)
    late = np.nonzero(env[int(0.35 * SR):] > env.max() * 0.5)[0]
    if len(late):
        x = x[:int(0.35 * SR) + late[0] - int(0.01 * SR)]
    n = min(len(x), int(fade * len(x)))
    x[-n:] *= (np.linspace(1, 0, n) ** 1.6)[:, None]
    return x


def punch(x, drive):
    """Bring the tail up and round the very top off, as film sound does with raw shots."""
    x = x / np.abs(x).max()
    x = np.tanh(x * drive) / np.tanh(drive)
    return x * 0.92 / np.abs(x).max()


def level_out(x, amount):
    """A compressor: brings the echo after a shot up to where an ear on the street would put it."""
    env = np.abs(x).max(axis=1)
    k = int(0.02 * SR)
    env = np.sqrt(np.convolve(env ** 2, np.ones(k) / k, 'same')) + 1e-9
    env /= env.max()
    return x * (np.maximum(env, 0.003) ** -amount)[:, None]


def save(name, x, kbps=96, loop=None):
    x = np.atleast_2d(x.T).T
    with tempfile.NamedTemporaryFile(suffix='.f32') as t:
        x.astype(np.float32).tofile(t.name)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(x.shape[1]), '-ar', str(SR), '-i', t.name, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3')], check=True)
    manifest[name] = round(loop, 6) if loop else 0


def save_loop(name, x, kbps=80):
    p = int(PAD * SR)
    save(name, np.concatenate([x[-p:], x, x[:p]]), kbps, len(x) / SR)


def seamless(x, overlap=0.5):
    """Fold the end of a steady recording back into its start."""
    n = int(overlap * SR)
    k = np.linspace(0, np.pi / 2, n)[:, None]
    head = x[:n] * np.sin(k) + x[-n:] * np.cos(k)
    return np.concatenate([head, x[n:-n]])


# ------------------------------------------------------------------ engines
rng = np.random.default_rng(11)


def pipe(length, reflect, damp):
    """An exhaust pipe: every pulse comes back upside down from the open end, duller each time."""
    d = 2 * length / 480  # hot gas carries sound faster
    return lambda f: 1 / (1 + reflect * low(damp, 1)(f) * np.exp(-2j * np.pi * f * d))


def engine(rpm, banks, *, muffler, order=1, bite=2.4, rough=0.08, hiss=0.25, ticks=0.05, knock=0.0, seconds=1.8, extra=None):
    cycle = 120 / rpm
    count = max(4, round(seconds / cycle))
    n = round(count * cycle * SR)
    f = np.fft.rfftfreq(n, 1 / SR)
    total = np.zeros(n)
    clatter = np.zeros(n)
    fires = sum(len(b[0]) for b in banks)
    for degrees, length, level in banks:
        train = np.zeros(n)
        for d in degrees:
            own = 1 + rng.normal(0, rough * 0.7)  # no two cylinders are quite alike
            for c in range(count):
                at = (c + d / 720 + rng.normal(0, 0.0012)) * cycle * SR
                i = int(np.floor(at))
                a = own * (1 + rng.normal(0, rough))
                train[i % n] += a * (1 - (at - i))
                train[(i + 1) % n] += a * (at - i)
        rise, fall = 0.0006 + cycle * 0.004, 0.0016 + cycle * 0.018
        shape = 1 / (1 + 2j * np.pi * f * rise) / (1 + 2j * np.pi * f * fall)
        puff = np.fft.irfft(np.fft.rfft(train) * shape, n)
        puff /= np.abs(puff).max()
        gas = puff + rng.normal(0, 1, n) * np.maximum(puff, 0) ** 1.5 * hiss
        total += level * np.fft.irfft(np.fft.rfft(gas) * pipe(length, 0.62, 2600)(f), n)
        clatter += np.fft.irfft(np.fft.rfft(train * rng.normal(1, 0.3, n)) / (1 + 2j * np.pi * f * 0.0009), n)
    # phone speakers play nothing much below 300 Hz, so the ring of the pipe has to carry the note
    bright = lambda q: 0.3 + 5.5 * high(650, 1)(q)
    total -= total.mean()
    total = np.tanh(total / np.abs(total).max() * bite)
    total = np.fft.irfft(np.fft.rfft(total) * low(muffler, order)(f) * high(38)(f) * bright(f), n)
    total /= np.sqrt((total ** 2).mean())
    # valve gear ticking, and the hard rattle of a diesel
    tick = np.zeros(n)
    for c in range(count * fires * 2):
        tick[int((c / (fires * 2) + rng.normal(0, 0.001)) * cycle * SR) % n] += rng.uniform(0.5, 1)
    burst = np.exp(-np.arange(n) / (0.0012 * SR)) * rng.normal(0, 1, n)
    tick = np.fft.irfft(np.fft.rfft(tick) * np.fft.rfft(burst) * high(2200)(f) * low(7500)(f), n)
    total += tick / np.sqrt((tick ** 2).mean()) * ticks
    if knock:
        body = np.exp(-np.arange(n) / (0.0035 * SR)) * rng.normal(0, 1, n)
        k = np.fft.irfft(np.fft.rfft(clatter) * np.fft.rfft(body) * high(900)(f) * low(3200)(f), n)
        total += k / np.sqrt((k ** 2).mean()) * knock
    if extra is not None:
        total += extra(n, f, count, cycle)
    return (total * 0.17 / np.sqrt((total ** 2).mean())).clip(-0.98, 0.98)[:, None]


FOUR = [([0, 180, 360, 540], 1.5, 1.0)]
# a V8 fires unevenly in each bank; that is the burble
V8 = [([0, 270, 450, 540], 1.25, 1.0), ([90, 180, 360, 630], 1.62, 0.9)]


def water(n, f, count, cycle):
    w = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, n)) * high(260)(f) * low(1500)(f), n)
    slow = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, n)) * low(9, 3)(f), n)
    w *= 1 + 0.9 * slow / np.abs(slow).max()
    return w / np.sqrt((w ** 2).mean()) * 0.45


def propeller(n, f, count, cycle):
    """Two blades slapping the air past you, twice a turn."""
    t = np.arange(n) / SR
    base = 2 * 2 / cycle
    p = sum(np.sin(2 * np.pi * base * h * t + h * 0.7) / h ** 0.85 for h in range(1, 14))
    air = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, n)) * high(150)(f) * low(1300)(f), n)
    air *= 1 + 0.6 * np.sin(2 * np.pi * base * t)
    return p / np.sqrt((p ** 2).mean()) * 0.95 + air / np.sqrt((air ** 2).mean()) * 0.4


REAL_RPM = 1326  # car_engine_loop_2 fires 44.2 times a second: a four-cylinder just above idle


def real_car(loop, rpm, n, floor):
    """The recorded engine stretched to these revs, as a loop of exactly n samples."""
    rate = min(2.4, rpm / REAL_RPM)
    over = int(0.3 * SR)
    at = np.arange(n + over) * rate
    x = np.interp(at % len(loop), np.arange(len(loop) + 1), np.append(loop, loop[0]))
    x = spectrum(seamless(x[:, None], 0.3), high(floor))
    return x / np.sqrt((x ** 2).mean())


# how much of the real recording each engine carries, and from what pitch up
REAL_SHARE = {'four': (1.0, 45), 'diesel': (0.8, 45), 'v8': (0.5, 500)}

ENGINES = {
    'four': [(r, dict(banks=FOUR, muffler=1300 + r * 0.3, hiss=0.22, ticks=0.09)) for r in (820, 1800, 3200, 5200)],
    'v8': [(r, dict(banks=V8, muffler=1500 + r * 0.45, bite=2.6, hiss=0.32, rough=0.1, ticks=0.05)) for r in (760, 1800, 3500, 6000)],
    'diesel': [(r, dict(banks=FOUR, muffler=1000 + r * 0.25, hiss=0.3, rough=0.12, ticks=0.1, knock=0.5)) for r in (680, 1400, 2300, 3300)],
    'single': [(r, dict(banks=[([0], 0.75, 1.0)], muffler=1900 + r * 0.3, bite=2.4, hiss=0.4, rough=0.12, ticks=0.12)) for r in (1450, 3000, 5200, 8000)],
    'superbike': [(r, dict(banks=[([0, 180, 360, 540], 0.95, 1.0)], muffler=2200 + r * 0.45, bite=2.6, hiss=0.3, ticks=0.07)) for r in (1350, 4000, 7500, 11500)],
    'outboard': [(r, dict(banks=[([0, 180, 360, 540], 0.8, 1.0)], muffler=1300 + r * 0.25, hiss=0.35, ticks=0.05, extra=water)) for r in (850, 2400, 4600)],
    'prop': [(r, dict(banks=[([0, 180, 360, 540], 0.6, 1.0)], muffler=1800, bite=2.4, hiss=0.3, ticks=0.04, extra=propeller)) for r in (900, 1700, 2600)],
}


def bed(name, path, start, seconds, curve=None, even=0.45):
    """A stretch of a place as a loop: evened out, so no one car or bird gives away where it repeats."""
    x = read(path)[int(start * SR):int((start + seconds) * SR)]
    x = spectrum(x, curve or high(60))
    env = np.sqrt(np.convolve(x[:, 0] ** 2, np.ones(SR) / SR, 'same')) + 1e-6
    x = x * ((env / env.mean()) ** -even)[:, None]
    x = seamless(x, 2.0)
    x = x / np.sqrt((x ** 2).mean()) * 0.11
    save_loop(name, np.tanh(x * 1.4) / 1.4, 80)


def voice(name, path, start=0.0, longest=3.5, rate=1.0, curve=None, kbps=64):
    """One animal, starting when it does and stopping soon after."""
    x = read(path, rate=rate)[int(start * SR):]
    x = spectrum(x, curve or high(90))
    x = x[max(0, onset(x, 0.08) - int(0.01 * SR)):][:int(longest * SR)].copy()
    env = np.abs(x).max(axis=1)
    last = np.nonzero(env > env.max() * 0.04)[0][-1]
    x = x[:last + int(0.05 * SR)]
    n = min(len(x) // 3, int(0.25 * SR))
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    save(name, punch(x, 1.4) * 0.8, kbps)


def surroundings(snd, places, nature):
    at = lambda p: os.path.join(places, p)
    wild = lambda p: next(os.path.join(d, f) for d, _, fs in os.walk(nature) for f in sorted(fs) if p in f.lower() and f.lower().endswith(('.mp3', '.ogg', '.wav', '.flac')))
    bed('bed-traffic', at('gatve_Varniu_2.ogg'), 5, 26)
    bed('bed-people', snd('opengameart/crowd-1'), 0, 14.8, lambda f: high(150)(f) * low(5000)(f))
    bed('bed-birds', wild(BEDS['birds']), 20, 24, high(300))
    bed('bed-jungle', wild(BEDS['jungle']), 20, 24, high(120))
    bed('bed-night', wild(BEDS['night']), 20, 24, high(150))
    bed('bed-surf', wild(BEDS['surf']), 20, 28)
    bed('bed-river', wild(BEDS['river']), 20, 18)
    bed('bed-wind', snd('opengameart/wind-4'), 0, 14.8)
    bed('bed-rain', snd('opengameart/rain-1'), 0, 14.8, high(220))

    sfx, own = 'opengameart/', 'freesound/'
    for name, takes in {
        'cow': [sfx + 'cow-1'], 'sheep': [sfx + 'sheep-1', sfx + 'sheep-2', sfx + 'sheep-3'], 'horse': [sfx + 'horse-1'],
        'pig': [own + 'pig-1', own + 'pig-2', own + 'pig-3', own + 'pig-4'], 'chicken': [own + 'chicken-1', own + 'chicken-2', own + 'chicken-3'],
        'dog': [sfx + f'dog-{i}' for i in range(1, 6)], 'cat': [sfx + f'cat-{i}' for i in range(1, 4)], 'monkey': [own + 'monkey-1'],
        'lion': [sfx + 'roar-1', sfx + 'roar-3'], 'wolf': [own + 'wolf_howl-1', own + 'wolf_howl-2'], 'owl': [own + 'owl-1', own + 'owl-3'],
        'rooster': [own + 'rooster-1', own + 'rooster-3', own + 'rooster-5'], 'gull': [sfx + 'seagull-2', sfx + 'seagull-4', sfx + 'seagull-5'],
        'crow': [sfx + 'crow-1'], 'duck': [own + 'duck-1'], 'horn': [sfx + 'car_horn-1'], 'splash': [sfx + 'ocean_wave-1', sfx + 'ocean_wave-4'],
    }.items():
        for i, p in enumerate(takes):
            voice(f'{name}-{i + 1}', snd(p), longest=5 if name == 'wolf' else 3.5)
    for i in (1, 2):
        voice(f'bear-{i}', at(f'bear_0{i}.ogg'))
        voice(f'camel-{i}', at(f'camel_0{i}.ogg'))


# which recording in the australwaves pack makes each bed
BEDS = {'birds': 'autumn_forest', 'jungle': 'guatemala', 'night': 'crickets_frogs', 'surf': 'ocean_surf', 'river': 'river_high'}


def siren(name, sweep, seconds):
    """A police siren: an electronic tone driven hard through a horn speaker on the roof, with the street answering.
    `sweep` gives the pitch in hertz over the loop."""
    n = round(seconds * SR)
    f = sweep(np.arange(n) / SR)
    turns = np.cumsum(f) / SR
    turns *= round(turns[-1]) / turns[-1]  # whole number of waves, so the loop closes without a click
    x = np.tanh(3.2 * np.sin(2 * np.pi * turns) + 0.35 * np.sin(4 * np.pi * turns))
    peak = lambda f0, q, g: lambda f: g / np.sqrt(1 + (q * (f / f0 - f0 / np.maximum(f, 1))) ** 2)
    horn = lambda f: high(520, 3)(f) * low(4800, 2)(f) * (0.45 + peak(1050, 3, 0.8)(f) + peak(2100, 4, 0.9)(f) + peak(3300, 5, 0.6)(f))
    x = np.tanh(1.6 * spectrum(x, horn))
    walls = lambda f: 1 + low(2600, 1)(f) * (0.3 * np.exp(-2j * np.pi * f * 0.083) + 0.2 * np.exp(-2j * np.pi * f * 0.171) + 0.12 * np.exp(-2j * np.pi * f * 0.31))
    x = spectrum(x, walls)
    save_loop(name, (x / np.abs(x).max() * 0.8)[:, None], 80)


def sirens():
    # American type, used over most of the world: quick climb and long fall 11 times a minute, or 3 times a second
    lo, hi = 725, 1600
    def climb(t, period, up):
        k = (t % period) / period
        rise = (1 - np.exp(-3 * k / up)) / (1 - np.exp(-3))
        fall = (np.exp(-2.2 * (k - up) / (1 - up)) - np.exp(-2.2)) / (1 - np.exp(-2.2))
        return lo + (hi - lo) * np.where(k < up, rise, fall)
    siren('siren-wail', lambda t: climb(t, 5.4, 0.36), 5.4)
    siren('siren-yelp', lambda t: climb(t, 1 / 3, 0.45), 2.0)
    # the two notes of French, German, Italian, Dutch, Belgian, Swiss and Austrian police
    siren('siren-two-tone', lambda t: np.where(t % 1.1 < 0.55, 435.0, 580.0), 4.4)
    # Japan: four slow seconds up, four down
    siren('siren-slow', lambda t: 435 * 2 ** (0.5 - 0.5 * np.cos(2 * np.pi * t / 8)), 8.0)


def wounds(snd, src):
    """People being shot: the bullet going in, blood on the ground, the body falling, and their voices."""
    def piece(f, at, length, fade=0.4):
        x = read(os.path.join(src, f))
        x = x[int(at * SR):int((at + length) * SR)].copy()
        x[:int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))[:, None]
        n = int(fade * len(x))
        x[-n:] *= (np.linspace(1, 0, n) ** 1.4)[:, None]
        return x / np.abs(x).max()

    def layer(parts, length):
        out = np.zeros((int(length * SR), 1))
        for x, at, level in parts:
            a = int(at * SR)
            x = x[:len(out) - a]
            out[a:a + len(x)] += x * level
        n = int(0.15 * SR)
        out[-n:] *= np.linspace(1, 0, n)[:, None]
        return out / np.abs(out).max()

    # a dull knock through the body with the wet part just behind it
    wet = [('sq/im.mp3', 2.30, 0.42), ('sq/im.mp3', 3.32, 0.45), ('sq/im.mp3', 4.16, 0.45), ('sq/im.mp3', 6.98, 0.34), ('sq/s02.mp3', 0, 0.24), ('sq/s06.mp3', 0, 0.28)]
    for i, w in enumerate(wet):
        knock = read(snd(f'impact-sounds/impactPunch_medium_00{i % 5}'))
        knock = knock / np.abs(knock).max()
        x = layer([(knock, 0, 1.0), (spectrum(piece(*w), low(5200, 1)), 0.012, 0.75)], 0.5)
        save(f'shot-body-{i + 1}', punch(x, 1.8) * 0.85, 80)
    # drops and clots landing
    for i, w in enumerate([('sq/s01_0.mp3', 0, 0.26), ('sq/s03.mp3', 0, 0.24), ('sq/im.mp3', 1.2, 0.44), ('sq/s05.mp3', 0, 0.24)]):
        save(f'blood-{i + 1}', spectrum(piece(*w), low(3800, 1)) * 0.6, 64)
    for i in range(3):
        a = read(snd(f'impact-sounds/impactPunch_heavy_00{i}'))
        b = read(snd(f'impact-sounds/impactPunch_medium_00{i + 1}'))
        x = layer([(a / np.abs(a).max(), 0, 1.0), (b / np.abs(b).max(), 0.11 + i * 0.03, 0.55)], 0.7)
        save(f'body-fall-{i + 1}', punch(spectrum(x, low(1500, 1)), 1.5) * 0.8, 64)
    voices = {
        'pain-man': [(f'emo/Painsounds v2 - Track {n}.ogg', a, l) for n, a, l in [('1 - Arrrch', 0.04, 0.46), ('2 - Hurgh', 0, 0.58), ('3 - Huuurh', 0.04, 0.62), ('4 - Arrggh ', 0.1, 0.5), ('5 - Urggh', 0, 0.58)]] + [('bard.wav', 8.36, 0.72)],
        'pain-woman': [('female.ogg', 0.48, 0.62), ('female.ogg', 2.08, 0.6), ('female.ogg', 3.70, 0.42), ('female.ogg', 7.34, 0.72)],
        'death-man': [('bard.wav', 0.5, 1.3), ('bard.wav', 14.44, 1.56), ('bard.wav', 20.4, 1.14), ('bard.wav', 35.96, 1.2)],
        'death-woman': [('female.ogg', 4.96, 1.12), ('female.ogg', 9.38, 0.88), ('female.ogg', 11.68, 0.84)],
    }
    for name, takes in voices.items():
        for i, (f, at, length) in enumerate(takes):
            x = spectrum(piece(f, at, length, 0.2), high(110))
            save(f'{name}-{i + 1}', level_out(x, 0.35) * 0.8 if name.startswith('death') else punch(x, 1.3) * 0.8, 80)
    save('scream-1', punch(read(snd('opengameart/scream-1')), 1.3) * 0.7, 80)


def buttons(snd):
    """Menu sounds, from Kenney's Interface Sounds."""
    for name, src, peak in [('tap', 'select_002', 0.5), ('pick', 'select_005', 0.5), ('back', 'back_002', 0.6), ('switch', 'switch_002', 0.5), ('go', 'confirmation_001', 0.6), ('move', 'tick_004', 0.3), ('no', 'error_004', 0.5)]:
        x = read(snd(f'interface-sounds/{src}'))
        x = x[max(0, onset(x, 0.05) - 20):][:int(0.4 * SR)].copy()
        x[-300:] *= np.linspace(1, 0, 300)[:, None]
        save(f'ui-{name}', x * peak / np.abs(x).max(), 80)


def only(part):
    """Rebuild one group of sounds and leave the rest alone."""
    path = os.path.join(ROOT, 'src', 'game', 'soundManifest.ts')
    snd = lambda p: os.path.join(sys.argv[2], 'public', 'sounds', p + '.mp3')
    if part == '--wounds':
        wounds(snd, sys.argv[3])
    else:
        buttons(snd)
    text = open(path).read()
    head, rest = text.split('};', 1)
    lines = [l for l in head.rstrip().split('\n') if not any(l.strip().startswith(f"'{n}'") for n in manifest)]
    lines[-1] = lines[-1].rstrip(',') + ','
    lines += [f"  '{n}': 0," for n in manifest]
    lines[-1] = lines[-1].rstrip(',')
    open(path, 'w').write('\n'.join(lines) + '\n};' + rest)


def main():
    if sys.argv[1] in ('--wounds', '--ui'):
        return only(sys.argv[1])
    guns, pack, cars, places, nature = sys.argv[1:6]
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith('.mp3'):
            os.remove(os.path.join(OUT, f))
    snd = lambda p: os.path.join(pack, 'public', 'sounds', p + '.mp3')

    G = lambda p: os.path.join(guns, p)
    near = {
        'pistol': (['Prepared SFX/Walther PPQ/X_39P.wav', 'Master Tracks/Walther PPQ/X_41.wav'], 1.7, 3.2),
        'smg': (['Prepared SFX/Carl Gustav M45/G_31P.wav', 'Master Tracks/Carl Gustav M45_Swedish K/G_25.wav'], 1.1, 3.0),
        'rifle': (['Prepared SFX/AR-15/D_32P.wav', 'Master Tracks/AR-15/D_31.wav'], 1.8, 3.4),
        'shotgun': (['Prepared SFX/CD/H_21P.wav', 'Master Tracks/Charles Daly/H_19.wav'], 2.2, 4.0),
    }
    FAR = {'pistol': 'Prepared SFX/Walther PPQ/X_31P.wav', 'smg': 'Prepared SFX/Carl Gustav M45/G_20P.wav', 'rifle': 'Prepared SFX/AR-15/D_24P.wav', 'shotgun': 'Prepared SFX/CD/H_16P.wav'}
    for gun, (files, length, drive) in near.items():
        echo = read(G(FAR[gun]), 2)
        echo = level_out(cut(spectrum(echo, high(90)), length), 0.3)
        echo[:int(0.03 * SR)] *= np.linspace(0, 1, int(0.03 * SR))[:, None]
        for i, f in enumerate(files):
            x = level_out(cut(spectrum(read(G(f), 2), high(32)), length), 0.28)
            x = punch(x, drive)
            n = min(len(x), len(echo))
            x[:n] += echo[:n] / np.abs(echo).max() * 0.42
            save(f'{gun}-{i + 1}', x * 0.92 / np.abs(x).max(), 128)
    for gun, f in FAR.items():
        save(f'{gun}-far', punch(cut(spectrum(read(G(f)), high(40)), 2.2), 3.0), 80)
    for name, f, length in [('ready-pistol', 'Master Tracks/Walther PPQ/X_17.wav', 0.6), ('ready-rifle', 'Master Tracks/AR-15/D_14.wav', 1.1), ('ready-shotgun', 'Master Tracks/Charles Daly/H_6.wav', 1.1)]:
        x = spectrum(read(G(f)), high(120))
        s = max(0, onset(x, 0.2) - int(0.01 * SR))
        x = x[s:s + int(length * SR)].copy()
        x[-int(0.15 * SR):] *= np.linspace(1, 0, int(0.15 * SR))[:, None]
        save(name, punch(x, 1.4) * 0.8, 80)

    # explosions: a 12-gauge and a rifle slowed right down for the blast, rolling thunder, breaking debris
    def layer(parts, length):
        out = np.zeros((int(length * SR), 1))
        for x, at, level in parts:
            s = int(at * SR)
            x = x[:len(out) - s] / np.abs(x).max() * level
            out[s:s + len(x)] += x
        out[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))[:, None] ** 1.5
        return out

    for i, (shot, slow, thunder, crunch) in enumerate([
        ('Prepared SFX/CD/H_21P.wav', 0.34, 1, 'explosionCrunch_000'),
        ('Prepared SFX/Nova/O_21P.wav', 0.28, 2, 'explosionCrunch_002'),
        ('Prepared SFX/Mossberg/N_30P.wav', 0.4, 3, 'explosionCrunch_004'),
    ]):
        blast = read(G(shot), 1, slow)
        blast = blast[onset(blast):]
        crack = read(G('Prepared SFX/AR-15/D_32P.wav'), 1, 0.6)
        crack = crack[onset(crack):]
        t = snd(f'opengameart/thunder-{thunder}')
        roll = read(t if os.path.exists(t) else snd('opengameart/thunder-1'), 1, 0.8)
        roll = roll[onset(roll, 0.3):]
        parts = [
            (punch(blast, 5), 0, 1.0),
            (punch(crack, 3), 0, 0.4),
            (spectrum(blast, low(110)), 0.01, 0.8),
            (read(snd(f'sci-fi-sounds/{crunch}')), 0.03, 0.28),
            (roll, 0.12, 0.5),
        ]
        save(f'explosion-{i + 1}', punch(layer(parts, 4.2), 1.8), 112)
        if i == 0:
            far = spectrum(layer([(punch(blast, 5), 0, 0.8), (roll, 0.1, 1.0)], 4.2), low(420))
            save('explosion-far', punch(far, 1.8), 64)

    for ground, src in {'road': 'concrete', 'grass': 'grass', 'sand': 'snow', 'wood': 'wood'}.items():
        for i in range(5):
            x = read(snd(f'impact-sounds/footstep_{src}_00{i}'))
            x = x[max(0, onset(x, 0.08) - 60):][:int(0.45 * SR)].copy()
            x[-600:] *= np.linspace(1, 0, 600)[:, None]
            save(f'step-{ground}-{i + 1}', x * 0.8 / np.abs(x).max(), 64)

    for name in ('open', 'close'):
        x = read(os.path.join(cars, f'car_door_{name}_0.ogg'))
        x = spectrum(x, high(50))[max(0, onset(x, 0.15) - int(0.01 * SR)):][:int(0.9 * SR)].copy()
        x[-int(0.2 * SR):] *= np.linspace(1, 0, int(0.2 * SR))[:, None]
        save(f'door-{name}', punch(x, 1.8) * 0.85, 80)
    save('car-start', punch(read(snd('opengameart/car_start-1')), 1.3) * 0.8, 80)
    for i in (1, 2):
        save(f'crash-{i}', punch(read(snd(f'opengameart/car_crash-{i}')), 1.6), 96)
    skid = read(snd('freesound/tire_skid-4'))[int(2.2 * SR):int(4.7 * SR)]
    save_loop('skid', punch(seamless(skid, 0.6), 1.3) * 0.6)
    jet = read(snd('opengameart/airplane-1'))[int(3 * SR):int(9 * SR)]
    jet = spectrum(jet, lambda f: 0.35 + 6 * high(700, 1)(f))
    save_loop("engine-jet-1", punch(seamless(jet, 1.2), 1.2) * 0.7)
    roar = read(snd('sci-fi-sounds/thrusterFire_000'))[:, :]
    roar = roar[int(0.4 * SR):int(4.6 * SR)]
    deep = spectrum(rng.normal(0, 1, roar.shape), lambda f: low(140, 1)(f) * high(28)(f))
    roar = roar / roar.std() * 0.6 + deep / deep.std()
    save_loop('engine-rocket-1', punch(seamless(roar, 0.9), 1.6) * 0.7)
    n = SR
    t = np.arange(n) / SR
    hum = sum(a * np.sin(2 * np.pi * h * t) for h, a in [(110, 1), (220, 0.5), (440, 0.25), (1320, 0.16), (2640, 0.05)])
    save_loop('engine-electric-1', (hum / np.abs(hum).max() * 0.4)[:, None])

    surroundings(snd, places, nature)
    wounds(snd, sys.argv[6])
    buttons(snd)

    table = {}
    recorded = seamless(read(os.path.join(cars, 'car_engine_loop_2_0.ogg'))[int(0.1 * SR):-int(0.1 * SR)], 0.4)[:, 0]
    for kind, steps in ENGINES.items():
        table[kind] = [r for r, _ in steps]
        for i, (r, k) in enumerate(steps):
            x = engine(r, **k)
            if kind in REAL_SHARE:
                share, floor = REAL_SHARE[kind]
                share *= 1 if r < 2600 else 0.6  # stretched that far it is mostly hiss
                x = x / np.sqrt((x ** 2).mean()) + real_car(recorded, r, len(x), floor) * share
                x = (x * 0.17 / np.sqrt((x ** 2).mean())).clip(-0.98, 0.98)
            save_loop(f'engine-{kind}-{i + 1}', x)
    sirens()

    with open(os.path.join(ROOT, 'src', 'game', 'soundManifest.ts'), 'w') as f:
        f.write('// Written by scripts/build-sounds.py. Every sound file, with the loop length in seconds (0: plays once).\n')
        f.write('export const SOUND_FILES: Record<string, number> = ' + json.dumps(manifest, indent=2).replace('"', "'") + ';\n\n')
        f.write('/** Engine speeds, in revs per minute, that the numbered loops of each engine were made at. */\n')
        f.write('export const ENGINE_LOOPS: Record<string, number[]> = ' + json.dumps({**table, 'jet': [1], 'rocket': [1], 'electric': [1]}).replace('"', "'") + ';\n\n')
        f.write(f'/** Loops start this far into their file. */\nexport const LOOP_START = {PAD * 2 / 3:.3f};\n')


main()
