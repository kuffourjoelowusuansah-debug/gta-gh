import * as THREE from 'three';
import type { CharacterRig } from './models';

/** What a civilian is doing socially right now (overrides their walk). */
export type PedGesture = 'wave' | 'talk' | 'listen' | 'handsUp' | 'shove' | 'point' | 'shrug';

export interface PedSocial {
  kind: 'chat' | 'greet' | 'cower' | 'shove' | 'talkToPlayer' | 'argue';
  /** Ped id of the other person in a conversation. */
  partnerId?: number;
  timer: number;
  gesture: PedGesture;
  /** Counts down to the next spoken line in a conversation. */
  lineTimer: number;
  /** In a two-person chat, whose turn it is to talk. */
  speaking: boolean;
  /** Lines spoken so far in a conversation. */
  lines?: number;
}

export const SPEECH_LINES = {
  greet: [
    'Good afternoon!',
    'Hello there!',
    'Nice day, eh?',
    'You good?',
    'Hi!',
    'Morning!',
  ],
  chatOpen: [
    'Did you see the match?',
    'Traffic was terrible today.',
    'Where are you going?',
    'Prices keep going up...',
    'My cousin just got back.',
    "Let's grab some food later.",
    'The rain is coming, oh.',
    'Have you heard the news?',
  ],
  chatReply: [
    'For real?',
    'Hmm, I know!',
    'Serious?',
    'No way...',
    'Exactly what I said.',
    'Haha, true true.',
    "I'm telling you!",
    'Ah, it is well.',
  ],
  talkToPlayer: [
    "Can't stop, I'm late!",
    'The market is busy today.',
    'Watch out for the police around here.',
    'Need a ride? Find a taxi.',
    'Best food is down that road.',
    'Nice shoes!',
    "Don't trust the guys by the bank.",
    'You lost? The highway is that way.',
    'I love this city.',
    'Have a blessed day!',
  ],
  scared: ["Don't shoot!", 'Please, no!', 'Okay, okay!', 'Help!', 'Take it easy!'],
  bumped: ['Hey, watch it!', 'Excuse you!', 'Oi! Careful!', 'Look where you are going!', 'Ow!'],
  carjackScared: ['My car! Somebody help!', 'Thief! Thief!', 'Please! Not my car!', 'Ahh! Police!'],
  carjackAngry: ['Get out of my car!', "You're dead!", 'Big mistake!'],
  witness: ['Aaah!', 'He killed him!', 'Oh my God!', 'Run!', 'Somebody help!', 'Murderer!', 'No no no!'],
  callCops: ['Police? Come quick, there is a killer!', 'Hello, emergency? Hurry!', "I'm calling the police!", 'Officer! Over here!'],
  fightBack: ['You want trouble?', 'Come on then!', "I'll show you!", 'Not in my street!', 'Big mistake, friend.'],
  copShout: ['Police! Freeze!', 'Drop your weapon!', 'Get on the ground!', 'Suspect spotted!', 'Hands where I can see them!'],
  mourn: ['Noooo!', 'Wake up! Please!', 'Somebody call an ambulance!'],
} as const;

export type SpeechKey = keyof typeof SPEECH_LINES;

/** Local greetings, so people in Paris say "Bonjour" and people in Accra say "Akwaaba". */
const LOCAL_GREETINGS: Record<string, string[]> = {
  'west-africa': ['Akwaaba!', 'Chale, wassup!', 'Hey! How far?', 'Morning, boss!', 'Ete sen?'],
  'north-africa': ['Salam!', 'Ahlan!', 'Sabah el kheir!', 'Bonjour!'],
  'east-africa': ['Jambo!', 'Habari!', 'Mambo!', 'Salama!'],
  'southern-africa': ['Sawubona!', 'Howzit!', 'Molo!', 'Hello, my friend!'],
  europe: ['Bonjour!', 'Hallo!', 'Ciao!', 'Hola!', 'Hiya!', 'Morning!'],
  'north-america': ["Hey, what's up?", 'Howdy!', 'Morning!', 'Have a good one!'],
  'latin-america': ['Hola!', 'Olá!', 'Buenos días!', 'Qué tal?', 'Tudo bem?'],
  'middle-east': ['Salam alaikum!', 'Marhaba!', 'Ahlan wa sahlan!', 'Shalom!'],
  'south-asia': ['Namaste!', 'Kaise ho?', 'Salaam!', 'Vanakkam!'],
  'east-asia': ['Konnichiwa!', 'Ni hao!', 'Annyeong!', 'Ohayo!'],
  'southeast-asia': ['Sawasdee!', 'Xin chào!', 'Selamat pagi!', 'Kumusta!'],
  oceania: ["G'day!", 'Kia ora!', 'How ya going?', 'Hello!'],
};
let speechCulture = 'west-africa';
export function setSpeechCulture(c: string) {
  speechCulture = c;
}

export function pickLine(key: SpeechKey, seed: number): string {
  const s = Math.abs(Math.floor(seed));
  if (key === 'greet' && s % 3 !== 0) {
    const local = LOCAL_GREETINGS[speechCulture];
    if (local) return local[s % local.length];
  }
  const pool = SPEECH_LINES[key];
  return pool[s % pool.length];
}

// ---------------------------------------------------------------- speech bubbles

export interface SpeechBubble {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  timer: number;
  text: string;
}

export function createSpeechBubble(): SpeechBubble | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.3, 0.575, 1);
  sprite.position.set(0, 2.32, 0);
  sprite.renderOrder = 10;
  sprite.visible = false;
  return { sprite, texture, canvas, timer: 0, text: '' };
}

export function setBubbleText(b: SpeechBubble, text: string, duration = 2.6) {
  b.timer = duration;
  b.sprite.visible = true;
  if (b.text === text) return;
  b.text = text;
  const ctx = b.canvas.getContext('2d');
  if (!ctx) return;
  const W = b.canvas.width;
  const H = b.canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.font = '600 34px system-ui, -apple-system, Segoe UI, sans-serif';
  const tw = Math.min(W - 40, ctx.measureText(text).width);
  const bw = tw + 44;
  const bh = 70;
  const x = (W - bw) / 2;
  const y = 10;
  const r = 22;
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.strokeStyle = 'rgba(15,23,42,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + bw, y, x + bw, y + bh, r);
  ctx.arcTo(x + bw, y + bh, x, y + bh, r);
  ctx.lineTo(W / 2 + 14, y + bh);
  ctx.lineTo(W / 2, y + bh + 22);
  ctx.lineTo(W / 2 - 6, y + bh);
  ctx.arcTo(x, y + bh, x, y, r);
  ctx.arcTo(x, y, x + bw, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, y + bh / 2 + 1, W - 40);
  b.texture.needsUpdate = true;
}

export function tickBubble(b: SpeechBubble, dt: number, camera: THREE.Camera | null, parentScaleY: number) {
  if (b.timer <= 0) return;
  b.timer -= dt;
  const mat = b.sprite.material as THREE.SpriteMaterial;
  mat.opacity = Math.min(1, b.timer * 3);
  // keep a readable size regardless of the person's height scale
  const s = 1 / (parentScaleY || 1);
  b.sprite.scale.set(2.3 * s, 0.575 * s, 1);
  if (b.timer <= 0) b.sprite.visible = false;
  void camera;
}

// ---------------------------------------------------------------- gestures

const damp = THREE.MathUtils.damp;

/**
 * Pose the arms (and a little torso/head) for a social gesture. Runs after the normal
 * locomotion pose; `t` is a running clock for oscillating motions.
 */
export function applyGesture(rig: CharacterRig, gesture: PedGesture | null, t: number, dt: number) {
  if (!gesture) {
    rig.leftArm.rotation.z = damp(rig.leftArm.rotation.z, 0, 10, dt);
    rig.rightArm.rotation.z = damp(rig.rightArm.rotation.z, 0, 10, dt);
    rig.leftForearm.rotation.z = damp(rig.leftForearm.rotation.z, 0, 10, dt);
    rig.rightForearm.rotation.z = damp(rig.rightForearm.rotation.z, 0, 10, dt);
    return;
  }
  const k = 9;
  let lx = 0, lz = 0, rx = 0, rz = 0, lfx = -0.2, rfx = -0.2, rfz = 0, lfz = 0;
  let torsoY = 0, headX = 0, torsoX = 0;
  switch (gesture) {
    case 'wave':
      rx = -0.25;
      rz = 2.55;
      rfz = 0.45 * Math.sin(t * 10);
      lx = 0.05;
      headX = -0.05;
      break;
    case 'talk':
      rx = -0.35 + 0.15 * Math.sin(t * 3.1);
      lx = -0.3 + 0.12 * Math.sin(t * 2.3 + 1);
      rfx = -1.25 + 0.3 * Math.sin(t * 5.2);
      lfx = -1.1 + 0.25 * Math.sin(t * 4.1 + 2);
      rz = 0.12;
      lz = -0.12;
      torsoY = 0.08 * Math.sin(t * 1.7);
      headX = 0.06 * Math.sin(t * 4.3);
      break;
    case 'listen':
      lx = -0.1;
      rx = -0.1;
      lfx = -0.35;
      rfx = -0.35;
      headX = 0.08 + 0.06 * Math.max(0, Math.sin(t * 2.4));
      break;
    case 'handsUp':
      rx = -2.55;
      lx = -2.55;
      rz = 0.35;
      lz = -0.35;
      rfx = -0.55;
      lfx = -0.55;
      torsoX = -0.1;
      headX = 0.1;
      break;
    case 'shove':
      rx = -1.45;
      lx = -1.45;
      rfx = -0.05;
      lfx = -0.05;
      torsoX = 0.18;
      break;
    case 'point':
      rx = -1.5;
      rfx = -0.05;
      lfx = -0.3;
      break;
    case 'shrug':
      rz = 0.5;
      lz = -0.5;
      rfx = -1.2;
      lfx = -1.2;
      headX = -0.05;
      break;
  }
  rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, lx, k, dt);
  rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, rx, k, dt);
  rig.leftArm.rotation.z = damp(rig.leftArm.rotation.z, lz, k, dt);
  rig.rightArm.rotation.z = damp(rig.rightArm.rotation.z, rz, k, dt);
  rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, lfx, k, dt);
  rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, rfx, k, dt);
  rig.leftForearm.rotation.z = damp(rig.leftForearm.rotation.z, lfz, k * 2, dt);
  rig.rightForearm.rotation.z = gesture === 'wave' ? rfz : damp(rig.rightForearm.rotation.z, rfz, k, dt);
  rig.torso.rotation.y = damp(rig.torso.rotation.y, torsoY, 6, dt);
  rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoX, 8, dt);
  rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, headX, 8, dt);
}
