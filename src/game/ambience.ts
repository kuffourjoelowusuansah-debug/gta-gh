// The sound of wherever you are standing: beds of recorded street, birds, insects, surf, wind and rain that
// fade into one another, the odd thing happening in the distance, and the voices of the animals around you.
import { LOOP_START, SOUND_FILES } from './soundManifest';
import type { SoundBank, SoundPlace } from './soundBank';
import type { Species } from './wildlife';

export interface Surroundings {
  /** 0 out in the country, 1 in the middle of a city. */
  city: number;
  night: boolean;
  dawn: boolean;
  /** 0 dry, 0.6 rain, 1 storm. */
  rain: number;
  biome: string;
  /** 0 far from the sea, 1 on the beach or on the water. */
  shore: number;
  /** 0 no river near, 1 on the bank. */
  river: number;
  indoors: boolean;
  /** No air to carry sound, or up in orbit. */
  airless: boolean;
  /** Metres above the ground. */
  height: number;
  /** Shut in a car, which keeps some of it out. */
  inCar: boolean;
  /** 0 standing still to 1 flat out. */
  rush: number;
}

export interface Caller extends SoundPlace {
  species: Species;
}

type Bed = 'bed-traffic' | 'bed-people' | 'bed-birds' | 'bed-jungle' | 'bed-night' | 'bed-surf' | 'bed-river' | 'bed-wind' | 'bed-rain';
const BEDS: Bed[] = ['bed-traffic', 'bed-people', 'bed-birds', 'bed-jungle', 'bed-night', 'bed-surf', 'bed-river', 'bed-wind', 'bed-rain'];

/** [recording, takes, speed, loudness, how many metres until it is half as loud] */
type Voice = [string, number, number, number, number];
const VOICES: Partial<Record<Species, Voice>> = {
  cow: ['cow', 1, 1, 0.5, 18],
  moose: ['cow', 1, 0.72, 0.45, 18],
  sheep: ['sheep', 3, 1, 0.4, 14],
  goat: ['sheep', 3, 1.16, 0.4, 14],
  horse: ['horse', 1, 1, 0.45, 18],
  zebra: ['horse', 1, 1.3, 0.38, 18],
  pig: ['pig', 4, 1, 0.35, 10],
  boar: ['pig', 4, 0.74, 0.45, 12],
  chicken: ['chicken', 3, 1, 0.3, 9],
  dog: ['dog', 5, 0.95, 0.42, 18],
  husky: ['dog', 5, 0.84, 0.45, 18],
  blackLab: ['dog', 5, 0.88, 0.45, 18],
  terrier: ['dog', 5, 1.32, 0.36, 15],
  dalmatian: ['dog', 5, 0.98, 0.42, 18],
  cat: ['cat', 3, 1, 0.26, 7],
  gingerCat: ['cat', 3, 0.94, 0.26, 7],
  blackCat: ['cat', 3, 1.08, 0.26, 7],
  bear: ['bear', 2, 1, 0.55, 18],
  polarBear: ['bear', 2, 0.86, 0.6, 18],
  lion: ['lion', 2, 1, 0.7, 35],
  elephant: ['lion', 2, 0.62, 0.6, 30],
  camel: ['camel', 2, 1, 0.45, 16],
  llama: ['camel', 2, 1.35, 0.3, 12],
  monkey: ['monkey', 1, 1, 0.4, 22],
  coyote: ['wolf', 2, 1.28, 0.4, 40],
  wolf: ['wolf', 2, 1, 0.5, 45],
};
export const canCall = (s: Species) => s in VOICES;
const isDog = (s: Species) => VOICES[s]?.[0] === 'dog';

interface Loop {
  gain: GainNode;
  level: number;
}

export class Ambience {
  private loops = new Map<Bed, Loop>();
  private nextFar = 0;
  private nextCall = 0;

  constructor(
    private bank: SoundBank,
    private out: AudioNode,
    private place: (at?: SoundPlace) => { far: number; pan: number; delay: number },
  ) {}

  hush() {
    for (const l of this.loops.values()) this.fade(l, 0, 0.1);
  }

  private fade(l: Loop, to: number, time: number) {
    if (Math.abs(l.level - to) < 0.002) return;
    l.level = to;
    l.gain.gain.setTargetAtTime(to, this.bank.ctx.currentTime, time);
  }

  private bed(name: Bed, level: number) {
    let l = this.loops.get(name);
    if (!l) {
      if (level < 0.01) return;
      const buf = this.bank.get(name);
      if (!buf) return void this.bank.load(name);
      const { ctx } = this.bank;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.out);
      // one recording read from two places, one to each side, so it surrounds you
      const len = SOUND_FILES[name];
      for (const side of [-0.75, 0.75]) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = LOOP_START;
        src.loopEnd = LOOP_START + len;
        if (ctx.createStereoPanner) {
          const pan = ctx.createStereoPanner();
          pan.pan.value = side;
          src.connect(pan);
          pan.connect(gain);
        } else src.connect(gain);
        src.start(0, LOOP_START + (side < 0 ? 0 : len * 0.46));
      }
      l = { gain, level: 0 };
      this.loops.set(name, l);
    }
    this.fade(l, level, 0.8);
  }

  update(s: Surroundings, callers: Caller[]) {
    const now = this.bank.ctx.currentTime;
    const low = 1 / (1 + (s.height / 45) ** 2);
    const shut = (s.indoors ? 0.22 : 1) * (s.inCar ? 0.6 - s.rush * 0.3 : 1) * (s.airless ? 0 : 1);
    const open = shut * low;
    const wild = 1 - Math.min(1, s.city * 1.5);
    const dry = 1 - s.rain * 0.8;
    const jungle = s.biome === 'rainforest' || s.biome === 'savanna';
    const cold = s.biome === 'ice' || s.biome === 'tundra';
    const bare = cold || s.biome === 'desert' || s.biome === 'redDesert';
    const level: Record<Bed, number> = {
      'bed-traffic': s.city * (s.night ? 0.38 : 0.55),
      'bed-people': Math.max(0, s.city - 0.35) * (s.night ? 0.16 : 0.34) * dry,
      'bed-birds': s.night || bare ? 0 : (jungle ? 0.12 : 0.34) * (0.25 + wild * 0.75) * dry,
      'bed-jungle': s.biome === 'rainforest' ? wild * (s.night ? 0.42 : 0.26) * dry : 0,
      'bed-night': s.night && !cold ? (0.1 + wild * 0.26) * (bare ? 0.4 : 1) * (s.biome === 'rainforest' ? 0.4 : 1) * dry : 0,
      'bed-surf': s.shore * 0.5,
      'bed-river': s.river * (1 - s.shore) * 0.34,
      'bed-wind': (bare ? 0.36 : 0.1) * wild + s.rain * 0.12,
      'bed-rain': s.rain * 0.7,
    };
    for (const b of BEDS) this.bed(b, level[b] * (b === 'bed-rain' && s.inCar ? Math.max(open, 0.5 * low) : open));
    if (s.airless || s.indoors || s.height > 60) return;

    if (now > this.nextFar) {
      this.nextFar = now + 3 + Math.random() * 9;
      this.farOff(s, shut);
    }
    if (now > this.nextCall && callers.length) {
      const c = callers[Math.floor(Math.random() * callers.length)];
      this.nextCall = now + (1.6 + Math.random() * 5) / Math.min(3, 1 + callers.length / 5);
      // town is full of dogs, and most of them have nothing to say
      if (!isDog(c.species) || Math.random() < 0.35) this.call(c, 1, shut);
    }
  }

  /** One thing now and then from somewhere out of sight. */
  private farOff(s: Surroundings, shut: number) {
    const pick: Array<[string, number, number, number]> = [];
    if (s.city > 0.3) pick.push(['horn', 1, 0.16, 3], ['dog', 5, 0.1, 1]);
    if (s.city > 0.05 && s.city < 0.7 && s.dawn) pick.push(['rooster', 3, 0.22, 3]);
    if (s.shore > 0.25 && !s.night) pick.push(['gull', 3, 0.22 * s.shore, 4]);
    if (s.city < 0.25) {
      if (s.night && ['boreal', 'tundra', 'steppe'].includes(s.biome)) pick.push(['wolf', 2, 0.16, 2]);
      if (s.night && ['temperate', 'boreal', 'mediterranean'].includes(s.biome)) pick.push(['owl', 2, 0.24, 3]);
      if (s.night && s.biome === 'savanna') pick.push(['lion', 2, 0.16, 2]);
      if (s.biome === 'rainforest') pick.push(['monkey', 1, 0.16, 2]);
      if (!s.night && ['temperate', 'steppe', 'mediterranean'].includes(s.biome)) pick.push(['crow', 1, 0.16, 2]);
    }
    let n = Math.random() * pick.reduce((sum, p) => sum + p[3], 0);
    for (const [name, takes, gain, weight] of pick) {
      n -= weight;
      if (n > 0) continue;
      const pan = Math.random() * 1.6 - 0.8;
      const rate = 0.9 + Math.random() * 0.2;
      const times = name === 'dog' ? 2 + Math.floor(Math.random() * 3) : name === 'horn' && Math.random() < 0.4 ? 2 : name === 'crow' ? 3 : 1;
      for (let i = 0; i < times; i++) this.say(name, takes, { gain: gain * shut, rate, pan, delay: i * (name === 'crow' ? 0.6 : 0.42) + Math.random() * 0.08, lowpass: 2600, room: 0.35 });
      return;
    }
  }

  private say(name: string, takes: number, o: Parameters<SoundBank['play']>[1]) {
    const file = this.bank.take(name, takes);
    if (this.bank.get(file)) this.bank.play(file, o);
    else for (let i = 1; i <= takes; i++) void this.bank.load(`${name}-${i}`);
  }

  /** An animal makes its noise. `force` above 1 for one that is hurt or angry. */
  call(c: Caller, force = 1, shut = 1) {
    const v = VOICES[c.species];
    if (!v) return;
    const [name, takes, speed, loud, reach] = v;
    const { far, pan, delay } = this.place(c);
    const gain = loud * force * shut * (1 / (1 + (far / reach) ** 1.5));
    const rate = speed * (0.94 + Math.random() * 0.12) * (force > 1 ? 1.08 : 1);
    const times = isDog(c.species) ? 1 + Math.floor(Math.random() * 3) + (force > 1 ? 1 : 0) : 1;
    for (let i = 0; i < times; i++) this.say(name, takes, { gain, rate, pan, delay: delay + i * (0.3 + Math.random() * 0.12), lowpass: 16000 / (1 + far / 60) });
  }

  bird(kind: string, at: SoundPlace) {
    const { far, pan, delay } = this.place(at);
    const gain = 0.4 / (1 + (far / 30) ** 1.5);
    const o = { gain, pan, delay, rate: 0.92 + Math.random() * 0.16, lowpass: 16000 / (1 + far / 90) };
    if (kind === 'gull') this.say('gull', 3, o);
    else if (kind === 'goose') this.say('duck', 1, { ...o, rate: o.rate * 0.72 });
    else if (kind === 'vulture') this.say('crow', 1, { ...o, rate: o.rate * 0.75 });
    else if (kind === 'flamingo') this.say('duck', 1, { ...o, rate: o.rate * 0.85 });
  }
}
