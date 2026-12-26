import { EngineVoice, SoundBank, type EngineKind, type SoundPlace } from './soundBank';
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

interface RadioStationSpec {
  name: string;
  tempoMs: number;
  bass: number[];
  lead: number[];
  percAccent: number;
}

const GHANA_STATIONS: RadioStationSpec[] = [
  {
    name: 'Joy 99.7 Accra FM',
    tempoMs: 215,
    bass: [110, 110, 146.83, 130.81, 98, 110, 164.81, 146.83],
    lead: [440, 523.25, 659.25, 587.33, 523.25, 440, 587.33, 659.25],
    percAccent: 240,
  },
  {
    name: 'YFM 107.9 Afrobeats',
    tempoMs: 185,
    bass: [98, 98, 130.81, 110, 146.83, 130.81, 98, 123.47],
    lead: [587.33, 659.25, 783.99, 659.25, 523.25, 587.33, 659.25, 493.88],
    percAccent: 320,
  },
  {
    name: 'Luv 99.5 Highlife',
    tempoMs: 245,
    bass: [130.81, 164.81, 196, 164.81, 146.83, 174.61, 196, 146.83],
    lead: [523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25],
    percAccent: 195,
  },
  {
    name: 'Savanna 94.3 Tamale',
    tempoMs: 205,
    bass: [110, 130.81, 110, 146.83, 164.81, 146.83, 130.81, 98],
    lead: [440, 493.88, 587.33, 659.25, 739.99, 659.25, 587.33, 493.88],
    percAccent: 275,
  },
];

export const GHANA_STATION_NAMES = GHANA_STATIONS.map((s) => s.name);

export class GhanaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private screechNoise: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private nextAmbientEventAt = 0;
  /** 0 = silent / space, 1 = busy city street. Set by the engine every frame. */
  public ambientLevel = 0;
  /** 'city' | 'nature' | 'space' | 'air' : what the background bed sounds like. */
  public ambientKind: 'city' | 'nature' | 'space' | 'air' = 'city';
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
  private radioTimer: number | null = null;
  private radioStep = 0;
  public stationIdx = 0;

  public muted = false;
  public masterVolume = 0.72;
  public radioOn = false;
  public radioStation = GHANA_STATIONS[0].name;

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

    // Ghana Police Service siren
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.value = 660;
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.masterGain);
    this.sirenOsc.start();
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
    this.stationIdx = ((idx % GHANA_STATIONS.length) + GHANA_STATIONS.length) % GHANA_STATIONS.length;
    this.radioStation = GHANA_STATIONS[this.stationIdx].name;
    this.radioStep = 0;
    if (this.radioOn) {
      this.setRadio(false);
    }
    this.setRadio(true);
  }

  public cycleStation() {
    this.selectStation(this.stationIdx + 1);
  }

  public setRadio(on: boolean) {
    this.radioOn = on;
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (on) {
      this.ensureContext();
      const station = GHANA_STATIONS[this.stationIdx];
      this.radioStation = station.name;
      this.radioTimer = window.setInterval(() => {
        if (!this.radioOn || this.muted || !this.ctx || !this.masterGain) return;
        if (this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const idx = this.radioStep % station.bass.length;

        // Warm Afrobeats / Highlife bassline
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        const bFilter = this.ctx.createBiquadFilter();
        bFilter.type = 'lowpass';
        bFilter.frequency.value = 520;
        bOsc.type = 'sawtooth';
        bOsc.frequency.setValueAtTime(station.bass[idx], now);
        bGain.gain.setValueAtTime(0.085, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        bOsc.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.masterGain);
        bOsc.start(now);
        bOsc.stop(now + 0.21);

        // Syncopated Highlife guitar/synth pluck on off-beats
        if (this.radioStep % 2 === 0 || this.radioStep % 8 === 3) {
          const lOsc = this.ctx.createOscillator();
          const lGain = this.ctx.createGain();
          lOsc.type = 'triangle';
          lOsc.frequency.setValueAtTime(station.lead[idx], now);
          lGain.gain.setValueAtTime(0.052, now);
          lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
          lOsc.connect(lGain);
          lGain.connect(this.masterGain);
          lOsc.start(now);
          lOsc.stop(now + 0.3);
        }

        // Talking-drum / shaker percussive hit on steps 0, 3, 6
        const stepMod = this.radioStep % 8;
        if (stepMod === 0 || stepMod === 3 || stepMod === 6) {
          const dOsc = this.ctx.createOscillator();
          const dGain = this.ctx.createGain();
          dOsc.type = 'sine';
          const pitch = stepMod === 0 ? 115 : station.percAccent;
          dOsc.frequency.setValueAtTime(pitch, now);
          dOsc.frequency.exponentialRampToValueAtTime(52, now + 0.08);
          dGain.gain.setValueAtTime(stepMod === 0 ? 0.12 : 0.06, now);
          dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          dOsc.connect(dGain);
          dGain.connect(this.masterGain);
          dOsc.start(now);
          dOsc.stop(now + 0.1);
        }

        this.radioStep++;
      }, station.tempoMs);
    }
  }

  public updateContinuous(
    driving: boolean,
    speedRatio: number,
    drifting: boolean,
    wantedLevel: number,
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
      !this.screechGain ||
      !this.sirenOsc ||
      !this.sirenGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (paused || this.muted) {
      this.engine?.hush();
      for (const v of this.others) v.hush();
      this.skid?.gain.gain.setTargetAtTime(0, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.06);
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

    if (wantedLevel > 0) {
      // Ghanaian Police dual-tone Yelp / Wail alternating siren
      const cycle = (timeSec * 3.2) % 2;
      const isHi = cycle > 1;
      const wailBase = isHi ? 880 : 660;
      const wailMod = Math.sin(timeSec * 12.0) * (isHi ? 60 : 40);
      this.sirenOsc.frequency.setTargetAtTime(wailBase + wailMod, now, 0.035);
      this.sirenGain.gain.setTargetAtTime(0.048, now, 0.06);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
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
    const lvl = Math.max(0, Math.min(1, this.ambientLevel));
    const kind = this.ambientKind;
    const bedVol = kind === 'space' ? 0 : kind === 'air' ? 0.05 : kind === 'nature' ? 0.05 + lvl * 0.04 : 0.04 + lvl * 0.09;
    this.ambientGain.gain.setTargetAtTime(bedVol, now, 0.6);
    this.ambientFilter.frequency.setTargetAtTime(kind === 'nature' ? 900 : kind === 'air' ? 1400 : 420, now, 0.5);
    const wind = kind === 'space' ? 0 : kind === 'air' ? 0.05 + speedRatio * 0.07 : speedRatio * speedRatio * 0.05;
    this.windGain.gain.setTargetAtTime(wind, now, 0.3);

    // Occasional one-shots: distant horns and voices in town, birds in the countryside
    if (now < this.nextAmbientEventAt || kind === 'space' || kind === 'air') return;
    this.nextAmbientEventAt = now + 2.5 + Math.random() * (kind === 'city' ? 5 - lvl * 3 : 6);
    if (kind === 'city' && lvl > 0.25) {
      if (Math.random() < 0.6) this.playDistantHorn();
      else this.playBirdChirp(0.4);
    } else {
      this.playBirdChirp(1);
    }
  }

  private playDistantHorn() {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const f = 330 + Math.random() * 160;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) pan.pan.value = Math.random() * 1.6 - 0.8;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const beeps = Math.random() < 0.5 ? 1 : 2;
    for (let b = 0; b < beeps; b++) {
      const t = now + b * 0.22;
      for (const mul of [1, 1.26]) {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = f * mul;
        o.connect(lp);
        o.start(t);
        o.stop(t + 0.16);
      }
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.018, t + 0.02);
      g.gain.setTargetAtTime(0, t + 0.13, 0.03);
    }
    lp.connect(g);
    if (pan) {
      g.connect(pan);
      pan.connect(this.masterGain);
    } else g.connect(this.masterGain);
  }

  private playBirdChirp(vol: number) {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 4);
    const base = 2200 + Math.random() * 1600;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(this.masterGain);
    for (let i = 0; i < notes; i++) {
      const t = now + i * (0.09 + Math.random() * 0.06);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), t + 0.06);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.08);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.02 * vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    }
  }

  /** Short brass fanfare for MISSION PASSED. */
  public playMissionPassed() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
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

  public playBulletImpactFlesh() {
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

  public playHorn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    for (const freq of [349.23, 440]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.095, now);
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
      this.sirenOsc?.stop();
      this.ctx?.close();
    } catch {
      // ignore close errors
    }
  }
}
