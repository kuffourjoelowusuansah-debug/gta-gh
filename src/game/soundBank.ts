// Recorded sounds: loading, playing them at a place in the world, and engines that rev through their gears.
import { ENGINE_LOOPS, LOOP_START, SOUND_FILES } from './soundManifest';

export interface SoundPlace {
  x: number;
  y?: number;
  z: number;
}

interface PlayOptions {
  gain?: number;
  rate?: number;
  pan?: number;
  delay?: number;
  /** Take away everything above this many hertz. */
  lowpass?: number;
  /** How much of it comes back off the walls. */
  room?: number;
}

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

const LONG = /^(engine|bed)-/;

export class SoundBank {
  private buffers = new Map<string, AudioBuffer>();
  private starts = new Map<string, number>();
  private wanted = new Map<string, Promise<void>>();
  private lastTake = new Map<string, number>();
  private playing = 0;
  private lastUse = new Map<string, number>();
  private room: ConvolverNode | null = null;

  constructor(
    readonly ctx: AudioContext,
    readonly out: AudioNode,
  ) {}

  load(name: string): Promise<void> {
    let p = this.wanted.get(name);
    if (!p) {
      p = fetch(`${BASE}sounds/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => this.ctx.decodeAudioData(data))
        .then((buf) => {
          this.buffers.set(name, buf);
          this.makeRoom(name);
          if (!SOUND_FILES[name]) this.starts.set(name, firstSound(buf));
        })
        .catch(() => {
          // offline before it was ever saved: the made-up sound plays instead, and we try again later
          window.setTimeout(() => this.wanted.delete(name), 20000);
        });
      this.wanted.set(name, p);
    }
    return p;
  }

  /** Everything that must play the instant something happens. */
  async loadShots() {
    const names = Object.keys(SOUND_FILES).filter((n) => !/^(engine|bed)-/.test(n));
    names.sort((a, b) => Number(b.startsWith('ui-')) - Number(a.startsWith('ui-'))); // the menu is first to need any
    for (let i = 0; i < names.length; i += 6) await Promise.all(names.slice(i, i + 6).map((n) => this.load(n)));
  }

  get(name: string): AudioBuffer | undefined {
    const buf = this.buffers.get(name);
    if (buf && LONG.test(name)) this.lastUse.set(name, this.ctx.currentTime);
    return buf;
  }

  /** Engines and background noise are long: keep the ones heard lately and let the rest go until they are needed. */
  private makeRoom(fresh: string) {
    this.lastUse.set(fresh, this.ctx.currentTime);
    const long = [...this.buffers].filter(([n]) => LONG.test(n));
    let bytes = long.reduce((t, [, b]) => t + b.length * b.numberOfChannels * 4, 0);
    long.sort((a, b) => (this.lastUse.get(a[0]) ?? 0) - (this.lastUse.get(b[0]) ?? 0));
    for (const [n, b] of long) {
      if (bytes < 14 * 1048576 || this.ctx.currentTime - (this.lastUse.get(n) ?? 0) < 20) break;
      bytes -= b.length * b.numberOfChannels * 4;
      this.buffers.delete(n);
      this.wanted.delete(n);
    }
  }

  /** One of `takes` numbered recordings, never the same twice running. */
  take(name: string, takes: number): string {
    const last = this.lastTake.get(name) ?? 0;
    const n = takes < 2 ? 1 : ((last + Math.floor(Math.random() * (takes - 1))) % takes) + 1;
    this.lastTake.set(name, n);
    return `${name}-${n}`;
  }

  play(name: string, o: PlayOptions = {}): boolean {
    const buf = this.buffers.get(name);
    if (!buf) return false;
    const gain = o.gain ?? 1;
    if (gain < 0.004) return true;
    if (this.playing > 28) return true;
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = o.rate ?? 1;
    const g = ctx.createGain();
    g.gain.value = gain;
    const nodes: AudioNode[] = [src, g];
    let head: AudioNode = src;
    if (o.lowpass && o.lowpass < 15000) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = o.lowpass;
      head.connect(lp);
      head = lp;
      nodes.push(lp);
    }
    head.connect(g);
    let tail: AudioNode = g;
    if (o.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      g.connect(p);
      tail = p;
      nodes.push(p);
    }
    tail.connect(this.out);
    if (o.room) {
      const send = ctx.createGain();
      send.gain.value = o.room;
      tail.connect(send);
      send.connect(this.walls());
      nodes.push(send);
    }
    this.playing++;
    src.onended = () => {
      this.playing--;
      for (const n of nodes) n.disconnect();
    };
    src.start(ctx.currentTime + (o.delay ?? 0), this.starts.get(name) ?? 0);
    return true;
  }

  /** The echo of a furnished room. */
  private walls(): ConvolverNode {
    if (!this.room) {
      const n = Math.floor(this.ctx.sampleRate * 0.7);
      const buf = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        let soft = 0;
        for (let i = 0; i < n; i++) {
          const t = i / n;
          soft += (Math.random() * 2 - 1 - soft) * (0.75 - t * 0.55);
          d[i] = soft * Math.exp(-t * 6.5);
        }
      }
      this.room = this.ctx.createConvolver();
      this.room.buffer = buf;
      this.room.connect(this.out);
    }
    return this.room;
  }
}

/** Where the sound begins: some phones leave a sliver of silence in front, which would make guns feel late. */
function firstSound(buf: AudioBuffer): number {
  const d = buf.getChannelData(0);
  const n = Math.min(d.length, Math.floor(buf.sampleRate * 0.12));
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.02) return Math.max(0, i / buf.sampleRate - 0.001);
  return 0;
}

export type EngineKind = 'four' | 'v8' | 'diesel' | 'ferry' | 'single' | 'superbike' | 'outboard' | 'prop' | 'jet' | 'rocket' | 'electric';

interface EngineSpec {
  loops: string;
  idle: number;
  red: number;
  /** Top speed of each gear as a share of the vehicle's own; none for boats and planes. */
  gears?: number[];
  gain: number;
  pitch?: number;
}

const FIVE = [0.17, 0.33, 0.52, 0.75, 1.02];
const SPECS: Record<EngineKind, EngineSpec> = {
  four: { loops: 'four', idle: 820, red: 5200, gears: FIVE, gain: 0.62 },
  v8: { loops: 'v8', idle: 760, red: 6200, gears: [0.2, 0.38, 0.58, 0.79, 1.02], gain: 0.78 },
  diesel: { loops: 'diesel', idle: 680, red: 3300, gears: FIVE, gain: 0.66 },
  ferry: { loops: 'diesel', idle: 620, red: 1500, gain: 0.8, pitch: 0.55 },
  single: { loops: 'single', idle: 1450, red: 8000, gears: FIVE, gain: 0.62 },
  superbike: { loops: 'superbike', idle: 1350, red: 12000, gears: [0.24, 0.4, 0.56, 0.72, 0.87, 1.02], gain: 0.66 },
  outboard: { loops: 'outboard', idle: 850, red: 5000, gain: 0.66 },
  prop: { loops: 'prop', idle: 900, red: 2650, gain: 0.72 },
  jet: { loops: 'jet', idle: 0.75, red: 1.35, gain: 0.62 },
  rocket: { loops: 'rocket', idle: 0.8, red: 1.1, gain: 0.95 },
  electric: { loops: 'electric', idle: 0.55, red: 3.4, gain: 0.32 },
};

/** Which engine each vehicle has. */
export const ENGINE_OF: Record<string, EngineKind> = {
  banshee: 'v8',
  cheetah: 'v8',
  cruiser: 'v8',
  interceptor: 'v8',
  sedan: 'four',
  taxi: 'four',
  trotro: 'diesel',
  okada: 'single',
  superbike: 'superbike',
  boat: 'outboard',
  ship: 'ferry',
  airplane: 'prop',
  jetliner: 'jet',
  rocket: 'rocket',
  rover: 'electric',
  ufo: 'electric',
};

/** One running engine: loops recorded at different revs, blended and stretched to the revs it is at now. */
export type SirenStyle = 'american' | 'two-tone' | 'slow';

const TWO_TONE = new Set(['France', 'Germany', 'Italy', 'Netherlands', 'Belgium', 'Switzerland', 'Austria', 'Luxembourg', 'Monaco']);
export const sirenStyleOf = (country: string): SirenStyle => (TWO_TONE.has(country) ? 'two-tone' : country === 'Japan' ? 'slow' : 'american');

/** One police car's siren. */
export class SirenVoice {
  owner = '';
  tune = '';
  private src: AudioBufferSourceNode | null = null;
  private srcGain: GainNode | null = null;
  private filter: BiquadFilterNode;
  private gain: GainNode;
  private pan: StereoPannerNode | null;
  private yelping = false;
  private switchAt = 0;
  private lastFar = -1;
  private closing = 0;
  /** No two units are tuned quite alike. */
  private own = 0.985 + Math.random() * 0.03;

  constructor(private bank: SoundBank) {
    const { ctx } = bank;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    this.filter.connect(this.gain);
    if (this.pan) {
      this.gain.connect(this.pan);
      this.pan.connect(bank.out);
    } else this.gain.connect(bank.out);
  }

  private play(name: string) {
    if (this.tune === name) return;
    const buf = this.bank.get(name);
    if (!buf) return void this.bank.load(name);
    const { ctx } = this.bank;
    this.stop();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = LOOP_START;
    src.loopEnd = LOOP_START + SOUND_FILES[name];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.05);
    src.connect(g);
    g.connect(this.filter);
    // a siren starts at the bottom of its climb; cars that join later are out of step on their own
    src.start(0, LOOP_START);
    this.src = src;
    this.srcGain = g;
    this.tune = name;
  }

  private stop() {
    const { src, srcGain } = this;
    if (src && srcGain) {
      const now = this.bank.ctx.currentTime;
      srcGain.gain.setTargetAtTime(0, now, 0.02);
      src.onended = () => srcGain.disconnect();
      src.stop(now + 0.15);
    }
    this.src = null;
    this.srcGain = null;
    this.tune = '';
  }

  /** `far` in metres; `inside`: heard from the police car's own seat; `cabin`: through closed windows. */
  update(style: SirenStyle, far: number, pan: number, dt: number, inside: boolean, muffle: number) {
    const now = this.bank.ctx.currentTime;
    if (now > this.switchAt) {
      // officers flick to the fast yelp to clear a junction, and more so when they are on top of you
      this.yelping = !this.yelping && Math.random() < (far < 45 && !inside ? 0.75 : 0.35);
      this.switchAt = now + (this.yelping ? 2.5 + Math.random() * 3 : 5 + Math.random() * 6);
    }
    this.play(style === 'two-tone' ? 'siren-two-tone' : style === 'slow' ? 'siren-slow' : this.yelping ? 'siren-yelp' : 'siren-wail');
    const step = Math.min(0.1, Math.max(0.001, dt));
    const closing = this.lastFar < 0 ? 0 : Math.max(-60, Math.min(60, (this.lastFar - far) / step));
    this.closing += (closing - this.closing) * Math.min(1, step * 6);
    this.lastFar = far;
    this.src?.playbackRate.setTargetAtTime(this.own * (343 / (343 - this.closing)), now, 0.08);
    const level = inside ? 0.16 : 0.34 / (1 + (far / 26) ** 1.35);
    this.gain.gain.setTargetAtTime(this.src ? level * muffle : 0, now, 0.08);
    this.filter.frequency.setTargetAtTime((inside ? 2600 : 9000 / (1 + far / 80)) * (0.45 + muffle * 0.55), now, 0.1);
    this.pan?.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, pan)), now, 0.08);
  }

  /** Switched off, or too far to hear. */
  hush() {
    this.gain.gain.setTargetAtTime(0, this.bank.ctx.currentTime, 0.12);
    this.lastFar = -1;
    this.closing = 0;
    if (this.src) this.stop();
    this.owner = '';
  }
}

export class EngineVoice {
  kind: EngineKind | null = null;
  /** Whose engine this is, for the ones around you. */
  owner = '';
  rpm = 0;
  gear = 0;
  private loops: Array<{ src: AudioBufferSourceNode; gain: GainNode; at: number }> = [];
  private filter: BiquadFilterNode;
  private gain: GainNode;
  private pan: StereoPannerNode | null;
  private load = 0;
  private lastSpeed = 0;
  private shifting = 0;
  private lastFar = -1;

  constructor(private bank: SoundBank) {
    const { ctx } = bank;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    this.filter.connect(this.gain);
    if (this.pan) {
      this.gain.connect(this.pan);
      this.pan.connect(bank.out);
    } else this.gain.connect(bank.out);
  }

  get ready(): boolean {
    return this.loops.length > 0;
  }

  private setKind(kind: EngineKind | null) {
    if (kind !== this.kind) {
      this.stopLoops();
      this.kind = kind;
      this.gear = 0;
      this.load = 0;
      this.lastFar = -1;
      if (kind) this.rpm = SPECS[kind].idle;
    }
    if (!kind || this.loops.length) return;
    const { loops } = SPECS[kind];
    const speeds = ENGINE_LOOPS[loops];
    const names = speeds.map((_, i) => `engine-${loops}-${i + 1}`);
    const bufs = names.map((n) => this.bank.get(n));
    if (bufs.some((b) => !b)) {
      for (const n of names) void this.bank.load(n);
      return;
    }
    const { ctx } = this.bank;
    this.loops = bufs.map((buf, i) => {
      const src = ctx.createBufferSource();
      src.buffer = buf!;
      src.loop = true;
      src.loopStart = LOOP_START;
      src.loopEnd = LOOP_START + SOUND_FILES[names[i]];
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(this.filter);
      src.start(0, LOOP_START + Math.random() * SOUND_FILES[names[i]]);
      return { src, gain, at: speeds[i] };
    });
  }

  private stopLoops() {
    const now = this.bank.ctx.currentTime;
    for (const l of this.loops) {
      l.gain.gain.setTargetAtTime(0, now, 0.04);
      l.src.onended = () => l.gain.disconnect();
      l.src.stop(now + 0.25);
    }
    this.loops = [];
  }

  /**
   * @param speed how fast it is going, as a share of its top speed
   * @param level how loud it is from here
   * @param far metres away, for the change of pitch as it passes
   */
  update(kind: EngineKind | null, speed: number, level: number, dt: number, pan = 0, far = 0) {
    this.setKind(kind);
    if (!kind) return;
    const spec = SPECS[kind];
    const now = this.bank.ctx.currentTime;
    const step = Math.min(0.1, Math.max(0.001, dt));
    const accel = (speed - this.lastSpeed) / step;
    this.lastSpeed = speed;
    const push = accel > 0.01 ? 1 : accel < -0.04 ? 0 : 0.35 + speed * 0.3;
    this.load += (push - this.load) * Math.min(1, step * 7);

    let target: number;
    if (spec.gears) {
      const tops = spec.gears;
      if (this.gear < tops.length - 1 && speed > tops[this.gear] * 0.94) {
        this.gear++;
        this.shifting = 0.16;
      } else if (this.gear > 0 && speed < tops[this.gear - 1] * 0.68) this.gear--;
      target = Math.max(spec.idle, (speed / tops[this.gear]) * spec.red);
      // the clutch lets it rev a little before it bites
      if (this.gear === 0 && speed > 0.004) target = Math.max(target, spec.idle * (1.25 + this.load * 0.75));
    } else target = spec.idle + (spec.red - spec.idle) * Math.pow(Math.min(1, speed), 0.75);
    this.shifting = Math.max(0, this.shifting - step);
    this.rpm += (target - this.rpm) * Math.min(1, step * (spec.gears ? 11 : 3));

    const high = Math.max(0, Math.min(1, (this.rpm - spec.idle) / (spec.red - spec.idle)));
    // sound from something coming at you arrives squeezed up
    const closing = this.lastFar < 0 ? 0 : Math.max(-60, Math.min(60, (this.lastFar - far) / step));
    this.lastFar = far;
    const doppler = far > 0 ? 343 / (343 - closing) : 1;
    let k = 0;
    while (k < this.loops.length - 2 && this.rpm > this.loops[k + 1].at) k++;
    for (let i = 0; i < this.loops.length; i++) {
      const l = this.loops[i];
      let g = 0;
      if (this.loops.length === 1) g = 1;
      else if (i === k || i === k + 1) {
        const lo = this.loops[k].at;
        const t = Math.max(0, Math.min(1, (this.rpm - lo) / (this.loops[k + 1].at - lo)));
        g = i === k ? Math.cos((t * Math.PI) / 2) : Math.sin((t * Math.PI) / 2);
      }
      l.gain.gain.setTargetAtTime(g, now, 0.03);
      l.src.playbackRate.setTargetAtTime((this.rpm / l.at) * (spec.pitch ?? 1) * doppler, now, 0.03);
    }
    const drive = this.shifting > 0 ? 0.35 : 1;
    this.gain.gain.setTargetAtTime(level * spec.gain * (0.42 + high * 0.28 + this.load * 0.3) * drive, now, 0.05);
    this.filter.frequency.setTargetAtTime(Math.max(500, (1500 + high * 4500 + this.load * 3500) / (1 + far / 45)), now, 0.06);
    this.pan?.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, pan)), now, 0.05);
  }

  hush() {
    this.gain.gain.setTargetAtTime(0, this.bank.ctx.currentTime, 0.06);
    this.lastFar = -1;
  }

  dispose() {
    this.stopLoops();
    this.gain.disconnect();
    this.pan?.disconnect();
  }
}
