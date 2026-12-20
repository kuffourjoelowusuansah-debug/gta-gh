import * as THREE from 'three';
import { createLandmarkMesh } from './landmarks';
import type { LandmarkKind } from './landmarks';
import type { BuildingCollider, ShopType, VehicleSpec, WeaponId } from './types';
import type { WorldTextureSet } from './textures';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  headlightMeshes: THREE.Mesh[];
  headlightBeam?: THREE.Mesh;
  taillightMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  driverHead: THREE.Group;
  chassisGroup: THREE.Group;
  targetMarker?: THREE.Group;
  lockMarker?: THREE.Group;
  propeller?: THREE.Group;
  flameCone?: THREE.Mesh;
}

function createHeadlightBeamMesh(forwardZ: number, width: number, length: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -7,
    polygonOffsetUnits: -7,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.position.set(0, 0.13, forwardZ + length * 0.5);
  beam.visible = false;
  return beam;
}

export interface CharacterRig {
  group: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  headgearMat: THREE.MeshStandardMaterial;
  shadesMesh: THREE.Mesh;
  armorVest: THREE.Mesh;
  chainMesh: THREE.Group;
  backpackMesh: THREE.Group;
  beardMesh: THREE.Mesh;
  collarMesh: THREE.Mesh;
  robeSkirtMesh: THREE.Mesh;
  headgearMeshes: Record<string, THREE.Object3D>;
  hairMesh: THREE.Mesh;
  alienGroup?: THREE.Group;
  weaponGroup: THREE.Group;
  targetMarker?: THREE.Group;
  lockMarker?: THREE.Group;
  setWeapon: (weapon: WeaponId) => void;
  applyProfile: (profile: {
    shirtColor: number;
    pantsColor: number;
    accentColor: number;
    skinColor: number;
    hairColor: number;
    hasSunglasses: boolean;
    headgear: string;
    headgearColor: number;
    outfitStyle: string;
    hasChain: boolean;
    hasBackpack: boolean;
    hasBeard: boolean;
    buildScale: number;
    isAlien?: boolean;
  }) => void;
}

export function createTargetMarker(height = 2.4): THREE.Group {
  const group = new THREE.Group();
  group.position.y = height;
  group.visible = false;

  const redMat = new THREE.MeshBasicMaterial({
    color: 0xff1e38,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Glowing red inverted pointer cone
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.58, 6), redMat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.32;
  group.add(cone);

  // Red beacon ring
  const ringGeo = new THREE.RingGeometry(0.24, 0.42, 14);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, redMat);
  ring.position.y = 0.72;
  group.add(ring);

  return group;
}

export function createLockMarker(height = 0.25, radius = 0.75): THREE.Group {
  const group = new THREE.Group();
  group.position.y = height;
  group.visible = false;

  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const ringGeo = new THREE.RingGeometry(radius * 0.82, radius, 16);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, reticleMat);
  group.add(ring);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, radius * 0.4), reticleMat);
    bracket.position.set(Math.sin(angle) * radius, 0.02, Math.cos(angle) * radius);
    bracket.rotation.y = angle;
    group.add(bracket);
  }

  return group;
}

export function createContactShadowDisc(
  shadowTex: THREE.CanvasTexture,
  rx: number,
  rz: number,
  opacity = 0.52,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.112;
  mesh.renderOrder = 3;
  return mesh;
}

// Multi-part sculpted Ghanaian vehicle (Taxi, Trotro, Kantanka SUV, Coupe, GPS Interceptor)
export function createVehicleMesh(
  spec: VehicleSpec,
  shadowTex: THREE.CanvasTexture,
  isSoftwareGl: boolean,
): VehicleRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const halfL = spec.length * 0.5;
  const halfW = spec.width * 0.5;

  if (spec.isSpacecraft) {
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: spec.bodyColor,
      metalness: 0.45,
      roughness: 0.24,
      clearcoat: 0.9,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.28 });
    const goldFoilMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.2 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.35 });
    const wheels: THREE.Group[] = [];
    const frontSteerPivots: THREE.Group[] = [];
    const headlightMeshes: THREE.Mesh[] = [];
    let flameCone: THREE.Mesh | undefined;
    let propeller: THREE.Group | undefined;

    if (spec.spacecraftRole === 'rocket') {
      // Multi-stage Heavy Orbital Launch Rocket
      const baseSkirt = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.85, 2.2, 16), darkMetalMat);
      baseSkirt.position.y = 2.0;
      const coreStage = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.44, 9.2, 16), paintMat);
      coreStage.position.y = 7.7;
      coreStage.castShadow = !isSoftwareGl;
      const rollBand = new THREE.Mesh(new THREE.CylinderGeometry(1.41, 1.41, 0.95, 16), goldFoilMat);
      rollBand.position.y = 9.5;
      const interstage = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.38, 1.2, 16), darkMetalMat);
      interstage.position.y = 12.9;
      const capsule = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.32, 2.6, 16), paintMat);
      capsule.position.y = 14.8;
      const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.3, 16), goldFoilMat);
      noseCone.position.y = 17.25;
      const escapeSpike = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.5, 8), darkMetalMat);
      escapeSpike.position.y = 18.8;
      chassisGroup.add(baseSkirt, coreStage, rollBand, interstage, capsule, noseCone, escapeSpike);

      // 4 Stabilizer Fins + Booster Bells
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 1.35), goldFoilMat);
        fin.position.set(Math.sin(a) * 1.9, 2.3, Math.cos(a) * 1.9);
        fin.rotation.y = a;
        const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 12, 1, true), darkMetalMat);
        nozzle.position.set(Math.sin(a) * 0.72, 0.65, Math.cos(a) * 0.72);
        chassisGroup.add(fin, nozzle);
      }
      // Center Engine Bell + Ignition Flame Cone
      const centerBell = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.2, 14), darkMetalMat);
      centerBell.position.y = 0.65;
      chassisGroup.add(centerBell);

      const flameGeo = new THREE.ConeGeometry(1.25, 6.5, 12);
      flameGeo.rotateX(Math.PI);
      flameCone = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfb923c,
          transparent: true,
          opacity: 0.92,
        }),
      );
      flameCone.position.y = -3.0;
      flameCone.visible = false;
      chassisGroup.add(flameCone);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.5 }),
      );
      beacon.position.set(0, 14.8, 1.22);
      chassisGroup.add(beacon);
      headlightMeshes.push(beacon);
    } else if (spec.spacecraftRole === 'ufo') {
      // Xenon Alien Flying Saucer
      const saucerDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.95, 0.68, 24), paintMat);
      saucerDisc.position.y = 1.05;
      const lowerHull = new THREE.Mesh(new THREE.ConeGeometry(2.85, 0.65, 24), darkMetalMat);
      lowerHull.rotation.x = Math.PI;
      lowerHull.position.y = 0.42;
      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.9, 0.14, 10, 28),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.4 }),
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = 0.78;
      const glassDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshPhysicalMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.48,
          clearcoat: 1.0,
          depthWrite: false,
        }),
      );
      glassDome.position.y = 1.34;
      chassisGroup.add(saucerDisc, lowerHull, glowRing, glassDome);

      propeller = new THREE.Group();
      propeller.position.y = 0.4;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xc084fc, emissiveIntensity: 2.4 }),
        );
        orb.position.set(Math.sin(a) * 2.15, 0.18, Math.cos(a) * 2.15);
        propeller.add(orb);
      }
      chassisGroup.add(propeller);

      const beamLamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.18, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.8 }),
      );
      beamLamp.position.set(0, 1.0, 2.85);
      chassisGroup.add(beamLamp);
      headlightMeshes.push(beamLamp);
    } else {
      // 6-Wheeled NASA Gold-Foil Lunar Rover
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 3.25), paintMat);
      deck.position.y = 0.68;
      const foilCore = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 1.55), goldFoilMat);
      foilCore.position.set(0, 1.02, -0.55);
      const rollBar = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.06, 8, 14, Math.PI), darkMetalMat);
      rollBar.position.set(0, 0.85, 0.35);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.25, 14), paintMat);
      dish.rotation.x = Math.PI * 0.72;
      dish.position.set(0.45, 1.65, -0.95);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 8), darkMetalMat);
      mast.position.set(-0.42, 1.32, 0.95);
      const camHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.24), paintMat);
      camHead.position.set(-0.42, 1.82, 0.98);
      chassisGroup.add(deck, foilCore, rollBar, dish, mast, camHead);

      const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
      wheelGeo.rotateZ(Math.PI / 2);
      for (const wz of [1.25, 0, -1.25]) {
        for (const wx of [-1.02, 1.02]) {
          const steerPivot = new THREE.Group();
          steerPivot.position.set(wx, 0.36, wz);
          const spin = new THREE.Group();
          spin.add(
            new THREE.Mesh(wheelGeo, tireMat),
            new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.65), goldFoilMat),
          );
          steerPivot.add(spin);
          root.add(steerPivot);
          wheels.push(spin);
          if (wz > 0.5) frontSteerPivots.push(steerPivot);
        }
      }
      for (const hx of [-0.52, 0.52]) {
        const hl = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.12, 0.12),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7ed, emissiveIntensity: 2.5 }),
        );
        hl.position.set(hx, 0.78, 1.65);
        chassisGroup.add(hl);
        headlightMeshes.push(hl);
      }
    }

    const driverHead = new THREE.Group();
    const astronautSuit = new THREE.MeshStandardMaterial({ color: spec.spacecraftRole === 'ufo' ? 0x4ade80 : 0xf8fafc, roughness: 0.45 });
    const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.24), astronautSuit);
    const dHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: spec.spacecraftRole === 'ufo' ? 0x4ade80 : 0xf59e0b, metalness: 0.6, roughness: 0.2 }),
    );
    dHead.position.y = 0.32;
    driverHead.add(dTorso, dHead);
    driverHead.position.set(0, spec.spacecraftRole === 'rocket' ? 14.5 : spec.spacecraftRole === 'ufo' ? 1.48 : 0.95, 0.15);
    chassisGroup.add(driverHead);
    if (spec.spacecraftRole === 'rocket') driverHead.visible = false;

    const taillightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
    root.add(createContactShadowDisc(shadowTex, spec.width * 0.55, spec.length * 0.55, 0.48));
    const targetMarker = createTargetMarker(spec.height + 1.1);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.3, Math.max(spec.width, spec.length) * 0.48);
    root.add(lockMarker);

    return {
      group: root,
      wheels,
      frontSteerPivots,
      headlightMeshes,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      propeller,
      flameCone,
    };
  }

  if (spec.isMotorcycle) {
    const wheelRadius = 0.33;
    const groundClearance = 0.16;
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.18, metalness: 0.85 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.55, metalness: 0.35 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.12 });
    const leatherSeatMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 });
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: spec.bodyColor,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.95,
    });

    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.46), darkTrimMat);
    engineBlock.position.set(0, groundClearance + 0.24, -0.05);
    chassisGroup.add(engineBlock);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.65), paintMat);
    tank.position.set(0, groundClearance + 0.52, 0.18);
    tank.rotation.x = -0.08;
    chassisGroup.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.56), leatherSeatMat);
    seat.position.set(0, groundClearance + 0.48, -0.32);
    chassisGroup.add(seat);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.42), paintMat);
    tail.position.set(0, groundClearance + 0.5, -0.66);
    chassisGroup.add(tail);

    const bars = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.06), darkTrimMat);
    bars.position.set(0, groundClearance + 0.72, 0.44);
    chassisGroup.add(bars);

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff7ed,
      emissiveIntensity: 2.4,
      roughness: 0.1,
    });
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, groundClearance + 0.62, halfL * 0.72 + 0.15);
    chassisGroup.add(hl);
    const headlightMeshes: THREE.Mesh[] = [hl];

    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0xff1e42,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), taillightMat);
    tailLamp.position.set(0, groundClearance + 0.5, -halfL * 0.72 - 0.15);
    chassisGroup.add(tailLamp);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.88, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, groundClearance + 0.18, -0.35);
    chassisGroup.add(exhaust);

    const driverHead = new THREE.Group();
    const dSkin = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.65 });
    const dShirt = new THREE.MeshStandardMaterial({
      color: spec.isPolice ? 0x1e3a8a : spec.bodyColor,
      roughness: 0.75,
    });
    const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.22), dShirt);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), dSkin);
    dHead.position.y = 0.32;
    const dHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }),
    );
    dHelmet.position.y = 0.34;
    driverHead.add(dTorso, dHead, dHelmet);
    driverHead.position.set(0, groundClearance + 0.64, -0.16);
    driverHead.rotation.x = 0.16;
    chassisGroup.add(driverHead);

    const wheels: THREE.Group[] = [];
    const frontSteerPivots: THREE.Group[] = [];

    const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.14, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.66, wheelRadius * 0.66, 0.15, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.15, 0.03, wheelRadius * 1.15);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, wheelRadius, halfL * 0.72);
    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.58, 6), chromeMat);
    forkL.position.set(-0.11, 0.18, -0.04);
    forkL.rotation.x = -0.22;
    const forkR = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.58, 6), chromeMat);
    forkR.position.set(0.11, 0.18, -0.04);
    forkR.rotation.x = -0.22;
    frontPivot.add(forkL, forkR);

    const frontWheelSpin = new THREE.Group();
    frontWheelSpin.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, darkTrimMat));
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      frontWheelSpin.add(spoke);
    }
    frontPivot.add(frontWheelSpin);
    root.add(frontPivot);
    wheels.push(frontWheelSpin);
    frontSteerPivots.push(frontPivot);

    const rearWheelSpin = new THREE.Group();
    rearWheelSpin.position.set(0, wheelRadius, -halfL * 0.72);
    rearWheelSpin.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, darkTrimMat));
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      rearWheelSpin.add(spoke);
    }
    root.add(rearWheelSpin);
    wheels.push(rearWheelSpin);

    root.add(createContactShadowDisc(shadowTex, 0.44, halfL * 0.88, 0.54));
    const headlightBeam = createHeadlightBeamMesh(halfL * 0.85, 1.9, 6.2);
    root.add(headlightBeam);

    const targetMarker = createTargetMarker(2.2);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.24, 0.78);
    root.add(lockMarker);

    return {
      group: root,
      wheels,
      frontSteerPivots,
      headlightMeshes,
      headlightBeam,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      propeller: undefined,
    };
  }

  if (spec.isAircraft) {
    const isJet = spec.kind === 'jetliner';
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      metalness: 0.25,
      roughness: 0.32,
      clearcoat: 0.85,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      metalness: 0.45,
      roughness: 0.35,
    });
    const ghanaGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.65,
      roughness: 0.28,
    });
    const ghanaGreenMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      metalness: 0.35,
      roughness: 0.4,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.2,
      roughness: 0.06,
      transparent: true,
      opacity: 0.78,
      clearcoat: 1.0,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.15 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 });
    const propMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 });

    const wheels: THREE.Group[] = [];
    const frontSteerPivots: THREE.Group[] = [];
    const headlightMeshes: THREE.Mesh[] = [];
    let propHub: THREE.Group | undefined;

    if (isJet) {
      // Twin-Engine Black Star Skybus Passenger Jetliner
      const fuselageGeo = new THREE.CylinderGeometry(1.08, 0.82, 9.6, 16);
      fuselageGeo.rotateX(Math.PI / 2);
      const fuselage = new THREE.Mesh(fuselageGeo, paintMat);
      fuselage.position.set(0, 1.85, 0);
      chassisGroup.add(fuselage);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.18, 8.8), accentMat);
      stripe.position.set(0, 1.72, 0.1);
      const goldBand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 8.6), ghanaGoldMat);
      goldBand.position.set(0, 1.56, 0.1);
      chassisGroup.add(stripe, goldBand);

      // Passenger cabin windows along both flanks
      const winGeo = new THREE.BoxGeometry(2.22, 0.2, 0.35);
      for (let wz = -2.8; wz <= 2.4; wz += 0.72) {
        const winStrip = new THREE.Mesh(winGeo, canopyMat);
        winStrip.position.set(0, 2.02, wz);
        chassisGroup.add(winStrip);
      }

      // Aerodynamic Nose Cone & Flight Deck Windshield
      const noseGeo = new THREE.ConeGeometry(1.08, 2.1, 16);
      noseGeo.rotateX(Math.PI / 2);
      const nose = new THREE.Mesh(noseGeo, paintMat);
      nose.position.set(0, 1.82, 5.8);
      const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.48, 0.95), canopyMat);
      cockpitGlass.position.set(0, 2.28, 4.45);
      cockpitGlass.rotation.x = 0.28;
      chassisGroup.add(nose, cockpitGlass);

      // Swept Main Wings
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 2.05), paintMat);
        wing.position.set(side * 3.1, 1.48, 0.25);
        wing.rotation.y = side * -0.22;
        const wingTip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 1.15), accentMat);
        wingTip.position.set(side * 5.85, 1.75, -0.35);
        wingTip.rotation.z = side * -0.22;
        chassisGroup.add(wing, wingTip);

        // Wing-mounted Turbofan Engine Nacelles
        const nacelleGeo = new THREE.CylinderGeometry(0.46, 0.42, 1.65, 12);
        nacelleGeo.rotateX(Math.PI / 2);
        const nacelle = new THREE.Mesh(nacelleGeo, accentMat);
        nacelle.position.set(side * 2.4, 1.05, 0.9);
        const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 12), chromeMat);
        intake.rotateX(Math.PI / 2);
        intake.position.set(side * 2.4, 1.05, 1.7);
        chassisGroup.add(nacelle, intake);
      }

      // Vertical Tail Fin with Ghanaian Stripes & Horizontal Stabilizers
      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 1.9), accentMat);
      tailFin.position.set(0, 3.15, -4.1);
      tailFin.rotation.x = -0.25;
      const tailGold = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 1.8), ghanaGoldMat);
      tailGold.position.set(0, 3.15, -4.1);
      tailGold.rotation.x = -0.25;
      const tailGreen = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 1.7), ghanaGreenMat);
      tailGreen.position.set(0, 2.6, -4.0);
      tailGreen.rotation.x = -0.25;
      const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 1.15), paintMat);
      hStab.position.set(0, 2.05, -4.35);
      chassisGroup.add(tailFin, tailGold, tailGreen, hStab);

      // Navigation & Landing Lights
      const navRed = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 }),
      );
      navRed.position.set(-5.85, 1.95, -0.35);
      const navGreen = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 2.5 }),
      );
      navGreen.position.set(5.85, 1.95, -0.35);
      const landingLight = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.8 }),
      );
      landingLight.rotateX(Math.PI / 2);
      landingLight.position.set(0, 1.05, 4.9);
      chassisGroup.add(navRed, navGreen, landingLight);
      headlightMeshes.push(landingLight);

      // Tricycle Landing Gear
      const nosePivot = new THREE.Group();
      nosePivot.position.set(0, 0.34, 3.8);
      const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), chromeMat);
      noseStrut.position.y = 0.45;
      nosePivot.add(noseStrut);
      const noseWheel = new THREE.Group();
      const nwMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10), tireMat);
      nwMesh.rotateZ(Math.PI / 2);
      noseWheel.add(nwMesh);
      nosePivot.add(noseWheel);
      root.add(nosePivot);
      wheels.push(noseWheel);
      frontSteerPivots.push(nosePivot);

      const mainWheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.2, 10);
      mainWheelGeo.rotateZ(Math.PI / 2);
      for (const side of [-1, 1]) {
        const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 6), chromeMat);
        mainStrut.position.set(side * 1.9, 0.88, -0.1);
        chassisGroup.add(mainStrut);
        const mwGroup = new THREE.Group();
        mwGroup.position.set(side * 1.9, 0.36, -0.1);
        mwGroup.add(new THREE.Mesh(mainWheelGeo, tireMat));
        root.add(mwGroup);
        wheels.push(mwGroup);
      }
    } else {
      // Propeller Skyhawk Aircraft
      const fuselageGeo = new THREE.CylinderGeometry(0.72, 0.45, 6.8, 12);
      fuselageGeo.rotateX(Math.PI / 2);
      const fuselage = new THREE.Mesh(fuselageGeo, paintMat);
      fuselage.position.set(0, 1.25, 0);
      chassisGroup.add(fuselage);

      const noseGeo = new THREE.ConeGeometry(0.72, 1.2, 12);
      noseGeo.rotateX(Math.PI / 2);
      const nose = new THREE.Mesh(noseGeo, accentMat);
      nose.position.set(0, 1.25, 3.8);
      chassisGroup.add(nose);

      const canopyGeo = new THREE.SphereGeometry(0.65, 12, 10);
      canopyGeo.scale(0.85, 0.7, 1.6);
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.set(0, 1.72, 1.1);
      chassisGroup.add(canopy);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 1.4), paintMat);
      wing.position.set(0, 1.35, 0.4);
      chassisGroup.add(wing);

      const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 1.42), ghanaGoldMat);
      tipL.position.set(-4.2, 1.35, 0.4);
      const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 1.42), ghanaGoldMat);
      tipR.position.set(4.2, 1.35, 0.4);
      chassisGroup.add(tipL, tipR);

      const finShape = new THREE.Shape();
      finShape.moveTo(0, 0);
      finShape.lineTo(-1.2, 0);
      finShape.lineTo(-0.8, 1.45);
      finShape.lineTo(-0.1, 1.45);
      finShape.closePath();
      const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.08, bevelEnabled: false });
      finGeo.translate(0, 0, -0.04);
      finGeo.rotateY(Math.PI / 2);
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(0, 1.5, -2.6);
      chassisGroup.add(fin);

      const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.75), accentMat);
      hStab.position.set(0, 1.42, -3.1);
      chassisGroup.add(hStab);

      propHub = new THREE.Group();
      propHub.position.set(0, 1.25, 4.45);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 8), ghanaGoldMat);
      spinner.rotateX(Math.PI / 2);
      propHub.add(spinner);

      const bladeGeo = new THREE.BoxGeometry(0.12, 1.6, 0.02);
      const blade1 = new THREE.Mesh(bladeGeo, propMat);
      const blade2 = new THREE.Mesh(bladeGeo, propMat);
      blade2.rotation.z = Math.PI / 3;
      const blade3 = new THREE.Mesh(bladeGeo, propMat);
      blade3.rotation.z = (Math.PI * 2) / 3;
      propHub.add(blade1, blade2, blade3);
      chassisGroup.add(propHub);

      const nosePivot = new THREE.Group();
      nosePivot.position.set(0, 0.32, 2.6);
      const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), chromeMat);
      noseStrut.position.y = 0.35;
      nosePivot.add(noseStrut);
      const noseWheel = new THREE.Group();
      const nwMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), tireMat);
      nwMesh.rotateZ(Math.PI / 2);
      noseWheel.add(nwMesh);
      nosePivot.add(noseWheel);
      root.add(nosePivot);
      wheels.push(noseWheel);
      frontSteerPivots.push(nosePivot);

      const mainWheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.14, 10);
      mainWheelGeo.rotateZ(Math.PI / 2);
      for (const side of [-1, 1]) {
        const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), chromeMat);
        mainStrut.position.set(side * 1.5, 0.75, 0.2);
        mainStrut.rotation.z = side * -0.12;
        chassisGroup.add(mainStrut);

        const mwGroup = new THREE.Group();
        mwGroup.position.set(side * 1.6, 0.3, 0.2);
        const mwMesh = new THREE.Mesh(mainWheelGeo, tireMat);
        mwGroup.add(mwMesh);
        root.add(mwGroup);
        wheels.push(mwGroup);
      }

      const navRed = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 }),
      );
      navRed.position.set(-4.3, 1.35, 0.4);
      const navGreen = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 2.5 }),
      );
      navGreen.position.set(4.3, 1.35, 0.4);
      chassisGroup.add(navRed, navGreen);

      const landingLightMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 2.8,
      });
      const landingLight = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 8), landingLightMat);
      landingLight.rotateX(Math.PI / 2);
      landingLight.position.set(0, 0.6, 2.9);
      chassisGroup.add(landingLight);
      headlightMeshes.push(landingLight);
    }

    const taillightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.5 });

    // Pilot
    const driverHead = new THREE.Group();
    const dSkin = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.65 });
    const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.24), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), dSkin);
    dHead.position.y = 0.32;
    const aviatorHeadset = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: 0x18181b }));
    aviatorHeadset.position.y = 0.34;
    driverHead.add(dTorso, dHead, aviatorHeadset);
    driverHead.position.set(0, isJet ? 2.15 : 1.25, isJet ? 4.35 : 1.1);
    chassisGroup.add(driverHead);

    root.add(createContactShadowDisc(shadowTex, isJet ? 3.0 : 1.8, isJet ? 4.8 : 3.2, 0.45));
    const targetMarker = createTargetMarker(isJet ? 4.1 : 2.8);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.35, isJet ? 2.2 : 1.4);
    root.add(lockMarker);

    return {
      group: root,
      wheels,
      frontSteerPivots,
      headlightMeshes,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      propeller: propHub,
    };
  }

  if (spec.isWatercraft) {
    const isShip = spec.kind === 'ship';
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: spec.bodyColor,
      metalness: 0.2,
      roughness: 0.3,
      clearcoat: 0.85,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      metalness: 0.35,
      roughness: 0.4,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.78 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      metalness: 0.15,
      roughness: 0.08,
      transparent: true,
      opacity: 0.72,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 });

    const headlightMeshes: THREE.Mesh[] = [];
    let propeller: THREE.Group | undefined;

    if (isShip) {
      // Multi-Deck Black Star Ferry & Harbour Ship
      const hull = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 1.35, spec.length * 0.82), paintMat);
      hull.position.set(0, 0.55, -0.35);
      const bowCone = new THREE.Mesh(new THREE.ConeGeometry(spec.width * 0.52, 2.3, 4), paintMat);
      bowCone.rotation.y = Math.PI / 4;
      bowCone.rotation.x = Math.PI / 2;
      bowCone.scale.set(1.0, 1.0, 0.7);
      bowCone.position.set(0, 0.58, spec.length * 0.42);
      const waterlineBand = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.06, 0.28, spec.length * 0.84), darkTrimMat);
      waterlineBand.position.set(0, 0.18, -0.35);
      const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.88, 0.16, spec.length * 0.78), deckMat);
      mainDeck.position.set(0, 1.28, -0.35);
      chassisGroup.add(hull, bowCone, waterlineBand, mainDeck);

      // Passenger Superstructure & Captain Bridge
      const lowerCabin = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.72, 1.15, spec.length * 0.48), accentMat);
      lowerCabin.position.set(0, 1.92, -0.9);
      const cabinWindows = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.75, 0.36, spec.length * 0.42), glassMat);
      cabinWindows.position.set(0, 2.02, -0.9);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.62, 0.95, 2.4), accentMat);
      bridge.position.set(0, 2.95, 0.45);
      const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.65, 0.4, 2.1), glassMat);
      bridgeGlass.position.set(0, 3.05, 0.58);
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.35, 10), paintMat);
      funnel.position.set(0, 3.2, -1.7);
      const funnelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.26, 10), goldMat);
      funnelBand.position.set(0, 3.55, -1.7);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6), goldMat);
      mast.position.set(0, 4.1, 0.4);
      chassisGroup.add(lowerCabin, cabinWindows, bridge, bridgeGlass, funnel, funnelBand, mast);

      const searchLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.22, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7ed, emissiveIntensity: 2.5 }),
      );
      searchLight.position.set(0, 3.55, 1.65);
      chassisGroup.add(searchLight);
      headlightMeshes.push(searchLight);
    } else {
      // Sleek Volta Speedboat
      const hull = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.92, 0.72, spec.length * 0.74), paintMat);
      hull.position.set(0, 0.38, -0.45);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(spec.width * 0.5, 1.8, 4), paintMat);
      bow.rotation.y = Math.PI / 4;
      bow.rotation.x = Math.PI / 2;
      bow.scale.set(1.0, 1.0, 0.55);
      bow.position.set(0, 0.42, spec.length * 0.36);
      const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.2, spec.length * 0.76), accentMat);
      sideStripe.position.set(0, 0.55, -0.45);
      const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.76, 0.14, spec.length * 0.62), deckMat);
      deckFloor.position.set(0, 0.68, -0.5);
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.78, 0.48, 0.12), glassMat);
      windshield.position.set(0, 1.02, 0.65);
      windshield.rotation.x = -0.42;
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.55), darkTrimMat);
      helm.position.set(0, 0.92, 0.28);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 0.65), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 }));
      seat.position.set(0, 0.88, -1.05);
      const motor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.65, 0.52), darkTrimMat);
      motor.position.set(0, 0.72, -halfL - 0.1);
      chassisGroup.add(hull, bow, sideStripe, deckFloor, windshield, helm, seat, motor);

      propeller = new THREE.Group();
      propeller.position.set(0, 0.2, -halfL - 0.36);
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.04), goldMat);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.04), goldMat);
      propeller.add(p1, p2);
      chassisGroup.add(propeller);

      const bowLamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.12, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7ed, emissiveIntensity: 2.4 }),
      );
      bowLamp.position.set(0, 0.78, halfL * 0.55);
      chassisGroup.add(bowLamp);
      headlightMeshes.push(bowLamp);
    }

    const taillightMat = new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 1.4 });
    const driverHead = new THREE.Group();
    const dSkin = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.65 });
    const dTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.24), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), dSkin);
    dHead.position.y = 0.32;
    driverHead.add(dTorso, dHead);
    driverHead.position.set(0, isShip ? 2.85 : 1.12, isShip ? 0.85 : -0.32);
    chassisGroup.add(driverHead);

    const targetMarker = createTargetMarker(isShip ? 4.4 : 2.3);
    root.add(targetMarker);
    const lockMarker = createLockMarker(0.55, spec.width * 0.75);
    root.add(lockMarker);

    return {
      group: root,
      wheels: [],
      frontSteerPivots: [],
      headlightMeshes,
      taillightMat,
      paintMat,
      driverHead,
      chassisGroup,
      targetMarker,
      lockMarker,
      propeller,
    };
  }

  const isSuv = spec.kind === 'cruiser';
  const isTrotro = spec.kind === 'trotro';
  const isTaxi = spec.kind === 'taxi';
  const isSport = spec.kind === 'banshee' || spec.kind === 'cheetah';
  const wheelRadius = isSuv ? 0.43 : isTrotro ? 0.38 : 0.34;
  const groundClearance = isSuv ? 0.34 : isTrotro ? 0.28 : 0.19;
  const hoodY = groundClearance + (isSuv ? 0.72 : isTrotro ? 0.88 : 0.54);
  const roofY = groundClearance + spec.height - 0.1;
  const trunkY = hoodY + (isSuv || isTrotro ? 0.45 : 0.1);

  const profile = new THREE.Shape();
  if (isTrotro) {
    profile.moveTo(-halfL + 0.1, groundClearance);
    profile.lineTo(halfL - 0.1, groundClearance);
    profile.lineTo(halfL + 0.02, groundClearance + 0.35);
    profile.lineTo(halfL - 0.08, hoodY);
    profile.lineTo(halfL * 0.58, roofY);
    profile.lineTo(-halfL * 0.94, roofY);
    profile.lineTo(-halfL + 0.02, groundClearance + 0.2);
    profile.closePath();
  } else {
    profile.moveTo(-halfL + 0.12, groundClearance);
    profile.lineTo(halfL - 0.12, groundClearance);
    profile.lineTo(halfL + 0.04, groundClearance + 0.22);
    profile.lineTo(halfL - 0.16, hoodY - 0.02);
    profile.quadraticCurveTo(halfL * 0.55, hoodY + 0.08, halfL * 0.26, hoodY + 0.1);
    profile.lineTo(halfL * 0.01, roofY);
    profile.lineTo(-halfL * (isSuv ? 0.74 : 0.46), roofY);
    profile.lineTo(-halfL * 0.88, trunkY);
    profile.lineTo(-halfL, trunkY - 0.14);
    profile.lineTo(-halfL + 0.04, groundClearance + 0.18);
    profile.closePath();
  }

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: spec.width - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -(spec.width - 0.2) * 0.5);
  bodyGeo.rotateY(-Math.PI / 2);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    metalness: isTrotro ? 0.25 : 0.68,
    roughness: isTrotro ? 0.42 : 0.22,
    clearcoat: isTrotro ? 0.3 : 0.95,
    clearcoatRoughness: 0.08,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = !isSoftwareGl;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.62,
    metalness: 0.28,
  });
  const matteRubberMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.84,
    metalness: 0.08,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.12,
  });

  if (isTaxi) {
    const blackCabin = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width - 0.16, roofY - hoodY + 0.14, spec.length * 0.48),
      matteRubberMat,
    );
    blackCabin.position.set(0, (roofY + hoodY) * 0.5, -0.1);
    chassisGroup.add(blackCabin);

    const blackDoorBand = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width - 0.04, 0.34, spec.length * 0.44),
      matteRubberMat,
    );
    blackDoorBand.position.set(0, groundClearance + 0.36, -0.05);
    chassisGroup.add(blackDoorBand);

    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.18, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 }),
    );
    taxiSign.position.set(0, roofY + 0.14, 0.05);
    chassisGroup.add(taxiSign);
  } else if (isTrotro) {
    const redStripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width - 0.02, 0.16, spec.length * 0.92),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
    );
    redStripe.position.set(0, hoodY - 0.1, 0);
    const goldStripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width - 0.01, 0.12, spec.length * 0.92),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
    );
    goldStripe.position.set(0, hoodY - 0.24, 0);
    const greenStripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width - 0.02, 0.12, spec.length * 0.92),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }),
    );
    greenStripe.position.set(0, hoodY - 0.36, 0);
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.78, 0.14, spec.length * 0.62),
      darkTrimMat,
    );
    rack.position.set(0, roofY + 0.12, -0.2);
    chassisGroup.add(redStripe, goldStripe, greenStripe, rack);
  } else {
    const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.46, 0.07, halfL * 0.62), paintMat);
    hoodBulge.position.set(0, hoodY + 0.04, halfL * 0.55);
    hoodBulge.rotation.x = 0.07;
    chassisGroup.add(hoodBulge);
  }

  for (const sx of [-halfW + 0.02, halfW - 0.02]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, spec.length * 0.46), darkTrimMat);
    skirt.position.set(sx, groundClearance + 0.04, 0);
    chassisGroup.add(skirt);

    for (const wz of [halfL * 0.62, -halfL * 0.62]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(wheelRadius + 0.09, 0.055, 8, 12, Math.PI),
        isSuv || isTrotro ? matteRubberMat : paintMat,
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(sx, wheelRadius, wz);
      chassisGroup.add(arch);
    }
  }

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2a3a,
    metalness: 0.1,
    roughness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });

  if (isTrotro) {
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width - 0.24, 0.62, 0.1),
      glassMat,
    );
    windshield.position.set(0, hoodY + 0.38, halfL * 0.72);
    windshield.rotation.x = -0.26;
    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width - 0.06, 0.54, spec.length * 0.72),
      glassMat,
    );
    sideGlass.position.set(0, hoodY + 0.36, -0.15);
    chassisGroup.add(windshield, sideGlass);
  } else {
    const glassShape = new THREE.Shape();
    glassShape.moveTo(halfL * 0.24, hoodY + 0.02);
    glassShape.lineTo(halfL * 0.0, roofY - 0.03);
    glassShape.lineTo(-halfL * (isSuv ? 0.7 : 0.44), roofY - 0.03);
    glassShape.lineTo(-halfL * 0.82, trunkY + 0.01);
    glassShape.lineTo(-halfL * 0.78, hoodY + 0.02);
    glassShape.closePath();

    const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
      depth: spec.width - 0.26,
      bevelEnabled: false,
    });
    glassGeo.translate(0, 0, -(spec.width - 0.26) * 0.5);
    glassGeo.rotateY(-Math.PI / 2);
    const cabinGlass = new THREE.Mesh(glassGeo, glassMat);
    chassisGroup.add(cabinGlass);
  }

  // Cabin interior visible through the glass: seats, dashboard and steering wheel
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
  const seatMat = new THREE.MeshStandardMaterial({ color: isSport ? 0x7f1d1d : 0x292524, roughness: 0.8 });
  const driverZ = isTrotro ? halfL * 0.45 : 0.05;
  const seatY = hoodY - 0.18;
  const dash = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.36, 0.16, 0.32), interiorMat);
  dash.position.set(0, hoodY + 0.02, driverZ + (isTrotro ? 0.75 : halfL * 0.22));
  chassisGroup.add(dash);
  for (const sx of [-0.38, 0.38]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), seatMat);
    seatBase.position.set(sx, seatY, driverZ);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.12), seatMat);
    seatBack.position.set(sx, seatY + 0.34, driverZ - 0.27);
    seatBack.rotation.x = -0.18;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.1), seatMat);
    headrest.position.set(sx, seatY + 0.74, driverZ - 0.33);
    chassisGroup.add(seatBase, seatBack, headrest);
  }
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 18), interiorMat);
  steering.position.set(-0.38, hoodY + 0.08, driverZ + 0.38);
  steering.rotation.x = -0.45;
  chassisGroup.add(steering);

  // Driver: a seated person with hands on the wheel (shown only when the car is occupied)
  const driverHead = new THREE.Group();
  const driverSkinTones = [0x3b2219, 0x5c3a24, 0x7d4a2b, 0xa0673f, 0xc68642, 0xe0ac69, 0xf1c27d, 0xffdbac];
  const driverSkin = new THREE.MeshStandardMaterial({
    color: driverSkinTones[Math.floor(Math.random() * driverSkinTones.length)],
    roughness: 0.6,
  });
  const driverShirt = new THREE.MeshStandardMaterial({
    color: spec.isPolice ? 0x1e3a8a : [0xf5f5f4, 0x1e3a8a, 0x6b7280, 0x111827, 0x7f1d1d, 0x93c5fd][Math.floor(Math.random() * 6)],
    roughness: 0.75,
  });
  const driverHair = new THREE.MeshStandardMaterial({ color: [0x0b0b0b, 0x2b1a10, 0x4a2f1b, 0x9ca3af][Math.floor(Math.random() * 4)], roughness: 0.8 });
  const dTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.48, 10), driverShirt);
  dTorso.scale.set(1, 1, 0.62);
  dTorso.position.y = 0.06;
  dTorso.rotation.x = -0.12;
  const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), driverSkin);
  dNeck.position.y = 0.33;
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), driverSkin);
  dHead.scale.set(0.92, 1.1, 1.0);
  dHead.position.y = 0.46;
  const dHairCap = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), driverHair);
  dHairCap.position.set(0, 0.48, -0.012);
  driverHead.add(dTorso, dNeck, dHead, dHairCap);
  for (const side of [-1, 1]) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.28, 8), driverShirt);
    upper.position.set(side * 0.2, 0.14, 0.1);
    upper.rotation.x = -0.9;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.26, 8), driverSkin);
    fore.position.set(side * 0.13, 0.08, 0.3);
    fore.rotation.set(-1.45, 0, side * 0.35);
    driverHead.add(upper, fore);
  }
  driverHead.position.set(-0.38, seatY + 0.28, driverZ);
  chassisGroup.add(driverHead);

  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.56, 0.22, 0.12), matteRubberMat);
  grilleRecess.position.set(0, groundClearance + 0.24, halfL - 0.02);
  const grilleChrome = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.6, 0.04, 0.13), chromeMat);
  grilleChrome.position.set(0, groundClearance + 0.36, halfL - 0.01);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.09, 0.44), darkTrimMat);
  splitter.position.set(0, groundClearance + 0.02, halfL - 0.08);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.4 });
  const plateTextMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
  for (const end of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.03), plateMat);
    plate.position.set(0, groundClearance + (end > 0 ? 0.14 : 0.3), end * (halfL + 0.03));
    const plateText = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.045, 0.035), plateTextMat);
    plateText.position.copy(plate.position);
    chassisGroup.add(plate, plateText);
  }
  chassisGroup.add(grilleRecess, grilleChrome, splitter);

  // Door shut-lines, B-pillars and chrome door handles along both flanks
  if (!isTrotro) {
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
    const doorFront = halfL * 0.28;
    const doorMid = -halfL * 0.12;
    const doorRear = -halfL * 0.5;
    for (const side of [-1, 1]) {
      const sx = side * (halfW + 0.005);
      const doorEdges = isSport ? [doorFront, doorMid - 0.15] : [doorFront, doorMid, doorRear];
      for (const ez of doorEdges) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, hoodY - groundClearance - 0.12, 0.018), seamMat);
        seam.position.set(sx, (hoodY + groundClearance) * 0.5 + 0.02, ez);
        chassisGroup.add(seam);
      }
      const handleZs = isSport ? [doorFront - 0.35] : [doorFront - 0.35, doorMid - 0.35];
      for (const hz of handleZs) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.18), chromeMat);
        handle.position.set(side * (halfW + 0.02), hoodY - 0.12, hz);
        chassisGroup.add(handle);
      }
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.03, roofY - hoodY - 0.05, 0.1), matteRubberMat);
      pillar.position.set(side * (halfW - 0.12), (roofY + hoodY) * 0.5, doorMid);
      chassisGroup.add(pillar);
    }
  }

  if (isSport) {
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.94, 0.055, 0.32), darkTrimMat);
    wingBlade.position.set(0, trunkY + 0.22, -halfL + 0.26);
    chassisGroup.add(wingBlade);
    for (const sx of [-0.54, 0.54]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.18), darkTrimMat);
      strut.position.set(sx, trunkY + 0.11, -halfL + 0.26);
      chassisGroup.add(strut);
    }
  } else if (isSuv) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.72, 0.07, spec.length * 0.48), darkTrimMat);
    rack.position.set(0, roofY + 0.06, -0.2);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12), matteRubberMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, trunkY - 0.04, -halfL - 0.1);
    chassisGroup.add(rack, spare);
  }

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7ed,
    emissiveIntensity: 2.1,
    roughness: 0.1,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  const lampHousingMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.6, roughness: 0.25 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.4, roughness: 0.2 });
  for (const hx of [-halfW * 0.66, halfW * 0.66]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.17, 0.08), lampHousingMat);
    housing.position.set(hx, hoodY - 0.14, halfL - 0.01);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 14), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx - Math.sign(hx) * 0.06, hoodY - 0.14, halfL + 0.03);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.022, 0.03), headlightMat);
    drl.position.set(hx, hoodY - 0.205, halfL + 0.03);
    const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), amberMat);
    indicator.position.set(hx + Math.sign(hx) * 0.15, hoodY - 0.14, halfL + 0.03);
    chassisGroup.add(housing, hl, drl, indicator);
    headlightMeshes.push(hl);
  }

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff1e42,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  // Rear light clusters: red tail lamp, white reversing lamp, amber indicator, high brake light
  const reverseMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.15 });
  for (const side of [-1, 1]) {
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.24, 0.14, 0.07), taillightMat);
    cluster.position.set(side * spec.width * 0.33, trunkY - 0.14, -halfL - 0.01);
    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.075), reverseMat);
    rev.position.set(side * spec.width * 0.24, trunkY - 0.23, -halfL - 0.01);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.075), amberMat);
    ind.position.set(side * spec.width * 0.42, trunkY - 0.23, -halfL - 0.01);
    chassisGroup.add(cluster, rev, ind);
  }
  if (!isTrotro) {
    const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.04), taillightMat);
    brakeLight.position.set(0, roofY - 0.04, -halfL * (isSuv ? 0.74 : 0.46) - 0.02);
    chassisGroup.add(brakeLight);
  }

  // Side wing mirrors & chrome dual exhaust pipes
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.12), darkTrimMat);
    mirror.position.set(side * (halfW + 0.06), hoodY + 0.12, halfL * 0.18);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.24, 8), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * (halfW * 0.55), groundClearance + 0.06, -halfL - 0.05);
    chassisGroup.add(mirror, pipe);
  }

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (spec.isPolice) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.02, 0.36, spec.length * 0.44), darkTrimMat);
    stripe.position.set(0, groundClearance + 0.34, -0.05);
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.16), matteRubberMat);
    pushBar.position.set(0, groundClearance + 0.25, halfL + 0.08);
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.28), darkTrimMat);
    barBase.position.set(0, roofY + 0.05, -halfL * 0.1);
    chassisGroup.add(stripe, pushBar, barBase);

    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff1133, emissiveIntensity: 2.4 }),
    );
    sirenRed.position.set(-0.34, roofY + 0.11, -halfL * 0.1);
    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1166ff, emissiveIntensity: 2.4 }),
    );
    sirenBlue.position.set(0.34, roofY + 0.11, -halfL * 0.1);
    chassisGroup.add(sirenRed, sirenBlue);
  }

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, metalness: 0.02 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isSuv || isTrotro ? 0x9ca3af : isSport ? 0x27272a : 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.9,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.45, metalness: 0.75 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: isSport ? 0xdc2626 : 0x3f3f46, roughness: 0.5, metalness: 0.4 });
  // Tyre tread + rounded sidewalls (torus bulges) so the wheel reads as rubber, not a disc
  const tireW = isSuv ? 0.3 : 0.26;
  const tireGeo = new THREE.CylinderGeometry(wheelRadius * 0.97, wheelRadius * 0.97, tireW, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const sidewallGeo = new THREE.TorusGeometry(wheelRadius * 0.82, wheelRadius * 0.16, 8, 24);
  sidewallGeo.rotateY(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.64, wheelRadius * 0.64, tireW + 0.01, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(wheelRadius * 0.52, wheelRadius * 0.52, 0.03, 18);
  discGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wheelRadius * 0.14, wheelRadius * 0.14, 0.04, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.03, wheelRadius * 0.5, wheelRadius * 0.12);

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelOffsets: Array<[number, number, boolean]> = [
    [-halfW + 0.01, halfL * 0.62, true],
    [halfW - 0.01, halfL * 0.62, true],
    [-halfW + 0.01, -halfL * 0.62, false],
    [halfW - 0.01, -halfL * 0.62, false],
  ];

  for (const [wx, wz, isFront] of wheelOffsets) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wheelRadius, wz);
    const wheelSpinGroup = new THREE.Group();
    const outer = Math.sign(wx) || 1;
    wheelSpinGroup.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, matteRubberMat));
    for (const sw of [-1, 1]) {
      const wall = new THREE.Mesh(sidewallGeo, tireMat);
      wall.position.x = sw * tireW * 0.42;
      wheelSpinGroup.add(wall);
    }
    // Brake disc behind the spokes
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.x = outer * 0.02;
    wheelSpinGroup.add(disc);
    // Five-spoke alloy face + centre cap on the outer side
    const faceX = outer * (tireW * 0.5 + 0.005);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(faceX, Math.cos(a) * wheelRadius * 0.33, Math.sin(a) * wheelRadius * 0.33);
      spoke.rotation.x = -a;
      wheelSpinGroup.add(spoke);
    }
    const rimLip = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius * 0.62, 0.018, 6, 24), rimMat);
    rimLip.rotation.y = Math.PI / 2;
    rimLip.position.x = faceX;
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.position.x = faceX;
    wheelSpinGroup.add(rimLip, hub);
    steerPivot.add(wheelSpinGroup);
    // Brake caliper does not spin with the wheel
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.06, wheelRadius * 0.3, wheelRadius * 0.24), caliperMat);
    caliper.position.set(outer * 0.0, wheelRadius * 0.32, -wheelRadius * 0.22);
    steerPivot.add(caliper);
    root.add(steerPivot);
    wheels.push(wheelSpinGroup);
    if (isFront) frontSteerPivots.push(steerPivot);
  }

  root.add(createContactShadowDisc(shadowTex, spec.width * 0.68, spec.length * 0.58, 0.58));
  const headlightBeam = createHeadlightBeamMesh(halfL + 0.05, spec.width * 1.95, 8.6);
  root.add(headlightBeam);

  const targetMarker = createTargetMarker(spec.height + 0.95);
  root.add(targetMarker);
  const lockMarker = createLockMarker(0.24, Math.max(spec.width, spec.length) * 0.44);
  root.add(lockMarker);

  return {
    group: root,
    wheels,
    frontSteerPivots,
    headlightMeshes,
    headlightBeam,
    taillightMat,
    paintMat,
    sirenRed,
    sirenBlue,
    driverHead,
    chassisGroup,
    targetMarker,
    lockMarker,
  };
}

// Fully Articulated 3D-Designed Character with Headgear, Outfits, Gold Chains, Backpacks, Beards & Weapons
export type HairStyle = 'short' | 'buzz' | 'afro' | 'long' | 'ponytail' | 'bun' | 'bald' | 'braids';

/** Optional body & styling variation so crowds read as different real people. */
export interface CharacterLook {
  female?: boolean;
  /** Overall height multiplier (1 = ~1.78 m). */
  height?: number;
  /** Width multiplier for torso & limbs (0.9 slim .. 1.15 heavy). */
  build?: number;
  hairStyle?: HairStyle;
  shoeColor?: number;
  beltColor?: number;
  /** Skirt or dress instead of trousers (legs show skin / tights). */
  skirt?: boolean;
  longSleeves?: boolean;
  hasBeard?: boolean;
  eyeColor?: number;
}

/** Body look for a playable character profile (female shape & hairstyle). */
export function lookForProfile(p: { female?: boolean; hairStyle?: HairStyle; outfitStyle?: string }): CharacterLook {
  return {
    female: Boolean(p.female),
    hairStyle: p.hairStyle ?? (p.female ? 'long' : 'short'),
    height: p.female ? 0.95 : 1,
    longSleeves: p.outfitStyle !== 'tunic' && p.outfitStyle !== 'kente-robe',
  };
}

export function createCharacterMesh(
  shadowTex: THREE.CanvasTexture,
  shirtColor: number,
  pantsColor: number,
  skinColor = 0x6f4329,
  hairColor = 0x18181b,
  hasSunglasses = true,
  accentColor = 0xfacc15,
  look: CharacterLook = {},
): CharacterRig {
  const female = Boolean(look.female);
  const build = look.build ?? 1;
  const root = new THREE.Group();
  if (look.height && look.height !== 1) root.scale.setScalar(look.height);
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.58 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: look.shoeColor ?? 0x2b211b, roughness: 0.5 });
  const beltMat = new THREE.MeshStandardMaterial({ color: look.beltColor ?? 0x2a1d14, roughness: 0.55, metalness: 0.1 });
  const lipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinColor).lerp(new THREE.Color(female ? 0x9f1239 : 0x7f1d1d), female ? 0.5 : 0.35),
    roughness: female ? 0.35 : 0.6,
  });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: look.eyeColor ?? 0x2b1a10, roughness: 0.2 });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.25 });
  const headgearMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55, metalness: 0.2 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.28 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.18 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(female ? 0.32 : 0.35, 0.18, female ? 0.19 : 0.22), look.skirt ? shirtMat : pantsMat);
  pelvis.position.y = -0.04;
  hips.add(pelvis);
  if (female) {
    // Rounded hips & seat give a feminine hourglass silhouette
    const hipShape = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), look.skirt ? shirtMat : pantsMat);
    hipShape.scale.set(1.0 * build, 0.66, 0.6);
    hipShape.position.set(0, -0.04, -0.03);
    hipShape.castShadow = true;
    hips.add(hipShape);
  }

  const torso = new THREE.Group();
  hips.add(torso);

  // Tapered torso: broad shoulders narrowing to the waist (narrower shoulders for women)
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(female ? 0.185 : 0.235, female ? 0.142 : 0.18, 0.52, 14),
    shirtMat,
  );
  chest.scale.set(build, 1, 0.64 * (0.85 + build * 0.15));
  chest.position.y = 0.26;
  chest.castShadow = true;
  torso.add(chest);

  if (female) {
    // Bust, shaped under the shirt
    for (const side of [-1, 1]) {
      const breast = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10), shirtMat);
      breast.scale.set(1.0, 0.86, 0.78);
      breast.position.set(side * 0.068 * build, 0.335, 0.088);
      breast.castShadow = true;
      torso.add(breast);
    }
  }
  // Leather belt with a metal buckle at the waistline
  const sash = new THREE.Mesh(new THREE.BoxGeometry((female ? 0.31 : 0.37) * build, 0.045, (female ? 0.21 : 0.245) * (0.85 + build * 0.15)), beltMat);
  sash.position.y = 0.02;
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.035, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.85, roughness: 0.25 }),
  );
  buckle.position.set(0, 0.02, (female ? 0.107 : 0.125) * (0.85 + build * 0.15));
  // Shirt button placket & hem so the top reads as clothing
  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.36, 0.006),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(shirtColor).multiplyScalar(0.78), roughness: 0.8 }),
  );
  placket.position.set(0, 0.24, 0.137 * (0.85 + build * 0.15));
  placket.visible = !female;
  torso.add(placket);
  sash.visible = !look.skirt;
  buckle.visible = !look.skirt;
  torso.add(sash, buckle);
  // Shoulder caps so the arms join the torso naturally
  for (const side of [-1, 1]) {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), shirtMat);
    shoulderCap.scale.set(1.1, 0.75, 0.9);
    shoulderCap.position.set(side * (female ? 0.19 : 0.215) * build, 0.47, 0);
    torso.add(shoulderCap);
  }

  // Jacket / Hoodie raised collar
  const collarMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.042, 8, 14),
    accentMat,
  );
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.set(0, 0.5, 0);
  collarMesh.visible = false;
  torso.add(collarMesh);

  // Royal Kente / Tunic lower drape skirt
  const robeSkirtMesh = new THREE.Mesh(
    female
      ? new THREE.CylinderGeometry(0.19, 0.3, 0.62, 16, 1, true)
      : new THREE.CylinderGeometry(0.2, 0.25, 0.34, 12),
    accentMat,
  );
  robeSkirtMesh.scale.set(1.05, 1, female ? 0.78 : 0.68);
  robeSkirtMesh.position.y = female ? -0.22 : -0.08;
  if (female) (robeSkirtMesh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  robeSkirtMesh.visible = false;
  torso.add(robeSkirtMesh);

  // Gold Chain & Medallion
  const chainMesh = new THREE.Group();
  const chainRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14), goldMat);
  chainRing.rotation.x = Math.PI * 0.42;
  chainRing.position.set(0, 0.42, 0.06);
  const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), goldMat);
  medallion.scale.set(1, 1, 0.4);
  medallion.position.set(0, 0.32, 0.15);
  chainMesh.add(chainRing, medallion);
  chainMesh.visible = false;
  torso.add(chainMesh);

  // Tactical / Explorer Backpack
  const backpackMesh = new THREE.Group();
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.16), packMat);
  packBody.position.set(0, 0.28, -0.19);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.06), accentMat);
  packPocket.position.set(0, 0.2, -0.28);
  backpackMesh.add(packBody, packPocket);
  backpackMesh.visible = false;
  torso.add(backpackMesh);

  // Fitted plate carrier that follows the torso taper (and the bust on women)
  const armorVest = new THREE.Mesh(
    new THREE.CylinderGeometry(female ? 0.2 : 0.25, female ? 0.16 : 0.2, 0.4, 14),
    vestMat,
  );
  armorVest.scale.set(build, 1, 0.7 * (0.85 + build * 0.15));
  armorVest.position.y = 0.27;
  if (female) {
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 9), vestMat);
      cup.scale.set(1.0 / build, 0.86, 0.8 / (0.7 * (0.85 + build * 0.15)));
      cup.position.set((side * 0.068 * build) / build, 0.065, 0.1 / (0.7 * (0.85 + build * 0.15)));
      armorVest.add(cup);
    }
  }
  const vestStrap = new THREE.Mesh(new THREE.BoxGeometry(female ? 0.27 : 0.34, 0.035, 0.02), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }));
  vestStrap.position.set(0, -0.08, 0.135 / (0.7 * (0.85 + build * 0.15)));
  armorVest.add(vestStrap);
  armorVest.visible = false;
  torso.add(armorVest);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.52;
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(female ? 0.048 : 0.06, female ? 0.056 : 0.07, female ? 0.12 : 0.1, 10), skinMat);
  neck.position.y = 0.03;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), skinMat);
  head.scale.set(female ? 0.9 : 0.94, 1.1, 1.02);
  head.position.y = 0.15;
  head.castShadow = true;
  // Jaw / chin gives the face a real profile
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), skinMat);
  jaw.scale.set(female ? 0.92 : 1.05, 0.75, 0.95);
  jaw.position.set(0, 0.07, 0.025);
  // Face: eyes (sclera + iris), brows, nose, lips and ears
  const face = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.021 : 0.019, 10, 8), scleraMat);
    eye.scale.set(1.25, 0.8, 0.6);
    eye.position.set(side * 0.047, 0.168, 0.118);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 8, 8), irisMat);
    iris.position.set(side * 0.047, 0.168, 0.1295);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, female ? 0.008 : 0.012, 0.014), hairMat);
    brow.position.set(side * 0.048, 0.197, 0.122);
    brow.rotation.z = side * -0.08;
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.scale.set(0.42, 1.0, 0.72);
    ear.position.set(side * 0.128, 0.155, 0.0);
    face.add(eye, iris, brow, ear);
    if (female) {
      // Eyelashes, arched brows and earrings
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.007, 0.012), lashMat);
      lash.position.set(side * 0.049, 0.182, 0.125);
      lash.rotation.z = side * -0.12;
      const lashFlick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.01), lashMat);
      lashFlick.position.set(side * 0.077, 0.186, 0.118);
      lashFlick.rotation.z = side * -0.6;
      brow.position.y = 0.203;
      brow.rotation.z = side * -0.18;
      const earring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), goldMat);
      earring.position.set(side * 0.13, 0.112, 0.004);
      earring.rotation.y = Math.PI / 2;
      face.add(lash, lashFlick, earring);
    }
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(female ? 0.016 : 0.02, female ? 0.05 : 0.06, 6), skinMat);
  nose.rotation.x = -Math.PI * 0.42;
  nose.position.set(0, 0.142, 0.138);
  const nostrils = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skinMat);
  nostrils.scale.set(1.1, 0.6, 0.7);
  nostrils.position.set(0, 0.124, 0.135);
  const lips = new THREE.Mesh(
    female ? new THREE.CapsuleGeometry(0.0085, 0.036, 3, 8) : new THREE.BoxGeometry(0.052, 0.014, 0.012),
    lipMat,
  );
  if (female) {
    lips.rotation.z = Math.PI / 2;
    lips.scale.set(1, 1, 0.75);
  }
  lips.position.set(0, 0.093, 0.122);
  lips.name = 'lips';
  face.add(nose, nostrils, lips);
  // Cheekbones and chin for a more sculpted face
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
    cheek.scale.set(1, 0.7, 0.6);
    cheek.position.set(side * 0.072, 0.135, 0.095);
    face.add(cheek);
  }
  const chin = new THREE.Mesh(new THREE.SphereGeometry(female ? 0.032 : 0.04, 10, 8), skinMat);
  chin.scale.set(1.1, 0.8, 0.8);
  chin.position.set(0, 0.06, 0.1);
  face.add(chin);
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hairMesh.scale.set(0.97, 1.08, 1.04);
  hairMesh.position.set(0, 0.175, -0.018);
  // Extra hair volume for the chosen hairstyle (follows hairMesh visibility)
  const hairStyle: HairStyle = look.hairStyle ?? (female ? 'long' : 'short');
  const hairExtras = new THREE.Group();
  if (hairStyle === 'buzz') {
    hairMesh.scale.set(0.95, 1.02, 1.0);
    hairMesh.position.set(0, 0.165, -0.012);
  } else if (hairStyle === 'afro') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), hairMat);
    puff.scale.set(1.0, 0.92, 1.0);
    puff.position.set(0, 0.23, -0.03);
    hairExtras.add(puff);
  } else if (hairStyle === 'long' || hairStyle === 'braids') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.25, hairStyle === 'braids' ? 0.42 : 0.34, 0.07), hairMat);
    back.position.set(0, 0.03, -0.1);
    hairExtras.add(back);
    for (const side of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.09), hairMat);
      sideLock.position.set(side * 0.125, 0.09, -0.03);
      hairExtras.add(sideLock);
    }
  } else if (hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.24, 8), hairMat);
    tail.position.set(0, 0.12, -0.17);
    tail.rotation.x = 0.35;
    hairExtras.add(tail);
  } else if (hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), hairMat);
    bun.position.set(0, 0.29, -0.09);
    hairExtras.add(bun);
  } else if (hairStyle === 'bald') {
    hairMesh.scale.setScalar(0.001);
  }
  headGroup.add(neck, head, jaw, face, hairMesh, hairExtras);

  const beardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.1, 0.13),
    hairMat,
  );
  beardMesh.position.set(0, 0.065, 0.075);
  beardMesh.scale.set(1, 0.85, 0.9);
  beardMesh.visible = Boolean(look.hasBeard) && !female;
  headGroup.add(beardMesh);

  const shadesMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.23, 0.055, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.78, roughness: 0.08 }),
  );
  shadesMesh.position.set(0, 0.168, 0.128);
  shadesMesh.visible = hasSunglasses;
  headGroup.add(shadesMesh);

  // Alien Antennae + Glossy Black Almond Eyes (shown cleanly for Lunar Aliens)
  const alienGroup = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.08, metalness: 0.85 });
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.2 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMat);
    eye.scale.set(0.85, 1.35, 0.55);
    eye.position.set(side * 0.065, 0.165, 0.118);
    eye.rotation.z = side * -0.28;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.2, 6), skinMat);
    stalk.position.set(side * 0.07, 0.34, -0.01);
    stalk.rotation.z = side * -0.25;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), orbMat);
    orb.position.set(side * 0.1, 0.44, -0.01);
    alienGroup.add(eye, stalk, orb);
  }
  alienGroup.visible = false;
  headGroup.add(alienGroup);

  // 3D Headgear Library (Cap, Headwrap, Beret, Kufi, Crown, Helmet, Hood)
  const capGroup = new THREE.Group();
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    headgearMat,
  );
  capDome.position.set(0, 0.18, 0);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.16), headgearMat);
  capBrim.position.set(0, 0.21, 0.14);
  capGroup.add(capDome, capBrim);

  const headwrapGroup = new THREE.Group();
  const wrapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.148, 0.16, 12), headgearMat);
  wrapBase.position.set(0, 0.25, -0.01);
  const wrapKnot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), goldMat);
  wrapKnot.position.set(0.06, 0.31, 0.09);
  headwrapGroup.add(wrapBase, wrapKnot);

  const beretGroup = new THREE.Group();
  const beretDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.15, 0.075, 12), headgearMat);
  beretDisc.position.set(0.02, 0.265, 0);
  beretDisc.rotation.z = -0.18;
  const beretBadge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), goldMat);
  beretBadge.position.set(0.05, 0.26, 0.155);
  beretGroup.add(beretDisc, beretBadge);

  const kufiGroup = new THREE.Group();
  const kufiBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.152, 0.12, 12), headgearMat);
  kufiBody.position.set(0, 0.25, 0);
  const kufiBand = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.154, 0.03, 12), goldMat);
  kufiBand.position.set(0, 0.22, 0);
  kufiGroup.add(kufiBody, kufiBand);

  const crownGroup = new THREE.Group();
  const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.09, 10), goldMat);
  crownRing.position.set(0, 0.255, 0);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 4), goldMat);
    spike.position.set(Math.sin(a) * 0.13, 0.32, Math.cos(a) * 0.13);
    crownGroup.add(spike);
  }
  crownGroup.add(crownRing);

  const helmetGroup = new THREE.Group();
  const helmShell = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), headgearMat);
  helmShell.position.set(0, 0.17, 0);
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.085, 0.11),
    new THREE.MeshPhysicalMaterial({ color: 0x090d16, metalness: 0.85, roughness: 0.08, clearcoat: 1 }),
  );
  visor.position.set(0, 0.18, 0.125);
  helmetGroup.add(helmShell, visor);

  const hoodGroup = new THREE.Group();
  const hoodShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72),
    headgearMat,
  );
  hoodShell.position.set(0, 0.175, -0.02);
  hoodGroup.add(hoodShell);

  const headgearMeshes: Record<string, THREE.Object3D> = {
    cap: capGroup,
    headwrap: headwrapGroup,
    beret: beretGroup,
    kufi: kufiGroup,
    crown: crownGroup,
    helmet: helmetGroup,
    hood: hoodGroup,
  };
  Object.values(headgearMeshes).forEach((m) => {
    m.visible = false;
    headGroup.add(m);
  });

  const makeArm = (side: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * (female ? 0.225 : 0.25) * build, 0.45, 0);
    const limbW = (female ? 0.88 : 1) * build;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.07 * limbW, 10, 8), shirtMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * limbW, 0.05 * limbW, 0.25, 10), shirtMat);
    upperArm.position.y = -0.12;
    // Short sleeves end at mid upper arm; bare skin below unless long sleeves
    const sleeveMat = look.longSleeves ? shirtMat : skinMat;
    if (!look.longSleeves) {
      const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * limbW, 0.047 * limbW, 0.1, 10), skinMat);
      bicep.position.y = -0.2;
      armPivot.add(bicep);
      upperArm.scale.y = 0.62;
      upperArm.position.y = -0.075;
    }
    armPivot.add(shoulder, upperArm);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.24, 0);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.046 * limbW, 8, 8), sleeveMat);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046 * limbW, 0.036 * limbW, 0.23, 10), sleeveMat);
    forearm.position.y = -0.12;
    // Hand: palm, curled fingers and a thumb
    const hand = new THREE.Group();
    hand.position.set(0, -0.255, 0.0);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.032), skinMat);
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.05, 0.03), skinMat);
    fingers.position.set(0, -0.055, 0.012);
    fingers.rotation.x = 0.55;
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.022), skinMat);
    thumb.position.set(-side * 0.038, -0.012, 0.022);
    thumb.rotation.z = side * 0.4;
    hand.add(palm, fingers, thumb);
    forearmPivot.add(elbow, forearm, hand);

    armPivot.add(forearmPivot);
    torso.add(armPivot);
    return { armPivot, forearmPivot };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);

  const makeLeg = (side: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * (female ? 0.11 : 0.1) * build, -0.04, 0);
    const legMat = look.skirt ? skinMat : pantsMat;
    const legW = (female ? 0.92 : 1) * build;
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * legW, 0.062 * legW, 0.4, 10), legMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.4, 0);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.06 * legW, 8, 8), legMat);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * legW, 0.045 * legW, 0.4, 10), legMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    // Shoe: sole + rounded upper
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.03, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 }),
    );
    sole.position.set(0, -0.465, 0.045);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.15, 4, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1, 1, 0.85);
    shoe.position.set(0, -0.425, 0.05);
    shinPivot.add(knee, shin, sole, shoe);
    if (female) {
      // Slim ankle and a low block heel
      shoe.scale.set(0.82, 0.9, 0.78);
      sole.scale.set(0.82, 1, 0.9);
      const heel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), sole.material);
      heel.position.set(0, -0.455, -0.055);
      shinPivot.add(heel);
      sole.position.y = -0.455;
      sole.rotation.x = -0.12;
    }

    legPivot.add(shinPivot);
    hips.add(legPivot);
    return { legPivot, shinPivot };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);
  if (look.skirt) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.42, 14, 1, true), pantsMat);
    (skirt.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    skirt.scale.set(1, 1, 0.75);
    skirt.position.y = -0.2;
    skirt.castShadow = true;
    hips.add(skirt);
  }

  const gunDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.82, roughness: 0.28 });
  const gunWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.7 });
  const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.88, roughness: 0.22 });
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.25, 0.02);
  weaponGroup.rotation.x = Math.PI * 0.48;

  const pistolMesh = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.24), gunDarkMat);
  pSlide.position.set(0, 0.02, 0.1);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.06), gunDarkMat);
  pGrip.position.set(0, -0.04, 0.02);
  pGrip.rotation.x = 0.2;
  pistolMesh.add(pSlide, pGrip);

  const smgMesh = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.34), gunDarkMat);
  sBody.position.set(0, 0.02, 0.14);
  const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.05), gunDarkMat);
  sMag.position.set(0, -0.08, 0.14);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), gunDarkMat);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.03, 0.34);
  smgMesh.add(sBody, sMag, sBarrel);

  const shotgunMesh = new THREE.Group();
  const shReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.42), gunDarkMat);
  shReceiver.position.set(0, 0.02, 0.14);
  const shBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 8), gunDarkMat);
  shBarrel.rotation.x = Math.PI / 2;
  shBarrel.position.set(0, 0.045, 0.34);
  const shPump = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.065, 0.22), gunWoodMat);
  shPump.position.set(0, -0.01, 0.34);
  shotgunMesh.add(shReceiver, shBarrel, shPump);

  const rifleMesh = new THREE.Group();
  const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.24), gunDarkMat);
  rStock.position.set(0, 0.01, -0.06);
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.1, 0.36), gunMetalMat);
  rBody.position.set(0, 0.03, 0.18);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.2, 0.065), gunDarkMat);
  rMag.position.set(0, -0.08, 0.2);
  rMag.rotation.x = -0.18;
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 8), gunDarkMat);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.045, 0.52);
  const rOptic = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.12), gunDarkMat);
  rOptic.position.set(0, 0.1, 0.18);
  rifleMesh.add(rStock, rBody, rMag, rBarrel, rOptic);

  const bombMesh = new THREE.Group();
  const c4Block = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.16, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }),
  );
  c4Block.position.set(0, 0.04, 0.12);
  const c4Strap = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.04, 0.23),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }),
  );
  c4Strap.position.set(0, 0.04, 0.12);
  const timerLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.04, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.8 }),
  );
  timerLed.position.set(0, 0.13, 0.12);
  bombMesh.add(c4Block, c4Strap, timerLed);

  weaponGroup.add(pistolMesh, smgMesh, shotgunMesh, rifleMesh, bombMesh);
  rightA.forearmPivot.add(weaponGroup);

  const setWeapon = (weapon: WeaponId) => {
    pistolMesh.visible = weapon === 'pistol';
    smgMesh.visible = weapon === 'smg';
    shotgunMesh.visible = weapon === 'shotgun';
    rifleMesh.visible = weapon === 'rifle';
    bombMesh.visible = weapon === 'bomb';
  };
  setWeapon('fists');

  const applyProfile: CharacterRig['applyProfile'] = (p) => {
    shirtMat.color.setHex(p.shirtColor);
    pantsMat.color.setHex(p.pantsColor);
    accentMat.color.setHex(p.accentColor);
    skinMat.color.setHex(p.skinColor);
    hairMat.color.setHex(p.hairColor);
    headgearMat.color.setHex(p.headgearColor);
    const alien = Boolean(p.isAlien);
    alienGroup.visible = alien;
    shadesMesh.visible = !alien && p.hasSunglasses && p.headgear !== 'helmet';
    chainMesh.visible = !alien && p.hasChain;
    backpackMesh.visible = p.hasBackpack;
    beardMesh.visible = !alien && p.hasBeard && p.headgear !== 'helmet';
    robeSkirtMesh.visible = p.outfitStyle === 'kente-robe' || p.outfitStyle === 'tunic';
    collarMesh.visible = p.outfitStyle === 'jacket' || p.outfitStyle === 'hoodie' || p.outfitStyle === 'racing-suit';
    hairMesh.visible = !alien && p.headgear !== 'helmet' && p.headgear !== 'hood';
    const longHair = hairStyle === 'ponytail' || hairStyle === 'long' || hairStyle === 'braids';
    hairExtras.visible = hairMesh.visible && ((p.headgear !== 'cap' && p.headgear !== 'beret') || longHair);
    face.visible = !alien;
    Object.entries(headgearMeshes).forEach(([k, mesh]) => {
      mesh.visible = !alien && k === p.headgear;
    });
    torso.scale.set(p.buildScale, 1, p.buildScale > 1 ? 1.04 : 0.96);
  };

  root.add(createContactShadowDisc(shadowTex, 0.44, 0.44, 0.48));

  const targetMarker = createTargetMarker(2.25);
  root.add(targetMarker);
  const lockMarker = createLockMarker(0.18, 0.62);
  root.add(lockMarker);

  return {
    group: root,
    hips,
    torso,
    headGroup,
    leftLeg: leftL.legPivot,
    rightLeg: rightL.legPivot,
    leftShin: leftL.shinPivot,
    rightShin: rightL.shinPivot,
    leftArm: leftA.armPivot,
    rightArm: rightA.armPivot,
    leftForearm: leftA.forearmPivot,
    rightForearm: rightA.forearmPivot,
    shirtMat,
    pantsMat,
    skinMat,
    hairMat,
    accentMat,
    headgearMat,
    shadesMesh,
    armorVest,
    chainMesh,
    backpackMesh,
    beardMesh,
    collarMesh,
    robeSkirtMesh,
    headgearMeshes,
    hairMesh,
    alienGroup,
    weaponGroup,
    targetMarker,
    lockMarker,
    setWeapon,
    applyProfile,
  };
}

/** Box whose UVs are scaled to world size so a tiling facade keeps real proportions on every face. */
function facadeBoxGeometry(w: number, h: number, d: number, tileW: number, tileH: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 vertices each)
  const dims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tileW, (uv.getY(i) * dims[f][1]) / tileH);
    }
  }
  uv.needsUpdate = true;
  return g;
}

/** Triangular gable roof prism running along X. */
function gableRoofGeometry(w: number, d: number, rise: number, overhang = 0.35): THREE.ExtrudeGeometry {
  const half = d * 0.5 + overhang;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w + overhang * 2, bevelEnabled: false });
  geo.translate(0, 0, -(w + overhang * 2) * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function shadeHex(hex: number, hueShift: number, lightShift: number): number {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL((hsl.h + hueShift + 1) % 1, hsl.s, Math.max(0.08, Math.min(0.92, hsl.l + lightShift)));
  return c.getHex();
}

export function createBuildingGroup(
  b: BuildingCollider,
  textures: WorldTextureSet,
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const baseY = b.baseY ?? 0;
  group.position.set(cx, baseY, cz);

  if (b.style === 'landmark' && b.landmark) {
    group.add(createLandmarkMesh(b.landmark as LandmarkKind, w, d, b.height, isSoftwareGl));
    return group;
  }

  // Helper: attach glowing green entry portal or Respray Garage bay if interactive
  const addDoorMarker = () => {
    if (b.doorX === undefined || b.doorZ === undefined) return;
    const lx = b.doorX - cx;
    const lz = b.doorZ - cz;
    const markerColor = b.shopType === 'garage' ? 0x22c55e : b.shopType === 'bank' ? 0xfbbf24 : 0x10b981;
    const mat = new THREE.MeshBasicMaterial({
      color: markerColor,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 20), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lx, 0.16, lz);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.1, 3.2, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: markerColor, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    pillar.position.set(lx, 1.6, lz);
    group.add(ring, pillar);
  };

  if (b.style === 'house') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, bumpMap: textures.stuccoBump, bumpScale: 0.06, roughness: 0.88 });
    const wallMat = new THREE.MeshStandardMaterial({
      color: b.color,
      bumpMap: textures.stuccoBump,
      bumpScale: 0.045,
      roughness: 0.68,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      map: textures.terracottaMap,
      roughness: 0.66,
    });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.48,
      roughness: 0.2,
      metalness: 0.15,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.75, d * 0.96), stoneMat);
    plinth.position.y = 0.375;
    const wallH = Math.max(3.6, b.height * 0.64);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, wallH, d * 0.88), wallMat);
    body.position.y = 0.75 + wallH * 0.5;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;

    const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.93, 0.24, d * 0.93), trimMat);
    eaveTrim.position.y = 0.75 + wallH;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, Math.max(2.6, b.height * 0.44), 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.82 + wallH + Math.max(1.3, b.height * 0.22);

    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 1.56, d * 0.64), trimMat);
    winFrame.position.y = 0.75 + wallH * 0.56;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.91, 1.3, d * 0.58), winMat);
    winBand.position.y = 0.75 + wallH * 0.56;

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, 2.55, d * 0.905), trimMat);
    doorFrame.position.set(0, 1.95, 0);
    const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, 2.35, d * 0.915), woodMat);
    door.position.set(0, 1.85, 0);

    const veranda = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 0.22, d * 0.98), roofMat);
    veranda.position.y = 3.25;

    // Rooftop poly water tank (signature West African residential detail)
    const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 1.05, 10), tankMat);
    waterTank.position.set(w * 0.26, 0.75 + wallH + 0.55, -d * 0.24);

    group.add(plinth, body, eaveTrim, roof, winFrame, winBand, doorFrame, door, veranda, waterTank);
    addDoorMarker();
    return group;
  }

  if (b.style === 'church') {
    const creamMat = new THREE.MeshStandardMaterial({
      color: b.color,
      bumpMap: textures.stuccoBump,
      bumpScale: 0.05,
      roughness: 0.58,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.85,
      roughness: 0.18,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, bumpMap: textures.stuccoBump, bumpScale: 0.06, roughness: 0.82 });

    const steps = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.8, d * 0.98), stoneMat);
    steps.position.y = 0.4;
    const naveH = Math.max(6.2, b.height * 0.52);
    const nave = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, naveH, d * 0.82), creamMat);
    nave.position.y = 0.8 + naveH * 0.5;
    nave.castShadow = !isSoftwareGl;
    nave.receiveShadow = true;

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.35, d * 0.86), stoneMat);
    cornice.position.y = 0.8 + naveH;

    const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.64, 3.8, 4), roofMat);
    naveRoof.rotation.y = Math.PI / 4;
    naveRoof.position.y = 0.8 + naveH + 1.9;

    const stainedGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.838, naveH * 0.48, d * 0.56), glassMat);
    stainedGlass.position.y = 0.8 + naveH * 0.55;

    // Tall Bell Steeple & Spire with Louvered Belfry + 3D Cross
    const towerW = Math.min(w, d) * 0.34;
    const towerH = Math.max(10.5, b.height * 0.88);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(towerW, towerH, towerW), creamMat);
    tower.position.set(0, towerH * 0.5, 0);
    tower.castShadow = !isSoftwareGl;

    const belfryRing = new THREE.Mesh(new THREE.BoxGeometry(towerW * 1.12, 1.1, towerW * 1.12), stoneMat);
    belfryRing.position.set(0, towerH - 1.1, 0);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(towerW * 0.72, 4.8, 4), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, towerH + 2.4, 0);

    const crossVert = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.0, 0.32), goldMat);
    crossVert.position.set(0, towerH + 6.1, 0);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.3, 0.3), goldMat);
    crossBar.position.set(0, towerH + 6.65, 0);

    group.add(steps, nave, cornice, naveRoof, stainedGlass, tower, belfryRing, spire, crossVert, crossBar);
    addDoorMarker();
    return group;
  }

  if (b.style === 'modern') {
    // International & Regional Airport Passenger Terminal (e.g. Kotoka Terminal 3)
    const concourseMat = new THREE.MeshStandardMaterial({
      color: b.color,
      roughness: 0.38,
      metalness: 0.42,
    });
    const wingRoofMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.58,
      roughness: 0.24,
      clearcoat: 0.6,
    });
    const curtainGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      map: textures.skyscraperMap,
      emissive: 0xfef3c7,
      emissiveMap: textures.skyscraperEmissive,
      emissiveIntensity: 0.55,
      metalness: 0.35,
      roughness: 0.14,
      clearcoat: 0.9,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, 0.9, d + 2.4), steelMat);
    plinth.position.y = 0.45;
    plinth.receiveShadow = true;

    const mainH = Math.max(9.5, b.height * 0.74);
    const hallCore = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, mainH, d * 0.82), concourseMat);
    hallCore.position.y = 0.9 + mainH * 0.5;
    hallCore.castShadow = !isSoftwareGl;
    hallCore.receiveShadow = true;

    const glassCurtain = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, mainH * 0.76, d * 0.85), curtainGlassMat);
    glassCurtain.position.y = 0.9 + mainH * 0.46;

    // Iconic Sweeping Wing Roof Canopy & Accent Fascia
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(w + 5.0, 1.15, d + 6.5), wingRoofMat);
    roofDeck.position.y = 0.9 + mainH + 0.55;
    roofDeck.castShadow = !isSoftwareGl;
    const roofAccent = new THREE.Mesh(new THREE.BoxGeometry(w + 5.15, 0.34, d + 6.65), accentMat);
    roofAccent.position.y = 0.9 + mainH + 0.15;

    // Departure/Arrival Colonnade Pillars
    const colCount = Math.max(3, Math.floor(d / 14));
    for (let i = 0; i < colCount; i++) {
      const czOff = -d * 0.38 + (i / Math.max(1, colCount - 1)) * (d * 0.76);
      for (const sx of [-w * 0.5 - 1.3, w * 0.5 + 1.3]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, mainH + 0.6, 8), wingRoofMat);
        pillar.position.set(sx, 0.9 + (mainH + 0.6) * 0.5, czOff);
        group.add(pillar);
      }
    }

    // Two Elevated Boarding Jetbridges extending toward the Runway Apron side (+X)
    for (const jz of [-d * 0.24, d * 0.24]) {
      const jetway = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.2, 2.4), wingRoofMat);
      jetway.position.set(w * 0.5 + 4.1, 4.4, jz);
      const jetDock = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.8), steelMat);
      jetDock.position.set(w * 0.5 + 8.6, 4.3, jz);
      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.2, 8), steelMat);
      support.position.set(w * 0.5 + 6.5, 2.1, jz);
      group.add(jetway, jetDock, support);
    }

    group.add(plinth, hallCore, glassCurtain, roofDeck, roofAccent);
    addDoorMarker();
    return group;
  }

  if (b.style === 'monument') {
    // Air Traffic Control Tower & Aviation Radar Spire
    const concreteMat = new THREE.MeshStandardMaterial({
      color: b.color,
      bumpMap: textures.stuccoBump,
      bumpScale: 0.04,
      roughness: 0.62,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.32 });
    const cabGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.38,
      metalness: 0.22,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.8,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 3.2, d * 0.94), darkSteelMat);
    base.position.y = 1.6;
    const shaftH = Math.max(18, b.height - 6.5);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.24, Math.min(w, d) * 0.34, shaftH, 8),
      concreteMat,
    );
    shaft.position.y = 3.2 + shaftH * 0.5;
    shaft.castShadow = !isSoftwareGl;

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.48, Math.min(w, d) * 0.26, 2.4, 10),
      darkSteelMat,
    );
    collar.position.y = 3.2 + shaftH + 1.0;

    // Angled 360° Air Traffic Control Cab
    const cab = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.58, Math.min(w, d) * 0.44, 3.2, 10),
      cabGlassMat,
    );
    cab.position.y = 3.2 + shaftH + 3.6;

    const cabRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.62, Math.min(w, d) * 0.6, 0.7, 10),
      whiteMat,
    );
    cabRoof.position.y = 3.2 + shaftH + 5.4;

    const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 4.2, 8), darkSteelMat);
    radarMast.position.y = 3.2 + shaftH + 7.6;
    const radarDish = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 0.45), whiteMat);
    radarDish.position.y = 3.2 + shaftH + 9.4;

    for (const bx of [-Math.min(w, d) * 0.5, Math.min(w, d) * 0.5]) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconMat);
      beacon.position.set(bx, 3.2 + shaftH + 5.9, 0);
      group.add(beacon);
    }

    group.add(base, shaft, collar, cab, cabRoof, radarMast, radarDish);
    addDoorMarker();
    return group;
  }

  if (b.style === 'industrial') {
    // Barrel-Vaulted Aviation Maintenance Hangar
    const claddingMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.containerMap,
      roughness: 0.48,
      metalness: 0.46,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      roughness: 0.42,
      metalness: 0.55,
    });
    const bayMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const floodMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 2.1,
    });

    const wallH = Math.max(6.4, b.height * 0.62);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), claddingMat);
    hall.position.y = wallH * 0.5;
    hall.castShadow = !isSoftwareGl;
    hall.receiveShadow = true;

    // Arched metal hangar roof along X or Z depending on longest side
    const archGeo = new THREE.CylinderGeometry(
      Math.min(w, d) * 0.5,
      Math.min(w, d) * 0.5,
      Math.max(w, d) + 0.6,
      14,
      1,
      false,
      0,
      Math.PI,
    );
    if (w >= d) {
      archGeo.rotateZ(Math.PI / 2);
      archGeo.rotateX(-Math.PI / 2);
    } else {
      archGeo.rotateX(Math.PI / 2);
      archGeo.rotateZ(Math.PI / 2);
    }
    const archRoof = new THREE.Mesh(archGeo, roofMat);
    archRoof.position.y = wallH;
    archRoof.scale.set(1, 0.55, 1);

    const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, wallH * 0.78, d * 0.72), bayMat);
    bayDoor.position.y = wallH * 0.39;
    const bayLightBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.32, d * 0.74), floodMat);
    bayLightBar.position.y = wallH * 0.82;

    group.add(hall, archRoof, bayDoor, bayLightBar);
    addDoorMarker();
    return group;
  }

  if (b.style === 'arch') {
    // Black Star Independence Arch Monument (Accra)
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      bumpMap: textures.stuccoBump,
      bumpScale: 0.04,
      roughness: 0.48,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      metalness: 0.7,
      roughness: 0.22,
    });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 12, d * 0.26), stoneMat);
    p1.position.set(0, 6, -d * 0.32);
    p1.castShadow = !isSoftwareGl;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 12, d * 0.26), stoneMat);
    p2.position.set(0, 6, d * 0.32);
    p2.castShadow = !isSoftwareGl;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 4.2, d * 0.95), stoneMat);
    lintel.position.set(0, 14, 0);
    lintel.castShadow = !isSoftwareGl;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), goldMat);
    star.position.set(0, 18.6, 0);
    star.scale.set(0.45, 1.15, 1.15);
    group.add(p1, p2, lintel, star);
    return group;
  }

  if (b.style === 'mosque') {
    // Tamale Central Mosque & Minarets
    const creamMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.045, roughness: 0.6 });
    const greenMat = new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.42 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 });

    const hall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, b.height * 0.45, d * 0.88), creamMat);
    hall.position.y = b.height * 0.225;
    hall.castShadow = !isSoftwareGl;
    hall.receiveShadow = true;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), greenMat);
    dome.position.y = b.height * 0.45;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 8), goldMat);
    finial.position.y = b.height * 0.45 + Math.min(w, d) * 0.28 + 1.2;

    for (const sx of [-w * 0.38, w * 0.38]) {
      for (const sz of [-d * 0.35, d * 0.35]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, b.height * 0.88, 10), creamMat);
        tower.position.set(sx, b.height * 0.44, sz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 10), greenMat);
        cap.position.set(sx, b.height * 0.88 + 1.5, sz);
        group.add(tower, cap);
      }
    }
    group.add(hall, dome, finial);
    return group;
  }

  if (b.style === 'market') {
    const wallMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.05, roughness: 0.7 });
    const kenteMat = new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.5 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.55, d), wallMat);
    base.position.y = b.height * 0.275;
    base.receiveShadow = true;
    const banner = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1.4, d + 0.4), kenteMat);
    banner.position.y = b.height * 0.58;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.68, 3.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height * 0.65 + 1.7;
    group.add(base, banner, roof);
    addDoorMarker();
    return group;
  }

  if (b.style === 'palace') {
    const creamMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.045, roughness: 0.55 });
    const kenteMat = new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.72, roughness: 0.24 });

    const main = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.68, d), creamMat);
    main.position.y = b.height * 0.34;
    main.castShadow = !isSoftwareGl;
    main.receiveShadow = true;
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 1.8, d + 0.3), kenteMat);
    frieze.position.y = b.height * 0.66;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.68, 4.6, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height * 0.72 + 2.3;
    group.add(main, frieze, roof);
    addDoorMarker();
    return group;
  }

  if (b.style === 'mesa') {
    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.redrockMap,
      roughness: 0.92,
      metalness: 0.02,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9 });
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.48, d), mesaMat);
    tier1.position.y = b.height * 0.24 - 1.5;
    tier1.castShadow = !isSoftwareGl;
    tier1.receiveShadow = true;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, b.height * 0.36, d * 0.84), mesaMat);
    tier2.position.y = b.height * 0.62 - 1.2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, b.height * 0.2, d * 0.72), capMat);
    cap.position.y = b.height * 0.88 - 1.0;
    group.add(tier1, tier2, cap);
    return group;
  }

  if (b.style === 'lodge') {
    const timberMat = new THREE.MeshStandardMaterial({ map: textures.woodDeckMap, color: 0xc29b6f, roughness: 0.8 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, bumpMap: textures.stuccoBump, bumpScale: 0.06, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.75 });
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 2.2, d + 0.8), stoneMat);
    foundation.position.y = 0.6;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.68, d), timberMat);
    cabin.position.y = b.height * 0.34 + 1.2;
    cabin.castShadow = !isSoftwareGl;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, 4.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height * 0.68 + 3.2;
    const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 2.1, d * 0.55), winMat);
    win.position.y = 3.5;
    group.add(foundation, cabin, roof, win);
    addDoorMarker();
    return group;
  }

  if (b.style === 'diner') {
    const stuccoMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.045, roughness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.12,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), stuccoMat);
    body.position.y = b.height * 0.5 - 0.5;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 3.4, 0.36, d + 3.4), trimMat);
    canopy.position.y = 3.8;
    const windows = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 2.2, d * 0.72), glassMat);
    windows.position.y = 2.0;
    const kenteTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.75, d + 0.2), new THREE.MeshStandardMaterial({ map: textures.kenteMap }));
    kenteTrim.position.y = 4.35;
    group.add(body, canopy, windows, kenteTrim);
    addDoorMarker();
    return group;
  }

  if (b.style === 'warehouse') {
    const wallMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.containerMap,
      roughness: 0.58,
      metalness: 0.35,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.82, d), wallMat);
    hall.position.y = b.height * 0.41;
    hall.castShadow = !isSoftwareGl;
    hall.receiveShadow = true;
    const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 1.2, d + 1.0), trimMat);
    roofRidge.position.y = b.height * 0.82 + 0.5;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.2, 5.2, d * 0.45),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }),
    );
    door.position.y = 2.6;
    group.add(hall, roofRidge, door);
    addDoorMarker();
    return group;
  }

  if (b.style === 'container') {
    const mat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.containerMap,
      roughness: 0.52,
      metalness: 0.42,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), mat);
    box.position.y = b.height * 0.5;
    box.castShadow = !isSoftwareGl;
    box.receiveShadow = true;
    group.add(box);
    return group;
  }

  if (b.style === 'launchpad') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
    const gantryMat = new THREE.MeshStandardMaterial({ color: b.accentColor, metalness: 0.45, roughness: 0.38 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
    const padDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), steelMat);
    padDeck.position.y = 0.7;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, b.height, d * 0.28), gantryMat);
    tower.position.set(-w * 0.28, b.height * 0.5, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 1.1, 1.6), whiteMat);
    arm.position.set(w * 0.05, b.height * 0.72, 0);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 }),
    );
    beacon.position.set(-w * 0.28, b.height + 0.8, 0);
    group.add(padDeck, tower, arm, beacon);
    return group;
  }

  if (b.style === 'biodome') {
    const radius = Math.min(w, d) * 0.48;
    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.04, 1.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.55, roughness: 0.38 }),
    );
    baseRing.position.y = 0.8;
    const floorPark = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, 0.4, 18),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
    );
    floorPark.position.y = 1.6;
    const innerPod = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.55, radius * 0.34, radius * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: b.accentColor, emissiveIntensity: 0.25 }),
    );
    innerPod.position.y = 1.8 + radius * 0.17;
    const domeGlass = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        clearcoat: 0.9,
      }),
    );
    domeGlass.position.y = 1.4;
    const domeRib = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.25, 8, 24),
      new THREE.MeshStandardMaterial({ color: b.accentColor, emissive: b.accentColor, emissiveIntensity: 0.9 }),
    );
    domeRib.rotation.x = Math.PI / 2;
    domeRib.position.y = 1.6;
    group.add(baseRing, floorPark, innerPod, domeGlass, domeRib);
    return group;
  }

  if (b.style === 'alien-spire') {
    const crystalMat = new THREE.MeshStandardMaterial({
      color: b.color,
      emissive: b.accentColor,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.18,
    });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.34, b.height, 6), crystalMat);
    spire.position.y = b.height * 0.5;
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(w, d) * 0.36, 0.32, 8, 18),
      new THREE.MeshStandardMaterial({ color: b.accentColor, emissive: b.accentColor, emissiveIntensity: 1.8 }),
    );
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = b.height * 0.55;
    group.add(spire, ring1);
    return group;
  }

  if (b.style === 'artdeco') {
    const facadeMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.artDecoMap,
      bumpMap: textures.artDecoBump,
      bumpScale: 0.08,
      roughness: 0.62,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 0.95,
      roughness: 0.22,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), facadeMat);
    base.position.y = b.height * 0.5;
    base.castShadow = !isSoftwareGl;
    base.receiveShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.8, d * 0.72), facadeMat);
    crown.position.y = b.height + 1.4;
    const neonBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.48, d + 0.24), trimMat);
    neonBand.position.y = b.height - 0.35;
    group.add(base, crown, neonBand);
    addDoorMarker();
    return group;
  }

  if (b.style === 'villa') {
    const stuccoMat = new THREE.MeshStandardMaterial({ color: b.color, bumpMap: textures.stuccoBump, bumpScale: 0.045, roughness: 0.56 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.42, roughness: 0.2 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.terracottaMap, roughness: 0.68 });
    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.75, d * 0.8), stuccoMat);
    mainWing.position.y = b.height * 0.375;
    mainWing.castShadow = !isSoftwareGl;
    mainWing.receiveShadow = true;
    const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, 1.5, d * 0.48), winMat);
    lowerWin.position.y = b.height * 0.38;
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, b.height * 0.45, d * 0.58), stuccoMat);
    upperWing.position.y = b.height * 0.88;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.26, d * 0.62), trimMat);
    cornice.position.y = b.height * 1.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.54, 3.6, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height + 2.2;
    group.add(mainWing, lowerWin, upperWing, cornice, roof);
    addDoorMarker();
    return group;
  }

  if (b.style === 'apartment' || b.style === 'townhouse' || b.style === 'shops') {
    const seed = Math.abs(Math.round(cx * 0.37 + cz * 0.71));
    const wallTex = new THREE.MeshStandardMaterial({
      color: b.color,
      map: textures.facadeMap,
      bumpMap: textures.facadeBump,
      bumpScale: 0.05,
      emissive: 0xffffff,
      emissiveMap: textures.facadeEmissive,
      emissiveIntensity: 0.32,
      roughness: 0.82,
    });
    const roofFlatMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95 });
    const trimMat = new THREE.MeshStandardMaterial({ color: shadeHex(b.color, 0, -0.18), roughness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.4 });
    const glassRailMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.3, roughness: 0.15, transparent: true, opacity: 0.55 });
    const shopMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.shopfrontMap,
      emissive: 0xffffff,
      emissiveMap: textures.shopfrontEmissive,
      emissiveIntensity: 0.55,
      roughness: 0.5,
    });

    if (b.style === 'townhouse') {
      // A terrace of narrow, individually painted houses with gable roofs and chimneys
      const units = Math.max(3, Math.round(w / 9));
      const unitW = w / units;
      const bodyD = d * 0.78;
      const wallH = Math.max(7.5, b.height - 3.4);
      const roofMats = [0x7a3b2e, 0x44403c, 0x57534e, 0x8b4a33];
      for (let u = 0; u < units; u++) {
        const ux = -w * 0.5 + unitW * (u + 0.5);
        const col = shadeHex(b.color, ((seed + u * 7) % 5) * 0.025 - 0.05, ((seed + u * 3) % 4) * 0.05 - 0.08);
        const unitMat = wallTex.clone();
        unitMat.color.setHex(col);
        const hVar = wallH + ((seed + u) % 3) * 0.6;
        const body = new THREE.Mesh(facadeBoxGeometry(unitW - 0.15, hVar, bodyD, 12, 12), [unitMat, unitMat, roofFlatMat, roofFlatMat, unitMat, unitMat]);
        body.position.set(ux, hVar * 0.5, 0);
        body.castShadow = !isSoftwareGl;
        body.receiveShadow = true;
        const roofMat = new THREE.MeshStandardMaterial({ color: roofMats[(seed + u) % roofMats.length], map: textures.terracottaMap, roughness: 0.78 });
        const roof = new THREE.Mesh(gableRoofGeometry(unitW - 0.1, bodyD, 3.2, 0.4), roofMat);
        roof.position.set(ux, hVar, 0);
        roof.castShadow = !isSoftwareGl;
        const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.4, 0.9), trimMat);
        chimney.position.set(ux + unitW * 0.3, hVar + 2.2, bodyD * 0.18);
        // front & back doors with steps and a fanlight
        const doorMat = new THREE.MeshStandardMaterial({ color: [0x1e3a8a, 0x14532d, 0x7f1d1d, 0x111827, 0x854d0e][(seed + u) % 5], roughness: 0.5 });
        for (const side of [-1, 1]) {
          const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.3, 0.12), doorMat);
          door.position.set(ux - unitW * 0.22, 1.35, side * (bodyD * 0.5 + 0.04));
          const step = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 0.7), trimMat);
          step.position.set(ux - unitW * 0.22, 0.12, side * (bodyD * 0.5 + 0.35));
          group.add(door, step);
        }
        group.add(body, roof, chimney);
      }
      addDoorMarker();
      return group;
    }

    const groundH = b.style === 'shops' ? 4.5 : 3.6;
    const upperH = Math.max(3, b.height - groundH);
    const bw = w * 0.92;
    const bd = d * 0.92;

    // Ground floor: shopfronts (shops) or a recessed lobby band (apartments)
    const ground = new THREE.Mesh(
      facadeBoxGeometry(bw, groundH, bd, b.style === 'shops' ? 24 : 36, groundH),
      [shopMat, shopMat, roofFlatMat, roofFlatMat, shopMat, shopMat],
    );
    ground.position.y = groundH * 0.5;
    ground.receiveShadow = true;
    group.add(ground);

    const upper = new THREE.Mesh(facadeBoxGeometry(bw, upperH, bd, 12, 12), [wallTex, wallTex, roofFlatMat, roofFlatMat, wallTex, wallTex]);
    upper.position.y = groundH + upperH * 0.5;
    upper.castShadow = !isSoftwareGl;
    upper.receiveShadow = true;
    group.add(upper);

    const corniceBand = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.45, bd + 0.5), trimMat);
    corniceBand.position.y = groundH;
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 0.9, bd + 0.3), trimMat);
    parapet.position.y = b.height + 0.45;
    group.add(corniceBand, parapet);

    if (b.style === 'shops') {
      // Striped fabric awnings over each shop unit on both street faces
      const units = Math.max(2, Math.round(bw / 6));
      const awnCols = [0xb91c1c, 0x15803d, 0x1d4ed8, 0xca8a04, 0x7c2d12, 0x0f766e];
      for (const side of [-1, 1]) {
        for (let u = 0; u < units; u++) {
          const awn = new THREE.Mesh(
            new THREE.BoxGeometry(bw / units - 0.5, 0.12, 1.6),
            new THREE.MeshStandardMaterial({ color: awnCols[(seed + u + (side > 0 ? 2 : 0)) % awnCols.length], roughness: 0.85 }),
          );
          awn.position.set(-bw * 0.5 + (bw / units) * (u + 0.5), groundH - 0.55, side * (bd * 0.5 + 0.75));
          awn.rotation.x = side * 0.32;
          group.add(awn);
        }
      }
    } else {
      // Balcony slabs with glass railings on the two long faces (instanced: one draw call each)
      const floors = Math.max(1, Math.floor(upperH / 3));
      const slabGeo = new THREE.BoxGeometry(bw * 0.86, 0.18, 1.3);
      const railGeo = new THREE.BoxGeometry(bw * 0.86, 0.95, 0.06);
      const slabs = new THREE.InstancedMesh(slabGeo, trimMat, floors * 2);
      const rails = new THREE.InstancedMesh(railGeo, glassRailMat, floors * 2);
      const dummy = new THREE.Object3D();
      let k = 0;
      for (let f = 0; f < floors; f++) {
        const y = groundH + f * 3 + 0.05;
        for (const side of [-1, 1]) {
          dummy.position.set(0, y, side * (bd * 0.5 + 0.65));
          dummy.updateMatrix();
          slabs.setMatrixAt(k, dummy.matrix);
          dummy.position.set(0, y + 0.55, side * (bd * 0.5 + 1.28));
          dummy.updateMatrix();
          rails.setMatrixAt(k, dummy.matrix);
          k++;
        }
      }
      slabs.instanceMatrix.needsUpdate = true;
      rails.instanceMatrix.needsUpdate = true;
      group.add(slabs, rails);

      // Entrance canopy
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.2, 2.2), metalMat);
      canopy.position.set(0, groundH - 0.4, bd * 0.5 + 1.1);
      group.add(canopy);
    }

    // Rooftop clutter: stair/lift housing, water tanks, AC units
    const housing = new THREE.Mesh(new THREE.BoxGeometry(Math.min(6, bw * 0.3), 2.8, Math.min(5, bd * 0.3)), roofFlatMat);
    housing.position.set(-bw * 0.18, b.height + 1.4, bd * 0.12);
    group.add(housing);
    for (let i = 0; i < 3; i++) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.2), metalMat);
      ac.position.set(bw * (0.1 + i * 0.12), b.height + 0.45, -bd * 0.2);
      group.add(ac);
    }
    if ((seed & 1) === 0) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 12), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 }));
      tank.position.set(bw * 0.3, b.height + 0.9, bd * 0.25);
      group.add(tank);
    }
    addDoorMarker();
    return group;
  }

  // Downtown Skyscraper
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: b.color === 0x0f172a || b.color === 0x1e293b ? 0xdbeafe : 0xffffff,
    map: textures.skyscraperMap,
    bumpMap: textures.skyscraperBump,
    bumpScale: 0.14,
    emissive: 0xfef3c7,
    emissiveMap: textures.skyscraperEmissive,
    emissiveIntensity: 0.65,
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: 0.72,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.45, roughness: 0.42 });
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.2, 5.4, d + 1.2),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.18 }),
  );
  podium.position.y = 2.7;
  const lobbyBand = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.32, 1.5, d + 1.32),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfef08a,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.1,
    }),
  );
  lobbyBand.position.y = 3.1;
  const lowerH = b.height * 0.68;
  const upperH = b.height * 0.32;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), glassMat);
  lower.position.y = lowerH * 0.5;
  lower.castShadow = !isSoftwareGl;
  lower.receiveShadow = true;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, upperH, d * 0.78), glassMat);
  upper.position.y = lowerH + upperH * 0.5;
  const crownAccent = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.8, 0.6, d * 0.8),
    new THREE.MeshStandardMaterial({ color: b.accentColor, emissive: b.accentColor, emissiveIntensity: 1.35 }),
  );
  crownAccent.position.y = b.height - 0.3;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.45, 7.5, 8), frameMat);
  spire.position.set(0, b.height + 3.7, 0);
  group.add(podium, lobbyBand, lower, upper, crownAccent, spire);
  addDoorMarker();
  return group;
}

export interface VaultLootItem {
  id: number;
  x: number;
  z: number;
  value: number;
  collected: boolean;
  mesh: THREE.Group;
}

export interface InteriorStage {
  group: THREE.Group;
  counterX: number;
  counterZ: number;
  exitX: number;
  exitZ: number;
  halfW: number;
  halfD: number;
  clerkRig: CharacterRig;
  guardRig?: CharacterRig;
  vaultDoorPivot?: THREE.Group;
  vaultZoneX?: number;
  vaultZoneZ?: number;
  vaultLoot: VaultLootItem[];
  alarmLight?: THREE.Mesh;
  eatSpotX?: number;
  eatSpotZ?: number;
  relaxSpotX?: number;
  relaxSpotZ?: number;
  discoLights: THREE.Mesh[];
}

// Walkable 3D Building Interior Stage (Armory, Club, Bank Heist, Real Restaurant, Safehouse)
export function createInteriorStage(
  shopType: Exclude<ShopType, 'garage'>,
  textures: WorldTextureSet,
  shadowTex: THREE.CanvasTexture,
): InteriorStage {
  const group = new THREE.Group();
  const halfW = 11.5;
  const halfD = shopType === 'bank' ? 14.5 : 10.5;
  const wallH = 6.2;

  const floorColor =
    shopType === 'club'
      ? 0x0f172a
      : shopType === 'bank' || shopType === 'church'
        ? 0xe2e8f0
        : shopType === 'chopbar'
          ? 0x78350f
          : 0x334155;
  const wallColor =
    shopType === 'club'
      ? 0x1e1b4b
      : shopType === 'bank' || shopType === 'church'
        ? 0xf8fafc
        : shopType === 'safehouse'
          ? 0xfef3c7
          : shopType === 'chopbar'
            ? 0xfde68a
            : 0x1e293b;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, halfD * 2),
    new THREE.MeshStandardMaterial({
      color: floorColor,
      map: shopType === 'chopbar' || shopType === 'safehouse' ? textures.woodDeckMap : textures.sidewalkMap,
      roughness: shopType === 'bank' || shopType === 'club' ? 0.25 : 0.72,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, halfD * 2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  group.add(ceiling);

  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.65, side: THREE.DoubleSide });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, wallH, 0.4), wallMat);
  backWall.position.set(0, wallH * 0.5, -halfD);
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, wallH, 0.4), wallMat);
  frontWall.position.set(0, wallH * 0.5, halfD);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, halfD * 2), wallMat);
  leftWall.position.set(-halfW, wallH * 0.5, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, halfD * 2), wallMat);
  rightWall.position.set(halfW, wallH * 0.5, 0);
  group.add(backWall, frontWall, leftWall, rightWall);

  // Kente accent banner along main wall
  const kenteWall = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.8, 0.12),
    new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.55 }),
  );
  kenteWall.position.set(0, 4.3, (shopType === 'bank' ? -8.7 : -halfD) + 0.3);
  group.add(kenteWall);

  // Exit Door Mat at front (Z = halfD - 1.2)
  const exitMat = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.08, 1.8),
    new THREE.MeshBasicMaterial({ color: 0x10b981 }),
  );
  exitMat.position.set(0, 0.04, halfD - 1.2);
  const exitDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 3.6, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.7 }),
  );
  exitDoorFrame.position.set(0, 1.8, halfD - 0.2);
  group.add(exitMat, exitDoorFrame);

  // Service / Teller Counter
  const counterX = shopType === 'bank' ? -3.4 : 0;
  const counterZ = shopType === 'bank' ? -2.8 : -5.2;
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(shopType === 'bank' ? 7.2 : 8.5, 1.25, 1.4),
    new THREE.MeshStandardMaterial({
      color: shopType === 'bank' ? 0x1e293b : shopType === 'club' ? 0xec4899 : 0x92400e,
      roughness: 0.4,
    }),
  );
  counter.position.set(counterX, 0.625, counterZ);
  group.add(counter);

  const counterRing = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.38, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
  );
  counterRing.rotation.x = -Math.PI / 2;
  counterRing.position.set(counterX, 0.05, counterZ + 2.0);
  group.add(counterRing);

  const discoLights: THREE.Mesh[] = [];
  const vaultLoot: VaultLootItem[] = [];
  let guardRig: CharacterRig | undefined;
  let vaultDoorPivot: THREE.Group | undefined;
  let vaultZoneX: number | undefined;
  let vaultZoneZ: number | undefined;
  let alarmLight: THREE.Mesh | undefined;
  let eatSpotX: number | undefined;
  let eatSpotZ: number | undefined;
  let relaxSpotX: number | undefined;
  let relaxSpotZ: number | undefined;

  if (shopType === 'armory') {
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
    for (let x = -7; x <= 7; x += 2.8) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 0.25), new THREE.MeshStandardMaterial({ color: 0x475569 }));
      rack.position.set(x, 2.2, -halfD + 0.45);
      const rifleBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.14), gunMat);
      rifleBar.position.set(x, 2.4, -halfD + 0.62);
      group.add(rack, rifleBar);
    }
  } else if (shopType === 'bank') {
    // Teller Glass over counter (left side, leaving right corridor walk-through toward vault)
    const tellerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 1.5, 0.12),
      new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45 }),
    );
    tellerGlass.position.set(counterX, 2.0, counterZ);
    group.add(tellerGlass);

    // Vault Chamber Concrete Partition Walls at Z = -8.8 with central vault doorway (X: -2.2..+2.2)
    const steelWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 });
    const leftVaultWall = new THREE.Mesh(new THREE.BoxGeometry(9.3, wallH, 0.55), steelWallMat);
    leftVaultWall.position.set(-6.85, wallH * 0.5, -8.8);
    const rightVaultWall = new THREE.Mesh(new THREE.BoxGeometry(9.3, wallH, 0.55), steelWallMat);
    rightVaultWall.position.set(6.85, wallH * 0.5, -8.8);
    const topVaultHeader = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 0.55), steelWallMat);
    topVaultHeader.position.set(0, 5.1, -8.8);
    group.add(leftVaultWall, rightVaultWall, topVaultHeader);

    // Hinged Heavy Steel Vault Door (pivots from X = -2.2, Z = -8.6)
    vaultDoorPivot = new THREE.Group();
    vaultDoorPivot.position.set(-2.2, 0, -8.6);
    const doorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 4.0, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.18 }),
    );
    doorSlab.position.set(2.2, 2.0, 0);
    const wheelSpoke = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.09, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
    );
    wheelSpoke.position.set(2.2, 2.05, 0.22);
    vaultDoorPivot.add(doorSlab, wheelSpoke);
    group.add(vaultDoorPivot);

    vaultZoneX = 0;
    vaultZoneZ = -6.8;
    const vaultRing = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
    );
    vaultRing.rotation.x = -Math.PI / 2;
    vaultRing.position.set(vaultZoneX, 0.06, vaultZoneZ);
    group.add(vaultRing);

    alarmLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.2 }),
    );
    alarmLight.position.set(0, 4.4, -8.4);
    group.add(alarmLight);

    // 3 Physical 3D Gold Bar & Cash Stack Pickups Inside the Inner Vault (Z = -11.5..-13)
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.55, metalness: 0.9, roughness: 0.15 });
    const cashMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.45, roughness: 0.45 });
    const lootSpots: Array<[number, number]> = [
      [-3.2, -11.8],
      [0, -12.6],
      [3.2, -11.8],
    ];
    lootSpots.forEach(([lx, lz], idx) => {
      const stack = new THREE.Group();
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 1.1), steelWallMat);
      table.position.y = 0.375;
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.26, 0.55), idx === 1 ? goldMat : cashMat);
      bar1.position.y = 0.88;
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.45), goldMat);
      bar2.position.y = 1.13;
      stack.add(table, bar1, bar2);
      stack.position.set(lx, 0, lz);
      group.add(stack);
      vaultLoot.push({ id: idx + 1, x: lx, z: lz, value: 6500, collected: false, mesh: stack });
    });

    // Armed Bank Security Guard
    guardRig = createCharacterMesh(shadowTex, 0x1e3a8a, 0x0f172a, 0x6f4329, 0x111827, true, 0xfacc15);
    guardRig.setWeapon('pistol');
    guardRig.armorVest.visible = true;
    guardRig.group.position.set(4.5, 0, -4.0);
    group.add(guardRig.group);
  } else if (shopType === 'club') {
    const palette = [0xec4899, 0x06b6d4, 0xfacc15, 0x22c55e];
    for (let i = 0; i < 6; i++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.12, 2.2),
        new THREE.MeshStandardMaterial({
          color: palette[i % palette.length],
          emissive: palette[i % palette.length],
          emissiveIntensity: 1.4,
        }),
      );
      tile.position.set(((i % 3) - 1) * 2.5, 0.06, Math.floor(i / 3) * 2.5 - 1.2);
      group.add(tile);
      discoLights.push(tile);
    }
    const vipSofa = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.95, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x9d174d, roughness: 0.6 }),
    );
    vipSofa.position.set(6.8, 0.475, 2.4);
    group.add(vipSofa);
    relaxSpotX = 6.2;
    relaxSpotZ = 2.4;
    const relaxRing = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    relaxRing.rotation.x = -Math.PI / 2;
    relaxRing.position.set(relaxSpotX, 0.06, relaxSpotZ);
    group.add(relaxRing);
  } else if (shopType === 'chopbar') {
    // Real Ghanaian Restaurant with Tables, Chairs, Jollof/Tilapia Plates, Eating Table & Relaxation Lounge
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const jollofMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });
    const tilapiaMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });

    for (const tx of [-6.0, 6.0]) {
      for (const tz of [-1.2, 3.2]) {
        const tbl = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.85, 1.8),
          new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.7 }),
        );
        tbl.position.set(tx, 0.425, tz);
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.08, 12), plateMat);
        plate.position.set(tx - 0.35, 0.89, tz);
        const jollof = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), jollofMat);
        jollof.scale.set(1, 0.55, 1);
        jollof.position.set(tx - 0.35, 0.94, tz);
        const fish = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.18), tilapiaMat);
        fish.position.set(tx + 0.35, 0.9, tz);
        const chairL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.9, 0.65), woodMat);
        chairL.position.set(tx, 0.45, tz + 1.3);
        group.add(tbl, plate, jollof, fish, chairL);
      }
    }

    // Dining Eat Zone at front-left table
    eatSpotX = -6.0;
    eatSpotZ = 3.2;
    const eatRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }),
    );
    eatRing.rotation.x = -Math.PI / 2;
    eatRing.position.set(eatSpotX, 0.05, eatSpotZ + 1.4);
    group.add(eatRing);

    // Relaxation Lounge Sofa & Palm Corner on right side
    const loungeSofa = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.95, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65 }),
    );
    loungeSofa.position.set(7.2, 0.475, 5.8);
    group.add(loungeSofa);
    relaxSpotX = 6.2;
    relaxSpotZ = 5.4;
    const relaxRing = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    relaxRing.rotation.x = -Math.PI / 2;
    relaxRing.position.set(relaxSpotX, 0.05, relaxSpotZ);
    group.add(relaxRing);
  } else if (shopType === 'church') {
    // Peaceful Cathedral Sanctuary with Red Aisle, Wooden Pews, Stained Glass & Altar
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.04, halfD * 1.55),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 }),
    );
    carpet.position.set(0, 0.03, 0.5);
    group.add(carpet);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
    for (const px of [-5.2, 5.2]) {
      for (let pz = -1.8; pz <= 4.2; pz += 2.0) {
        const pew = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 0.85), woodMat);
        pew.position.set(px, 0.45, pz);
        group.add(pew);
      }
    }

    const stainedMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
    });
    const stainedWindow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 0.16), stainedMat);
    stainedWindow.position.set(0, 3.6, -halfD + 0.35);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 0.18), goldMat);
    crossV.position.set(0, 3.6, -halfD + 0.5);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.18), goldMat);
    crossH.position.set(0, 3.9, -halfD + 0.5);
    group.add(stainedWindow, crossV, crossH);

    relaxSpotX = 0;
    relaxSpotZ = -1.6;
    const prayerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    prayerRing.rotation.x = -Math.PI / 2;
    prayerRing.position.set(relaxSpotX, 0.05, relaxSpotZ);
    group.add(prayerRing);
  } else {
    // Safehouse lounge sofa & bed
    const sofa = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.0, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7 }),
    );
    sofa.position.set(-5.5, 0.5, -1);
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.85, 4.4),
      new THREE.MeshStandardMaterial({ map: textures.kenteMap, roughness: 0.65 }),
    );
    bed.position.set(6.2, 0.425, -4);
    group.add(sofa, bed);
    relaxSpotX = -5.5;
    relaxSpotZ = 0.6;
  }

  const clerkRig = createCharacterMesh(
    shadowTex,
    shopType === 'bank' ? 0x1e293b : shopType === 'armory' ? 0x475569 : 0xd97706,
    0x0f172a,
    0x6f4329,
    0x111827,
    shopType === 'club',
  );
  clerkRig.group.position.set(counterX, 0, counterZ - 1.4);
  group.add(clerkRig.group);

  const hemi = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 1.4);
  group.add(hemi);

  return {
    group,
    counterX,
    counterZ: counterZ + 2.0,
    exitX: 0,
    exitZ: halfD - 1.4,
    halfW: halfW - 1.0,
    halfD: halfD - 1.0,
    clerkRig,
    guardRig,
    vaultDoorPivot,
    vaultZoneX,
    vaultZoneZ,
    vaultLoot,
    alarmLight,
    eatSpotX,
    eatSpotZ: eatSpotZ !== undefined ? eatSpotZ + 1.4 : undefined,
    relaxSpotX,
    relaxSpotZ,
    discoLights,
  };
}

export function createStuntRampMesh(width: number, length: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-length * 0.5, 0);
  shape.lineTo(length * 0.5, 0);
  shape.lineTo(length * 0.5, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);

  const rampMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 });
  const mesh = new THREE.Mesh(geo, rampMat);
  g.add(mesh);

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.12, length * 0.94), deckMat);
  stripe.position.set(0, height * 0.5 + 0.04, 0);
  stripe.rotation.x = -Math.atan2(height, length);
  g.add(stripe);

  return g;
}

export function createCollectibleMesh(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.1, 8, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      metalness: 0.88,
      roughness: 0.16,
    }),
  );
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x16a34a,
      emissiveIntensity: 1.15,
      roughness: 0.12,
      metalness: 0.35,
    }),
  );
  g.add(ring, gem);
  return g;
}

export function createPickupDropMesh(kind: 'medkit' | 'armor' | 'ammo'): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'medkit' ? 0x10b981 : kind === 'armor' ? 0x38bdf8 : 0xfbbf24;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.8,
    roughness: 0.3,
    metalness: 0.35,
  });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.45), mat);
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.1, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 }),
  );
  g.add(crate, band);
  return g;
}

export function createWaypointBeacon(): THREE.Group {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 48, 14, 1, true), beamMat);
  beam.position.y = 24;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.4, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.24;

  g.add(beam, ring);
  return g;
}

export interface IssStage {
  group: THREE.Group;
  earthSphere: THREE.Mesh;
  solarWings: THREE.Group;
}

export function createIssStage(
  textures: WorldTextureSet,
  isSoftwareGl: boolean,
): IssStage {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.issMetalMap,
    metalness: 0.62,
    roughness: 0.32,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.78,
    roughness: 0.36,
  });
  const goldFoilMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.9,
    roughness: 0.2,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    map: textures.solarPanelMap,
    roughness: 0.24,
    metalness: 0.55,
  });
  const safetyGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.1,
  });

  // 1. Walkable Main Truss & Habitation Deck (-24..+24 X, -12..+12 Z)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(48, 0.6, 24), hullMat);
  deck.position.set(0, -0.3, 0);
  deck.receiveShadow = true;
  group.add(deck);

  // Glowing perimeter safety rails + Cupola observation window facing Earth (-Z)
  for (const rz of [-11.8, 11.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(47.6, 0.14, 0.18), safetyGlowMat);
    rail.position.set(0, 1.05, rz);
    group.add(rail);
  }
  for (const rx of [-23.8, 23.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 23.6), safetyGlowMat);
    rail.position.set(rx, 1.05, 0);
    group.add(rail);
  }

  // Central Telemetry Console & Columbus/Kibo Pressurized Lab Cylinders
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 2.4), darkMetalMat);
  consoleBase.position.set(0, 0.7, -4.0);
  const consoleScreen = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 0.18), safetyGlowMat);
  consoleScreen.position.set(0, 1.35, -2.75);
  group.add(consoleBase, consoleScreen);

  for (const [lx, col] of [[-15, 0xf59e0b], [15, 0x22c55e]] as Array<[number, number]>) {
    const moduleTube = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 6.2, 16), hullMat);
    moduleTube.rotation.z = Math.PI / 2;
    moduleTube.position.set(lx, 1.85, -9.2);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.15, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7 }),
    );
    band.rotation.z = Math.PI / 2;
    band.position.set(lx, 1.85, -9.2);
    group.add(moduleTube, band);
  }

  // Docked Orbital Return Pod at Airlock (Z = +9.5)
  const dockCollar = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 1.8, 16), darkMetalMat);
  dockCollar.position.set(0, 0.9, 9.5);
  const capsulePod = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.8, 14), hullMat);
  capsulePod.rotation.x = Math.PI / 2;
  capsulePod.position.set(0, 1.9, 13.5);
  const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.4, 14), goldFoilMat);
  heatShield.rotation.x = Math.PI / 2;
  heatShield.position.set(0, 1.9, 11.4);
  group.add(dockCollar, capsulePod, heatShield);

  // 2. Massive Golden Photovoltaic Solar Array Wings extending Port & Starboard
  const solarWings = new THREE.Group();
  const centralSpine = new THREE.Mesh(new THREE.BoxGeometry(108, 1.4, 1.6), darkMetalMat);
  centralSpine.position.set(0, 3.8, 0);
  solarWings.add(centralSpine);

  for (const side of [-1, 1]) {
    for (const offset of [31, 44]) {
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.14, 16.5), solarMat);
      wingL.position.set(side * offset, 3.8, 9.8);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.14, 16.5), solarMat);
      wingR.position.set(side * offset, 3.8, -9.8);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 36), goldFoilMat);
      strut.position.set(side * offset, 3.8, 0);
      solarWings.add(wingL, wingR, strut);
    }
  }
  group.add(solarWings);

  // 3. Enormous Sunlit 3D Planet Earth Suspended Beneath & Ahead of the ISS Cupola!
  const earthSphere = new THREE.Mesh(
    new THREE.SphereGeometry(215, 48, 32),
    new THREE.MeshStandardMaterial({
      map: textures.earthGlobeMap,
      roughness: 0.78,
      metalness: 0.04,
      emissive: 0x031838,
      emissiveIntensity: 0.16,
      fog: false,
    }),
  );
  earthSphere.position.set(0, -172, -230);
  const atmoHalo = new THREE.Mesh(
    new THREE.RingGeometry(217, 232, 48),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );
  atmoHalo.position.copy(earthSphere.position);
  atmoHalo.lookAt(0, 0, 0);
  group.add(earthSphere, atmoHalo);

  // Orbital Station Lighting
  const issHemi = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 1.35);
  group.add(issHemi);

  return { group, earthSphere, solarWings };
}

