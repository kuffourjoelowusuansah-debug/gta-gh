import type { UiSound } from '../uiSound';
import { EngineVoice, SoundBank, type EngineKind, type SoundPlace, SirenVoice, type SirenStyle } from './soundBank';
import { Ambience, type Caller, type Surroundings } from './ambience';
import { MusicPlayer, RADIO_STATIONS, type MusicMood } from './music';
import { LOOP_START, SOUND_FILES } from './soundManifest';
import type { WeaponId } from './types';

/** What you are walking on. */
export type StepGround = 'road' | 'grass' | 'sand' | 'wood';

/** A moving engine near the player. */
export interface NearbyEngine {
  id: string;
  kind: EngineKind;
  x: number;
  z: number;
  speed: number;
}

/** A police car with its siren going. */
export interface SirenSource extends SoundPlace {
  id: string;
  /** The player is driving it. */
  own?: boolean;
}

export class GhanaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private screechNoise: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;
  private sirenVoices: SirenVoice[] = [];
  /** The kind of siren police use in this country. */
  public sirenStyle: SirenStyle = 'american';
  private engineHarmOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private bank: SoundBank | null = null;
  private engine: EngineVoice | null = null;
  private others: EngineVoice[] = [];
  private skid: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private lastTime = 0;
  /** Where the player's ears are, and which way they face. */
  public ear = { x: 0, y: 0, z: 0, yaw: 0 };
  /** Inside a building, sounds bounce off the walls. */
  public indoors = false;
  /** With no air, only what comes through the ground and the suit is heard. */
  public airless = false;
  public stationIdx = 0;

  public muted = false;
  public masterVolume = 0.72;
  public radioOn = true;
  public musicVolume = 0.7;
  public get radioStation() {
    return RADIO_STATIONS[this.stationIdx].name;
  }
  private music: MusicPlayer | null = null;
  private ambience: Ambience | null = null;
  private ambienceAt = 0;
  /** Where the player is and what is around, set by the game. */
  public around: Surroundings = { city: 1, night: false, dawn: false, rain: 0, biome: 'temperate', shore: 0, river: 0, indoors: false, airless: false, height: 0, inCar: false, rush: 0 };
  public callers: Caller[] = [];
  /** A song started: its title, who made it, and the station if it is on the radio. */
  public onSong: ((title: string, artist: string, station: string | null) => void) | null = null;

  constructor() {
    try {
      const kept = JSON.parse(localStorage.getItem('ow.music') ?? '{}');
      if (typeof kept.volume === 'number') this.musicVolume = Math.max(0, Math.min(1, kept.volume));
      if (typeof kept.radio === 'boolean') this.radioOn = kept.radio;
      if (RADIO_STATIONS[kept.station]) this.stationIdx = kept.station;
    } catch {
      // nothing saved
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume * 0.5;
      // several shots at once must not crackle
      const limit = this.ctx.createDynamicsCompressor();
      limit.threshold.value = -9;
      limit.knee.value = 8;
      limit.ratio.value = 10;
      limit.attack.value = 0.002;
      limit.release.value = 0.16;
      this.masterGain.connect(limit);
      limit.connect(this.ctx.destination);
      this.bank = new SoundBank(this.ctx, this.masterGain);
      this.engine = new EngineVoice(this.bank);
      void this.bank.loadShots();
      this.ambience = new Ambience(this.bank, this.masterGain, (at) => this.from(at));
      this.music = new MusicPlayer(this.ctx, this.masterGain);
      this.music.volume = this.musicVolume;
      this.music.onSong = (title, artist, station) => this.onSong?.(title, artist, station);
      this.initContinuousNodes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private initContinuousNodes() {
    if (!this.ctx || !this.masterGain) return;

    // Dual-oscillator car engine (fundamental sawtooth + sub triangle rumble)
    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 285;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 54;
    this.engineOsc.connect(engineFilter);

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 27;
    this.engineSubOsc.connect(engineFilter);

    // Third harmonic gives the exhaust note some bite
    this.engineHarmOsc = this.ctx.createOscillator();
    this.engineHarmOsc.type = 'square';
    this.engineHarmOsc.frequency.value = 108;
    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.22;
    const harmPeak = this.ctx.createBiquadFilter();
    harmPeak.type = 'peaking';
    harmPeak.frequency.value = 420;
    harmPeak.Q.value = 2.5;
    harmPeak.gain.value = 6;
    this.engineHarmOsc.connect(harmGain);
    harmGain.connect(harmPeak);
    harmPeak.connect(engineFilter);
    this.engineHarmOsc.start();

    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();
    this.engineSubOsc.start();

    // Background bed: brown noise (distant traffic / surf / wind)
    const bedLen = this.ctx.sampleRate * 3;
    const bedBuf = this.ctx.createBuffer(1, bedLen, this.ctx.sampleRate);
    const bd = bedBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bedLen; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      bd[i] = last * 3.2;
    }
    const bed = this.ctx.createBufferSource();
    bed.buffer = bedBuf;
    bed.loop = true;
    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 520;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0;
    bed.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    bed.start();

    // Wind rush for speed / flight (shares the white-noise loop below)
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    // Tire drift screech
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    this.screechNoise = this.ctx.createBufferSource();
    this.screechNoise.buffer = noiseBuffer;
    this.screechNoise.loop = true;
    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1480;
    bandpass.Q.value = 4.6;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;
    this.screechNoise.connect(bandpass);
    bandpass.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    const windHp = this.ctx.createBiquadFilter();
    windHp.type = 'bandpass';
    windHp.frequency.value = 700;
    windHp.Q.value = 0.6;
    this.screechNoise.connect(windHp);
    windHp.connect(this.windGain!);
    this.windGain!.connect(this.masterGain);
    this.screechNoise.start();
  }

  /** How something sounds from where the player is standing. */
  private from(at?: SoundPlace) {
    if (!at) return { far: 0, pan: 0, delay: 0 };
    const dx = at.x - this.ear.x;
    const dz = at.z - this.ear.z;
    const far = Math.hypot(dx, (at.y ?? this.ear.y) - this.ear.y, dz);
    const side = -(dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / Math.max(1, Math.hypot(dx, dz));
    return { far, pan: side * Math.min(0.8, far / 12), delay: Math.min(2, far / 343) };
  }

  private playNearFar(name: string, takes: number, reach: number, gain: number, at?: SoundPlace, rate = 1): boolean {
    if (!this.bank) return false;
    const { far, pan, delay } = this.from(at);
    const wobble = rate * (0.97 + Math.random() * 0.06);
    const fall = 1 / (1 + (far / reach) ** 1.35);
    const away = Math.max(0, Math.min(1, (far - reach) / (reach * 2)));
    const lowpass = this.airless ? 260 : 16000 / (1 + far / 120);
    const room = this.indoors ? 0.5 : 0;
    const close = this.bank.play(this.bank.take(name, takes), { gain: gain * fall * Math.cos((away * Math.PI) / 2), rate: wobble, pan, delay, lowpass, room });
    if (away > 0) this.bank.play(`${name}-far`, { gain: gain * fall * 1.5 * Math.sin((away * Math.PI) / 2), rate: wobble, pan, delay, lowpass });
    return close;
  }

  public unlock() {
    this.ensureContext();
    this.music?.bless();
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : this.masterVolume * 0.5, this.ctx.currentTime, 0.05);
    }
  }

  public setVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume * 0.5, this.ctx.currentTime, 0.05);
    }
  }

  public selectStation(idx: number) {
    this.stationIdx = ((idx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    this.setRadio(true);
  }

  public cycleStation() {
    this.selectStation(this.stationIdx + 1);
  }

  public setRadio(on: boolean) {
    this.radioOn = on;
    this.keepMusicSettings();
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.music) this.music.volume = this.musicVolume;
    this.keepMusicSettings();
  }

  private keepMusicSettings() {
    try {
      localStorage.setItem('ow.music', JSON.stringify({ volume: this.musicVolume, radio: this.radioOn, station: this.stationIdx }));
    } catch {
      // private browsing: the choice lasts until the page closes
    }
  }

  /** Pick the music for the moment. Called several times a second, in menus too. */
  public updateMusic(mood: MusicMood, talking: boolean, behind: boolean) {
    if (!this.music) return;
    this.music.radioOn = this.radioOn;
    this.music.station = this.stationIdx;
    this.music.update(mood, talking, behind, this.muted || this.musicVolume === 0);
  }

  /** The game went out of sight (or came back). */
  public setHidden(hidden: boolean) {
    this.music?.setHidden(hidden);
    if (hidden) this.ctx?.suspend().catch(() => {});
    else this.ctx?.resume().catch(() => {});
  }

  public updateContinuous(
    driving: boolean,
    speedRatio: number,
    drifting: boolean,
    sirens: SirenSource[],
    paused: boolean,
    timeSec: number,
    engine: EngineKind | null = null,
    nearby: NearbyEngine[] = [],
  ) {
    const dt = Math.max(0, Math.min(0.1, timeSec - this.lastTime));
    this.lastTime = timeSec;
    if (
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineGain ||
      !this.screechGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (paused || this.muted) {
      this.engine?.hush();
      for (const v of this.others) v.hush();
      this.ambience?.hush();
      this.skid?.gain.gain.setTargetAtTime(0, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      for (const v of this.sirenVoices) v.hush();
      this.ambientGain?.gain.setTargetAtTime(0, now, 0.1);
      this.windGain?.gain.setTargetAtTime(0, now, 0.1);
      return;
    }
    this.updateAmbient(now, driving ? speedRatio : 0);

    const isMotorcycle = engine === 'single' || engine === 'superbike';
    const starting = driving && engine !== null && this.engine?.kind !== engine;
    this.engine?.update(driving ? engine : null, speedRatio, this.airless && engine !== 'rocket' ? 0.4 : 1, dt);
    if (starting && speedRatio < 0.05 && (engine === 'four' || engine === 'v8' || engine === 'diesel')) this.bank?.play('car-start', { gain: 0.5, delay: 0.7 });
    this.updateNearby(nearby, dt);
    this.updateSkid(driving && drifting, now);

    if (driving && this.engine?.ready) {
      // the recorded-style engine has taken over from the plain tone
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.screechGain.gain.setTargetAtTime(drifting && !this.skid ? 0.09 : 0, now, 0.04);
    } else if (driving) {
      if (isMotorcycle) {
        // High-revving single-cylinder / okada engine buzz
        const gearWave = (speedRatio * 5.2) % 1;
        const freq = 78 + speedRatio * 185 + gearWave * 32;
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.04);
        this.engineSubOsc.type = 'square';
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.04);
        this.engineHarmOsc?.frequency.setTargetAtTime(freq * 2, now, 0.04);
        this.engineGain.gain.setTargetAtTime(0.13 + speedRatio * 0.11, now, 0.05);
        this.screechGain.gain.setTargetAtTime(drifting ? 0.08 : 0, now, 0.04);
      } else {
        const gearWave = (speedRatio * 4.5) % 1;
        const freq = 46 + speedRatio * 125 + gearWave * 24;
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
        this.engineSubOsc.type = 'triangle';
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
        this.engineHarmOsc?.frequency.setTargetAtTime(freq * 3, now, 0.05);
        this.engineGain.gain.setTargetAtTime(0.11 + speedRatio * 0.09, now, 0.07);
        this.screechGain.gain.setTargetAtTime(drifting ? 0.095 : 0, now, 0.04);
      }
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
    }

    this.updateSirens(sirens, dt);
  }

  /** Up to three police cars at once, each from where it really is. */
  private updateSirens(sirens: SirenSource[], dt: number) {
    if (!this.bank) return;
    const heard = this.airless ? [] : sirens.slice(0, 3);
    while (this.sirenVoices.length < heard.length) this.sirenVoices.push(new SirenVoice(this.bank));
    for (const v of this.sirenVoices) if (v.owner && !heard.some((s) => s.id === v.owner)) v.hush();
    const muffle = (this.indoors ? 0.3 : 1) * (this.around.inCar ? 0.75 : 1);
    for (const s of heard) {
      const v = this.sirenVoices.find((q) => q.owner === s.id) ?? this.sirenVoices.find((q) => !q.owner);
      if (!v) continue;
      v.owner = s.id;
      const { far, pan } = this.from(s);
      v.update(this.sirenStyle, s.own ? 0 : far, s.own ? 0 : pan, dt, Boolean(s.own), s.own ? 1 : muffle);
    }
  }

  /** The three nearest engines around you, following each one as it drives past. */
  private updateNearby(nearby: NearbyEngine[], dt: number) {
    if (!this.bank) return;
    while (this.others.length < 3) this.others.push(new EngineVoice(this.bank));
    const left = nearby.slice(0, this.others.length);
    const free: EngineVoice[] = [];
    const give = (v: EngineVoice, n: NearbyEngine) => {
      const { far, pan } = this.from(n);
      const level = this.airless ? 0 : (0.75 / (1 + (far / 9) ** 1.5)) * (this.indoors ? 0.25 : 1);
      v.update(n.kind, n.speed, level, dt, pan, Math.max(0.1, far));
    };
    for (const v of this.others) {
      const i = left.findIndex((n) => n.id === v.owner);
      if (i >= 0) give(v, left.splice(i, 1)[0]);
      else free.push(v);
    }
    for (const v of free) {
      const n = left.shift();
      v.owner = n?.id ?? '';
      v.hush();
      if (n) give(v, n);
    }
  }

  private updateSkid(on: boolean, now: number) {
    const buf = this.bank?.get('skid');
    if (!this.ctx || !this.masterGain || !buf) return;
    if (!this.skid) {
      if (!on) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = LOOP_START;
      src.loopEnd = LOOP_START + SOUND_FILES.skid;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(this.masterGain);
      src.start(0, LOOP_START);
      this.skid = { src, gain };
    }
    this.skid.gain.gain.setTargetAtTime(on && !this.airless ? 0.42 : 0, now, on ? 0.05 : 0.12);
  }

  private updateAmbient(now: number, speedRatio: number) {
    if (!this.ctx || !this.ambientGain || !this.ambientFilter || !this.windGain) return;
    const flying = !this.around.airless && this.around.height > 60;
    this.ambientGain.gain.setTargetAtTime(flying ? 0.05 : 0, now, 0.6);
    this.ambientFilter.frequency.setTargetAtTime(1400, now, 0.5);
    const wind = this.around.airless ? 0 : flying ? 0.05 + speedRatio * 0.07 : speedRatio * speedRatio * 0.05;
    this.windGain.gain.setTargetAtTime(wind, now, 0.3);
    if (now < this.ambienceAt) return;
    this.ambienceAt = now + 0.2;
    this.ambience?.update(this.around, this.callers);
  }

  /** An animal that is hurt or angry. */
  public playAnimal(c: Caller) {
    if (!this.airless && !this.muted) this.ambience?.call(c, 1.4);
  }

  public playBird(kind: string, at: SoundPlace) {
    if (!this.airless && !this.indoors && !this.muted) this.ambience?.bird(kind, at);
  }

  /** A whale or dolphin breaking the surface. */
  public playSplashAt(at: SoundPlace, big: boolean) {
    if (!this.airless && !this.muted) this.playNearFar('splash', 2, 40, big ? 0.7 : 0.35, at, big ? 0.75 : 1.2);
  }

  /** Short brass fanfare for MISSION PASSED. */
  public playMissionPassed() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    if (this.musicVolume > 0) this.music?.sting('passed');
    const now = ctx.currentTime;
    const seq: [number, number, number][] = [
      [392, 0, 0.16],
      [523.25, 0.16, 0.16],
      [659.25, 0.32, 0.16],
      [783.99, 0.48, 0.7],
    ];
    for (const [f, at, len] of seq) {
      for (const [mul, type, vol] of [
        [1, 'sawtooth', 0.06],
        [0.5, 'triangle', 0.08],
        [2, 'square', 0.015],
      ] as const) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(900, now + at);
        lp.frequency.linearRampToValueAtTime(2600, now + at + 0.06);
        o.type = type;
        o.frequency.value = f * mul;
        g.gain.setValueAtTime(0, now + at);
        g.gain.linearRampToValueAtTime(vol, now + at + 0.025);
        g.gain.setTargetAtTime(0, now + at + len, 0.09);
        o.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        o.start(now + at);
        o.stop(now + at + len + 0.5);
      }
    }
  }

  /** Low descending sting for WASTED / mission failed. */
  public playWasted() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    for (const [f, at] of [
      [220, 0],
      [207.65, 0.35],
      [146.83, 0.7],
    ] as const) {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o2.type = 'sine';
      o.frequency.value = f;
      o2.frequency.value = f / 2;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700;
      g.gain.setValueAtTime(0, now + at);
      g.gain.linearRampToValueAtTime(0.09, now + at + 0.04);
      g.gain.setTargetAtTime(0, now + at + (at > 0.6 ? 1.2 : 0.3), 0.15);
      o.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      o.start(now + at);
      o2.start(now + at);
      o.stop(now + at + 2.2);
      o2.stop(now + at + 2.2);
    }
  }

  /** Soft UI tick for menus. */
  public playUiTick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1400, now);
    o.frequency.exponentialRampToValueAtTime(900, now + 0.05);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    o.connect(g);
    g.connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.08);
  }

  /** A gun going off, in the player's hands or at a place in the world. */
  public playWeaponFire(weapon: WeaponId, at?: SoundPlace) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    if (weapon === 'bomb') {
      this.playMassiveExplosion(at);
      return;
    }
    if (weapon !== 'fists') {
      const loud = { pistol: 0.8, smg: 0.66, rifle: 0.85, shotgun: 1 }[weapon];
      if (this.playNearFar(weapon, 2, 22, loud, at)) {
        if (weapon === 'shotgun' && !at) this.bank?.play('ready-shotgun', { gain: 0.45, delay: 0.34, room: this.indoors ? 0.3 : 0 });
        return;
      }
    }

    if (weapon === 'fists') {
      // Punch swoosh + low air thump
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.1);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (weapon === 'pistol') {
      // Crisp 9mm slide crack + punchy transient
      const dur = 0.13;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.16));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.value = 1.6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.38, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);

      // Bottom pop
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'triangle';
      kick.frequency.setValueAtTime(140, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + 0.08);
      kg.gain.setValueAtTime(0.3, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      kick.connect(kg);
      kg.connect(this.masterGain);
      kick.start(now);
      kick.stop(now + 0.1);
      return;
    }

    if (weapon === 'smg') {
      // Rapid, tight snappy burst crack
      const dur = 0.085;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.22));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3100, now);
      filter.Q.value = 1.8;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);

      const pop = ctx.createOscillator();
      const pg = ctx.createGain();
      pop.type = 'sawtooth';
      pop.frequency.setValueAtTime(190, now);
      pop.frequency.exponentialRampToValueAtTime(50, now + 0.06);
      pg.gain.setValueAtTime(0.24, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      pop.connect(pg);
      pg.connect(this.masterGain);
      pop.start(now);
      pop.stop(now + 0.07);
      return;
    }

    if (weapon === 'shotgun') {
      // Devastating heavy sub boom + wide dispersion blast + rack pump
      const dur = 0.34;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.35));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);

      // Deep sub thump
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(95, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.22);
      subG.gain.setValueAtTime(0.48, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sub.connect(subG);
      subG.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.25);

      // Metallic pump action click at 0.16s
      const clickOsc = ctx.createOscillator();
      const clickG = ctx.createGain();
      clickOsc.type = 'square';
      clickOsc.frequency.setValueAtTime(1200, now + 0.16);
      clickOsc.frequency.exponentialRampToValueAtTime(400, now + 0.2);
      clickG.gain.setValueAtTime(0.12, now + 0.16);
      clickG.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      clickOsc.connect(clickG);
      clickG.connect(this.masterGain);
      clickOsc.start(now + 0.16);
      clickOsc.stop(now + 0.22);
      return;
    }

    if (weapon === 'rifle') {
      // Supersonic high-velocity snap + echoing slapback crack
      const dur = 0.22;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.24));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3800, now);
      filter.Q.value = 1.4;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);

      // Heavy rifle kick
      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(160, now);
      thump.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      tg.gain.setValueAtTime(0.38, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      thump.connect(tg);
      tg.connect(this.masterGain);
      thump.start(now);
      thump.stop(now + 0.15);
      return;
    }
  }

  private voiceAt = 0;
  /** The player's choice in Settings: off leaves only the dull thump. */
  public bloodOn = true;

  /** A bullet hitting someone, and the blood it throws on the ground behind them. */
  public playShotBody(at?: SoundPlace, strength = 1) {
    if (!this.ensureContext() || !this.masterGain || this.muted) return;
    if (!this.bloodOn) {
      this.playOne('body-fall', 3, 16, 0.6 * strength, at, 1.5 + Math.random() * 0.2);
      return;
    }
    if (!this.playOne('shot-body', 6, 16, 0.85 * strength, at)) this.playBulletImpactFlesh();
    this.playOne('blood', 4, 9, 0.3 * strength, at, 0.9 + Math.random() * 0.2, 0.28 + Math.random() * 0.2);
  }

  /** A body reaching the ground. */
  public playBodyFall(at?: SoundPlace, delay = 0.45) {
    if (this.ensureContext() && !this.muted) this.playOne('body-fall', 3, 12, 0.6, at, 0.94 + Math.random() * 0.12, delay);
  }

  /** Someone crying out. `who` keeps the same person at the same pitch. */
  public playCry(kind: 'pain' | 'death', female: boolean, who: number, at?: SoundPlace) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    if (kind === 'pain' && ctx.currentTime < this.voiceAt) return; // not one for every bullet of a burst
    this.voiceAt = ctx.currentTime + 0.3;
    const takes = kind === 'pain' ? (female ? 4 : 6) : female ? 3 : 4;
    if (!this.playOne(`${kind}-${female ? 'woman' : 'man'}`, takes, 20, kind === 'death' ? 0.62 : 0.55, at, 0.9 + ((who * 37) % 100) / 480, 0.05)) this.playPersonShout('pain');
  }

  /** Somebody screaming at what they have just seen. */
  public playScream(at?: SoundPlace, who = 0) {
    if (!this.ensureContext() || this.muted) return;
    if (!this.playOne('scream', 1, 24, 0.4, at, 0.88 + ((who * 53) % 100) / 400)) this.playPersonShout('panic');
  }

  /** Menu sounds, on unless switched off in Settings. */
  public uiOn = true;
  private uiAt = 0;
  public playUi(kind: UiSound, tries = 6) {
    if (!this.uiOn || this.muted || !this.ensureContext() || !this.bank) return;
    const now = performance.now();
    if (kind === 'move' && now - this.uiAt < 45) return;
    const file = kind === 'on' || kind === 'off' ? 'switch' : kind;
    // the very first tap of all is what lets the phone load sounds, so give it a moment
    if (!this.bank.play(`ui-${file}`, { gain: 0.8, rate: kind === 'off' ? 0.78 : 1 })) {
      if (tries > 0) window.setTimeout(() => this.playUi(kind, tries - 1), 70);
      return;
    }
    this.uiAt = now;
  }

  private playOne(name: string, takes: number, reach: number, gain: number, at?: SoundPlace, rate = 0.96 + Math.random() * 0.08, late = 0): boolean {
    if (!this.bank) return false;
    const { far, pan, delay } = this.from(at);
    const fall = 1 / (1 + (far / reach) ** 1.5);
    return this.bank.play(this.bank.take(name, takes), { gain: gain * fall * (this.airless ? 0.3 : 1), rate, pan, delay: delay + late, lowpass: this.airless ? 260 : 16000 / (1 + far / 60), room: this.indoors ? 0.4 : 0 });
  }

  private playBulletImpactFlesh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    // Visceral thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.11);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);

    // Wet flesh squelch
    const dur = 0.09;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.28));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now);
    bp.Q.value = 2.4;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.26, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(sg);
    sg.connect(this.masterGain);
    src.start(now);
  }

  public playPersonShout(tone: 'angry' | 'pain' | 'panic' = 'angry') {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';

    // Vocal formant filters (simulating mouth cavity / resonant throat)
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';

    const gain = ctx.createGain();

    if (tone === 'angry') {
      // Aggressive drop: "HEY! STOP!"
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(155, now + 0.42);
      f1.frequency.setValueAtTime(740, now);
      f1.Q.value = 3.6;
      f2.frequency.setValueAtTime(1450, now);
      f2.Q.value = 4.2;
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    } else if (tone === 'pain') {
      // Sharp grunt of pain: "ARGH!"
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(105, now + 0.32);
      f1.frequency.setValueAtTime(620, now);
      f1.Q.value = 3.2;
      f2.frequency.setValueAtTime(1750, now);
      f2.Q.value = 4.5;
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    } else {
      // Panic scream: "AAAHHH!"
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.linearRampToValueAtTime(460, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.52);
      f1.frequency.setValueAtTime(820, now);
      f1.Q.value = 3.8;
      f2.frequency.setValueAtTime(2150, now);
      f2.Q.value = 4.0;
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
    }

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(gain);
    f2.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.55);
  }

  public playMeleeHit(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 150 : 200, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.13);
    gain.gain.setValueAtTime(heavy ? 0.34 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** A storm rolling in from a way off. */
  public playThunder() {
    if (!this.ensureContext() || this.muted) return;
    const delay = 0.4 + Math.random() * 1.4;
    if (!this.bank?.play('explosion-far', { gain: 0.75, rate: 0.7 + Math.random() * 0.2, delay, pan: Math.random() * 1.2 - 0.6, lowpass: 900 })) this.playMassiveExplosion();
  }

  /** Working the slide, bolt or pump as a gun comes up. */
  public playGunReady(weapon: WeaponId) {
    if (!this.ensureContext() || this.muted) return;
    const name = weapon === 'pistol' ? 'ready-pistol' : weapon === 'shotgun' ? 'ready-shotgun' : weapon === 'rifle' || weapon === 'smg' ? 'ready-rifle' : '';
    if (name) this.bank?.play(name, { gain: 0.5, rate: weapon === 'smg' ? 1.12 : 1, room: this.indoors ? 0.3 : 0 });
  }

  public playExplosion(at?: SoundPlace) {
    this.playMassiveExplosion(at);
  }

  public playMassiveExplosion(at?: SoundPlace) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    if (this.playNearFar('explosion', 3, 60, 2.2, at)) return;
    const now = ctx.currentTime;
    const dur = 1.25;

    // Layer 1: Sub-bass shockwave drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(82, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.95);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.1);

    // Layer 2: Massive explosive noise fireball roar
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.38));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(820, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.62, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    // Layer 3: Metal debris & shattering glass crackle
    for (let i = 0; i < 4; i++) {
      const delay = 0.06 + i * 0.08 + Math.random() * 0.04;
      const cOsc = ctx.createOscillator();
      const cGain = ctx.createGain();
      cOsc.type = 'sawtooth';
      cOsc.frequency.setValueAtTime(1400 + Math.random() * 800, now + delay);
      cOsc.frequency.exponentialRampToValueAtTime(320, now + delay + 0.07);
      cGain.gain.setValueAtTime(0.14, now + delay);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.08);
      cOsc.connect(cGain);
      cGain.connect(this.masterGain);
      cOsc.start(now + delay);
      cOsc.stop(now + delay + 0.09);
    }
  }

  public playPlayerHurt() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.15);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playHorn(level = 1, pitch = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    for (const freq of [349.23, 440]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * pitch, now);
      gain.gain.setValueAtTime(0.095 * level, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  /** A car door shutting behind you. */
  public playCarDoor() {
    if (!this.ensureContext() || this.muted || this.airless) return;
    if (!this.bank?.play('door-open', { gain: 0.5 })) return this.playDoorSlam();
    this.bank.play('door-close', { gain: 0.75, delay: 0.24 });
  }

  /** A parachute catching the air. */
  public playCanopy() {
    if (!this.ensureContext() || this.muted) return;
    this.bank?.play('step-grass-1', { gain: 1.2, rate: 0.45 });
    this.bank?.play('step-sand-2', { gain: 1, rate: 0.4, delay: 0.12 });
  }

  public playDoorSlam() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    if (this.bank?.play('door-close', { gain: 0.6, room: this.indoors ? 0.4 : 0 })) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playDoorEnter() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.14, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.24);
    });
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.14, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.25);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.27);
    });
  }

  public playCrash() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    if (this.bank?.play(this.bank.take('crash', 2), { gain: 0.75, rate: 0.92 + Math.random() * 0.16, lowpass: this.airless ? 300 : undefined })) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.22);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playFootstep(ground: StepGround = 'road', running = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const loud = { road: 0.34, grass: 0.4, sand: 0.36, wood: 0.4 }[ground] * (running ? 1.35 : 0.9) * (0.8 + Math.random() * 0.4);
    if (this.bank?.play(this.bank.take(`step-${ground}`, 5), { gain: loud, rate: 0.93 + Math.random() * 0.14, lowpass: this.airless ? 500 : undefined, room: this.indoors ? 0.35 : 0 })) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92 + (Math.random() - 0.5) * 16, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.06);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playWaterSplash() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const dur = 0.42;

    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + dur);
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    const plop = ctx.createOscillator();
    const plopGain = ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(170, now);
    plop.frequency.exponentialRampToValueAtTime(45, now + 0.22);
    plopGain.gain.setValueAtTime(0.24, now);
    plopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    plop.connect(plopGain);
    plopGain.connect(this.masterGain);
    plop.start(now);
    plop.stop(now + 0.24);
  }

  public dispose() {
    this.setRadio(false);
    try {
      this.engine?.dispose();
      for (const v of this.others) v.dispose();
      this.skid?.src.stop();
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.screechNoise?.stop();
      this.ctx?.close();
    } catch {
      // ignore close errors
    }
  }
}
