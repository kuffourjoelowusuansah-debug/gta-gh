import type { TutorialModeId } from './types';

export interface TutorialStepSpec {
  id: string;
  title: string;
  desktopHint: string;
  touchHint: string;
}

export interface TutorialModeConfig {
  id: TutorialModeId;
  title: string;
  badge: string;
  summary: string;
  spawnHint: string;
  steps: TutorialStepSpec[];
}

export const TUTORIAL_MODES: TutorialModeConfig[] = [
  {
    id: 'patrol-combat',
    title: '1. Patrol & Combat',
    badge: 'Basic Training',
    summary: 'Learn movement, sprinting, switching weapons, and taking down street suspects.',
    spawnHint: 'Osu Oxford St Patrol Zone',
    steps: [
      {
        id: 'move',
        title: 'Move Your Officer',
        desktopHint: 'Use W A S D keys to walk around the street and drag mouse to look.',
        touchHint: 'Drag the bottom-left joystick to walk and swipe screen to look around.',
      },
      {
        id: 'sprint',
        title: 'Sprint or Jump',
        desktopHint: 'Hold Shift to sprint or press Space / V to jump and dodge.',
        touchHint: 'Tap RUN to sprint fast or tap JUMP on the bottom-right.',
      },
      {
        id: 'weapon',
        title: 'Switch Weapons',
        desktopHint: 'Press 1 – 5 keys (or scroll wheel) to switch your weapon.',
        touchHint: 'Tap the Weapon button above FIRE to cycle Pistol, SMG, Shotgun & Rifle.',
      },
      {
        id: 'eliminate',
        title: 'Stop a Suspect',
        desktopHint: 'Aim the crosshair at a marked suspect and Click to open fire.',
        touchHint: 'Aim at a suspect and hold FIRE on the bottom-right to neutralize them.',
      },
    ],
  },
  {
    id: 'driving-pursuit',
    title: '2. Pursuit Driving',
    badge: 'Car & Siren School',
    summary: 'Enter or hijack cars, use pedals/steering, drift corners, and toggle police sirens.',
    spawnHint: 'Accra Police Cruiser Lot',
    steps: [
      {
        id: 'enter-car',
        title: 'Enter a Vehicle',
        desktopHint: 'Walk up to the Police Cruiser or sports car and press F to drive.',
        touchHint: 'Walk near any vehicle and tap Drive (or Hijack) on the right.',
      },
      {
        id: 'drive-fast',
        title: 'Accelerate & Steer',
        desktopHint: 'Hold W to accelerate past 25 MPH and steer with A / D.',
        touchHint: 'Hold GAS on the right and use the left steering controls past 25 MPH.',
      },
      {
        id: 'car-controls',
        title: 'Use Horn, Drift or Siren',
        desktopHint: 'Press Space to drift, H for horn, L for lights, or click Siren on the dash.',
        touchHint: 'Tap DRIFT, Horn, or the Siren / Lights controls on screen.',
      },
      {
        id: 'camera-exit',
        title: 'Switch Camera & Exit',
        desktopHint: 'Press C to switch camera angle, then press F to step back outside.',
        touchHint: 'Tap Cam on the car dashboard, then tap Exit to step out.',
      },
    ],
  },
  {
    id: 'heist-dining',
    title: '3. Buildings & Heists',
    badge: 'Bank & Restaurant',
    summary: 'Walk inside real Ghanaian restaurants to eat or relax, or breach a bank vault.',
    spawnHint: 'Bank of Ghana & Osu Jollof Plaza',
    steps: [
      {
        id: 'enter-building',
        title: 'Enter a Building',
        desktopHint: 'Stand by the glowing Bank or Restaurant door and press E.',
        touchHint: 'Walk to the glowing Bank or Restaurant door and tap Enter.',
      },
      {
        id: 'interior-action',
        title: 'Eat, Relax or Crack Vault',
        desktopHint: 'Inside a Restaurant choose Eat or Relax. Inside a Bank defeat guard & press Crack.',
        touchHint: 'Tap Eat / Relax inside a Restaurant, or defeat the guard & tap Crack inside a Bank.',
      },
      {
        id: 'exit-building',
        title: 'Return to the City',
        desktopHint: 'Walk to the exit mat or press E / click Exit Outside to leave.',
        touchHint: 'Tap Exit Outside to step back onto the streets of Accra.',
      },
    ],
  },
];

export function getTutorialConfig(mode: TutorialModeId): TutorialModeConfig {
  return TUTORIAL_MODES.find((t) => t.id === mode) ?? TUTORIAL_MODES[0];
}
