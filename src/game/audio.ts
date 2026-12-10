import type { WeaponId } from './types';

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
      this.masterGain.connect(this.ctx.destination);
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

    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();
    this.engineSubOsc.start();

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
  ) {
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
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    if (driving) {
      const gearWave = (speedRatio * 4.5) % 1;
      const freq = 46 + speedRatio * 125 + gearWave * 24;
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
      this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.11 + speedRatio * 0.09, now, 0.07);
      this.screechGain.gain.setTargetAtTime(drifting ? 0.095 : 0, now, 0.04);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
    }

    if (wantedLevel > 0) {
      const wail = 640 + Math.sin(timeSec * 5.0) * 245;
      this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
      this.sirenGain.gain.setTargetAtTime(0.042, now, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public playWeaponFire(weapon: WeaponId) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    if (weapon === 'fists') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
      gain.gain.setValueAtTime(0.19, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    const dur = weapon === 'shotgun' ? 0.28 : weapon === 'rifle' ? 0.17 : weapon === 'pistol' ? 0.14 : 0.095;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.27));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value =
      weapon === 'shotgun' ? 1280 : weapon === 'rifle' ? 2300 : weapon === 'smg' ? 2600 : 1900;

    const g = ctx.createGain();
    g.gain.setValueAtTime(weapon === 'shotgun' ? 0.36 : weapon === 'rifle' ? 0.28 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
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

  public playExplosion() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const dur = 0.68;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.32));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(100, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.44, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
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

  public playDoorSlam() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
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

  public playFootstep() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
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

  public dispose() {
    this.setRadio(false);
    try {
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
