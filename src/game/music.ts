// The soundtrack: a score that follows what is happening, and car radio stations.
// Tracks play through <audio> elements, so a song never sits unpacked in memory (one would take about 40 MB).
// Each is fetched once, kept on the device, and played from there afterwards, with or without a connection.
import { MUSIC_TRACKS } from './musicTracks';

export interface RadioStation {
  name: string;
  about: string;
  songs: string[];
}

export const RADIO_STATIONS: RadioStation[] = [
  { name: 'Coast Road', about: 'Jazz fusion', songs: ['coast-1', 'coast-2', 'coast-3'] },
  { name: 'Night Shift', about: 'Synthwave', songs: ['night-1', 'night-2', 'night-3'] },
  { name: 'Back Street', about: 'Hip hop', songs: ['street-1', 'street-3', 'street-2'] },
  { name: 'Beach House', about: 'House', songs: ['beach-1', 'beach-2', 'beach-3'] },
  { name: 'Sunshine', about: 'Reggae and funk', songs: ['sun-1', 'sun-2', 'sun-3'] },
];

/** What the music should fit right now. */
export type MusicMood = 'theme' | 'radio' | 'chase' | 'battle' | 'wild' | 'sky' | 'space' | 'none';

const SCORE: Record<Exclude<MusicMood, 'radio' | 'none'>, { songs: string[]; gain: number }> = {
  theme: { songs: ['theme'], gain: 0.9 },
  chase: { songs: ['chase-1', 'chase-2', 'chase-3'], gain: 0.8 },
  battle: { songs: ['battle-1', 'battle-2'], gain: 0.75 },
  wild: { songs: ['wild-1'], gain: 0.55 },
  sky: { songs: ['sky-1'], gain: 0.65 },
  space: { songs: ['space-1', 'space-2'], gain: 0.75 },
};

const CACHE = 'ow-music-v1';
const FADE = 1.6;
const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
const urlOf = (song: string) => `${BASE}music/${song}.mp3`;

async function fetchSong(song: string): Promise<Blob> {
  const url = urlOf(song);
  const store = typeof caches === 'undefined' ? null : await caches.open(CACHE).catch(() => null);
  const kept = await store?.match(url).catch(() => undefined);
  if (kept) return kept.blob();
  const r = await fetch(url);
  if (!r.ok || !/audio|octet/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${song}`);
  await store?.put(url, r.clone()).catch(() => {});
  return r.blob();
}

/** How many of the songs are already kept on this device. */
export async function songsSaved(): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  const store = await caches.open(CACHE).catch(() => null);
  return store ? (await store.keys()).length : 0;
}

export const SONG_COUNT = Object.keys(MUSIC_TRACKS).length;

/** Keep the whole soundtrack on the device. Returns how many songs are there at the end. */
export async function saveAllSongs(progress: (saved: number) => void): Promise<number> {
  const left = Object.keys(MUSIC_TRACKS);
  const one = async () => {
    for (let song = left.shift(); song; song = left.shift()) {
      await fetchSong(song).catch(() => {});
      progress(await songsSaved());
    }
  };
  await Promise.all([one(), one(), one()]);
  return songsSaved();
}

interface Deck {
  el: HTMLAudioElement;
  gain: GainNode;
  song: string;
  url: string;
  level: number;
}

export class MusicPlayer {
  volume = 0.7;
  radioOn = true;
  station = 0;
  mood: MusicMood = 'none';
  /** Called with a song as it starts. */
  onSong: ((title: string, artist: string, station: string | null) => void) | null = null;

  private decks: Deck[] = [];
  private live = -1;
  private out: GainNode;
  private tone: BiquadFilterNode;
  private loading = '';
  private failedAt = new Map<string, number>();
  private places = new Map<string, number>();
  private turn: Record<string, number> = {};
  private stingUntil = 0;
  private ducked = 0;
  private hidden = false;

  constructor(
    private ctx: AudioContext,
    out: AudioNode,
  ) {
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 18000;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.tone.connect(this.out);
    this.out.connect(out);
    for (let i = 0; i < 2; i++) {
      const el = new Audio();
      el.preload = 'auto';
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain);
      gain.connect(this.tone);
      this.decks.push({ el, gain, song: '', url: '', level: 0 });
    }
    // start somewhere different each day you play
    RADIO_STATIONS.forEach((_, i) => (this.turn[`radio-${i}`] = Math.floor(Math.random() * 3)));
  }

  /** Phones only let sound start from a touch: called inside one, this lets both decks start later on their own. */
  bless() {
    for (const d of this.decks) {
      if (d.song || d.el.src) continue;
      d.el.src = SILENCE;
      d.el.play().then(() => d.song || d.el.pause()).catch(() => d.el.removeAttribute('src'));
    }
  }

  selectStation(i: number) {
    const n = RADIO_STATIONS.length;
    this.station = ((i % n) + n) % n;
    this.radioOn = true;
  }

  /** The short piece for a mission passed: everything else steps back until it is over. */
  sting(song: string): boolean {
    this.stingUntil = this.ctx.currentTime + MUSIC_TRACKS[song].length - 1;
    void this.start(song, 1, song);
    return true;
  }

  skip() {
    const list = this.playlist();
    if (list) this.turn[list.key] = (this.turn[list.key] ?? 0) + 1;
    this.remember(false);
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    const d = this.decks[this.live];
    if (hidden) for (const x of this.decks) x.el.pause();
    else if (d?.song && this.mood !== 'none') d.el.play().catch(() => {});
  }

  private playlist(): { key: string; songs: string[]; gain: number } | null {
    if (this.mood === 'none') return null;
    if (this.mood === 'radio') return { key: `radio-${this.station}`, songs: RADIO_STATIONS[this.station].songs, gain: 0.8 };
    return { key: this.mood, ...SCORE[this.mood] };
  }

  /** `quiet`: someone is talking. `behind`: a menu is open over the game. */
  update(mood: MusicMood, quiet: boolean, behind: boolean, muted: boolean) {
    const now = this.ctx.currentTime;
    this.mood = mood;
    this.ducked += ((quiet ? 0.5 : 1) - this.ducked) * 0.2;
    this.out.gain.setTargetAtTime(muted ? 0 : this.volume * 0.9 * this.ducked * (behind ? 0.45 : 1), now, 0.15);
    this.tone.frequency.setTargetAtTime(behind ? 900 : 18000, now, 0.2);
    if (this.hidden) return;

    for (const [i, d] of this.decks.entries()) if (i !== this.live && d.level === 0 && d.song && now > this.quietAt) this.clear(d);
    if (now < this.stingUntil) return;

    const list = this.playlist();
    const d = this.decks[this.live];
    if (!list) {
      if (d?.song) this.remember(true);
      return;
    }
    const turn = this.turn[list.key] ?? 0;
    const song = list.songs[turn % list.songs.length];
    if (d?.song === song && !d.el.ended) {
      const left = MUSIC_TRACKS[song].length - d.el.currentTime;
      if (left > 2.4 || list.songs.length < 2) return;
      this.turn[list.key] = turn + 1;
      this.places.delete(song);
      return;
    }
    if (d?.song === song && d.el.ended) {
      this.places.delete(song);
      d.song = '';
    }
    if (this.loading !== song && now - (this.failedAt.get(song) ?? -99) > 15) void this.start(song, list.gain, list.key);
  }

  private quietAt = 0;

  /** Fade out what is playing, keeping its place so the station carries on from there. */
  private remember(keep: boolean) {
    const d = this.decks[this.live];
    if (!d?.song) return;
    if (keep) this.places.set(d.song, d.el.currentTime);
    else this.places.delete(d.song);
    d.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    d.gain.gain.setTargetAtTime(0, this.ctx.currentTime, FADE / 4);
    d.level = 0;
    this.quietAt = this.ctx.currentTime + FADE;
    this.live = -1;
  }

  private clear(d: Deck) {
    d.el.pause();
    d.song = '';
    if (d.url) URL.revokeObjectURL(d.url);
    d.url = '';
  }

  private async start(song: string, gain: number, key: string) {
    this.loading = song;
    let blob: Blob;
    try {
      blob = await fetchSong(song);
    } catch {
      this.failedAt.set(song, this.ctx.currentTime);
      if (this.loading === song) this.loading = '';
      // no connection and never saved: try the next song on the list
      if (this.playlist()?.key === key) this.turn[key] = (this.turn[key] ?? 0) + 1;
      if (key === song) this.stingUntil = 0;
      return;
    }
    if (this.loading !== song) return;
    this.loading = '';
    if (key !== song && this.playlist()?.key !== key) return;
    const next = this.live === 0 ? 1 : 0;
    this.remember(true);
    const d = this.decks[next];
    this.clear(d);
    d.url = URL.createObjectURL(blob);
    d.el.src = d.url;
    d.song = song;
    d.level = gain;
    this.live = next;
    const at = this.places.get(song) ?? 0;
    if (at > 1 && at < MUSIC_TRACKS[song].length - 8) d.el.currentTime = at;
    const now = this.ctx.currentTime;
    d.gain.gain.cancelScheduledValues(now);
    d.gain.gain.setValueAtTime(0, now);
    d.gain.gain.setTargetAtTime(gain, now, key === song ? 0.05 : FADE / 4);
    if (!this.hidden) await d.el.play().catch(() => this.failedAt.set(song, now));
    if (key !== song) this.onSong?.(MUSIC_TRACKS[song].title, MUSIC_TRACKS[song].artist, key.startsWith('radio') ? RADIO_STATIONS[this.station].name : null);
  }

  get playing(): string {
    return this.decks[this.live]?.song ?? '';
  }

  dispose() {
    for (const d of this.decks) {
      this.clear(d);
      d.el.removeAttribute('src');
    }
  }
}

/** A twentieth of a second of nothing. */
const SILENCE = (() => {
  const n = 400;
  const head = [82, 73, 70, 70, 36 + (n & 255), (n + 36) >> 8, 0, 0, 87, 65, 86, 69, 102, 109, 116, 32, 16, 0, 0, 0, 1, 0, 1, 0, 64, 31, 0, 0, 64, 31, 0, 0, 1, 0, 8, 0, 100, 97, 116, 97, n & 255, n >> 8, 0, 0];
  head[4] = (n + 36) & 255;
  return typeof btoa === 'undefined' ? '' : `data:audio/wav;base64,${btoa(String.fromCharCode(...head, ...new Array(n).fill(128)))}`;
})();
