import * as THREE from 'three';
import type { BuildingCollider, VehicleSpec, WeaponId } from './types';
import type { WorldTextureSet } from './textures';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  headlightMeshes: THREE.Mesh[];
  taillightMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  chassisGroup: THREE.Group;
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
  armorVest: THREE.Mesh;
  weaponGroup: THREE.Group;
  setWeapon: (weapon: WeaponId) => void;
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
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 2;
  return mesh;
}

// Multi-part sculpted vehicle with wheel arches, grille, interior cabin, 5-spoke alloys & calipers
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
  const isSuv = spec.kind === 'cruiser';
  const isSport = spec.kind === 'banshee' || spec.kind === 'cheetah';
  const wheelRadius = isSuv ? 0.43 : 0.34;
  const groundClearance = isSuv ? 0.34 : 0.19;
  const hoodY = groundClearance + (isSuv ? 0.72 : 0.54);
  const roofY = groundClearance + spec.height - 0.12;
  const trunkY = hoodY + (isSuv ? 0.42 : 0.1);

  const profile = new THREE.Shape();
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

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: spec.width - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -(spec.width - 0.2) * 0.5);
  bodyGeo.rotateY(-Math.PI / 2);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = !isSoftwareGl;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.46, 0.07, halfL * 0.62), paintMat);
  hoodBulge.position.set(0, hoodY + 0.04, halfL * 0.55);
  hoodBulge.rotation.x = 0.07;
  chassisGroup.add(hoodBulge);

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

  for (const sx of [-halfW + 0.02, halfW - 0.02]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, spec.length * 0.46), darkTrimMat);
    skirt.position.set(sx, groundClearance + 0.04, 0);
    chassisGroup.add(skirt);

    for (const wz of [halfL * 0.62, -halfL * 0.62]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(wheelRadius + 0.09, 0.055, 8, 14, Math.PI),
        isSuv ? matteRubberMat : paintMat,
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(sx, wheelRadius, wz);
      chassisGroup.add(arch);
    }
  }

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

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    metalness: 0.22,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });
  const cabinGlass = new THREE.Mesh(glassGeo, glassMat);
  chassisGroup.add(cabinGlass);

  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.8 });
  for (const sx of [-0.36, 0.36]) {
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.14), seatMat);
    backrest.position.set(sx, hoodY + 0.2, -0.22);
    backrest.rotation.x = -0.2;
    chassisGroup.add(backrest);
  }

  for (const mx of [-halfW + 0.04, halfW - 0.04]) {
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, roofY - hoodY - 0.04, 0.1), matteRubberMat);
    bPillar.position.set(mx, (roofY + hoodY) * 0.5, -0.14);
    chassisGroup.add(bPillar);

    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.2), chromeMat);
    doorHandle.position.set(mx + (mx > 0 ? 0.04 : -0.04), hoodY - 0.08, -0.08);
    chassisGroup.add(doorHandle);
  }

  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.56, 0.22, 0.12), matteRubberMat);
  grilleRecess.position.set(0, groundClearance + 0.24, halfL - 0.02);
  chassisGroup.add(grilleRecess);

  const grilleChrome = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.6, 0.04, 0.13), chromeMat);
  grilleChrome.position.set(0, groundClearance + 0.36, halfL - 0.01);
  chassisGroup.add(grilleChrome);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.09, 0.44), darkTrimMat);
  splitter.position.set(0, groundClearance + 0.02, halfL - 0.08);
  chassisGroup.add(splitter);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.9, 0.14, 0.3), darkTrimMat);
  diffuser.position.set(0, groundClearance + 0.06, -halfL + 0.04);
  chassisGroup.add(diffuser);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.16, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.4 }),
  );
  plate.position.set(0, groundClearance + 0.28, -halfL - 0.02);
  chassisGroup.add(plate);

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
    chassisGroup.add(rack);

    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14), matteRubberMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, trunkY - 0.04, -halfL - 0.1);
    chassisGroup.add(spare);
  }

  const exhaustXs = isSport ? [-0.58, -0.44, 0.44, 0.58] : [-0.5, 0.5];
  for (const ex of exhaustXs) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, groundClearance + 0.1, -halfL - 0.04);
    chassisGroup.add(pipe);
  }

  for (const mx of [-halfW - 0.04, halfW + 0.04]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.16), paintMat);
    mirror.position.set(mx, hoodY + 0.12, halfL * 0.24);
    chassisGroup.add(mirror);
  }

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7ed,
    emissiveIntensity: 2.1,
    roughness: 0.1,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  for (const hx of [-halfW * 0.66, halfW * 0.66]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.12), matteRubberMat);
    housing.position.set(hx, hoodY - 0.12, halfL - 0.02);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.11), headlightMat);
    hl.position.set(hx, hoodY - 0.12, halfL);
    chassisGroup.add(housing, hl);
    headlightMeshes.push(hl);
  }

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff1e42,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.84, 0.075, 0.08), taillightMat);
  tailBar.position.set(0, trunkY - 0.13, -halfL - 0.01);
  chassisGroup.add(tailBar);

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (spec.isPolice) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.02, 0.36, spec.length * 0.42), darkTrimMat);
    stripe.position.set(0, groundClearance + 0.34, -0.05);
    chassisGroup.add(stripe);

    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.16), matteRubberMat);
    pushBar.position.set(0, groundClearance + 0.25, halfL + 0.08);
    chassisGroup.add(pushBar);

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.28), darkTrimMat);
    barBase.position.set(0, roofY + 0.05, -halfL * 0.1);
    chassisGroup.add(barBase);

    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff1133, emissiveIntensity: 2.4 }),
    );
    sirenRed.position.set(-0.34, roofY + 0.11, -halfL * 0.1);
    chassisGroup.add(sirenRed);

    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1166ff, emissiveIntensity: 2.4 }),
    );
    sirenBlue.position.set(0.34, roofY + 0.11, -halfL * 0.1);
    chassisGroup.add(sirenBlue);
  }

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.18, metalness: 0.92 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.78 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.4 });

  const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.29, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimBarrelGeo = new THREE.CylinderGeometry(wheelRadius * 0.65, wheelRadius * 0.65, 0.26, 14);
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.5, wheelRadius * 0.5, 0.12, 12);
  rotorGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.3, 0.055, wheelRadius * 1.15);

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

    const tire = new THREE.Mesh(tireGeo, tireMat);
    const barrel = new THREE.Mesh(rimBarrelGeo, matteRubberMat);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    wheelSpinGroup.add(tire, barrel, rotor);

    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      wheelSpinGroup.add(spoke);
    }
    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.31, 8), rimMat);
    centerCap.rotation.z = Math.PI / 2;
    wheelSpinGroup.add(centerCap);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.11), caliperMat);
    caliper.position.set(wx > 0 ? -0.02 : 0.02, 0.04, -wheelRadius * 0.32);

    steerPivot.add(wheelSpinGroup, caliper);
    root.add(steerPivot);

    wheels.push(wheelSpinGroup);
    if (isFront) frontSteerPivots.push(steerPivot);
  }

  root.add(createContactShadowDisc(shadowTex, spec.width * 0.68, spec.length * 0.58, 0.58));

  return {
    group: root,
    wheels,
    frontSteerPivots,
    headlightMeshes,
    taillightMat,
    paintMat,
    sirenRed,
    sirenBlue,
    chassisGroup,
  };
}

// Fully Articulated Character with knees, elbows, torso twist, armor vest, and 5 weapons
export function createCharacterMesh(
  shadowTex: THREE.CanvasTexture,
  shirtColor: number,
  pantsColor: number,
  skinColor = 0xd69e72,
  hairColor = 0x2b1b12,
  hasSunglasses = true,
): CharacterRig {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.58 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.78 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.25 });

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), pantsMat);
  pelvis.position.y = -0.04;
  hips.add(pelvis);

  const torso = new THREE.Group();
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.52, 12), shirtMat);
  chest.scale.set(1.05, 1, 0.66);
  chest.position.y = 0.26;
  chest.castShadow = true;
  torso.add(chest);

  const armorVest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.28), vestMat);
  armorVest.position.y = 0.27;
  armorVest.visible = false;
  torso.add(armorVest);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.52;
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), skinMat);
  neck.position.y = 0.03;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), skinMat);
  head.position.y = 0.15;
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 0.17, -0.02);
  headGroup.add(hair);

  if (hasSunglasses) {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.055, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.7, roughness: 0.08 }),
    );
    shades.position.set(0, 0.16, 0.12);
    headGroup.add(shades);
  }

  const makeArm = (side: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.25, 0.45, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), shirtMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.24, 10), shirtMat);
    upperArm.position.y = -0.12;
    armPivot.add(shoulder, upperArm);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.24, 0);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.23, 10), skinMat);
    forearm.position.y = -0.12;
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.095), skinMat);
    fist.position.set(0, -0.25, 0.01);
    forearmPivot.add(elbow, forearm, fist);

    armPivot.add(forearmPivot);
    torso.add(armPivot);
    return { armPivot, forearmPivot };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);

  const makeLeg = (side: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.105, -0.04, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.066, 0.4, 10), pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.4, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.4, 10), pantsMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.095, 0.25), shoeMat);
    shoe.position.set(0, -0.43, 0.045);
    shinPivot.add(shin, shoe);

    legPivot.add(shinPivot);
    hips.add(legPivot);
    return { legPivot, shinPivot };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);

  // Switchable 3D Weapon Models attached to rightForearm
  const gunDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.82, roughness: 0.28 });
  const gunWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.7 });
  const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.88, roughness: 0.22 });
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.25, 0.02);
  weaponGroup.rotation.x = Math.PI * 0.48;

  // Pistol
  const pistolMesh = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.24), gunDarkMat);
  pSlide.position.set(0, 0.02, 0.1);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.06), gunDarkMat);
  pGrip.position.set(0, -0.04, 0.02);
  pGrip.rotation.x = 0.2;
  pistolMesh.add(pSlide, pGrip);

  // Micro SMG
  const smgMesh = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.34), gunDarkMat);
  sBody.position.set(0, 0.02, 0.14);
  const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.05), gunDarkMat);
  sMag.position.set(0, -0.08, 0.14);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), gunDarkMat);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.03, 0.34);
  smgMesh.add(sBody, sMag, sBarrel);

  // Breacher Shotgun
  const shotgunMesh = new THREE.Group();
  const shReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.42), gunDarkMat);
  shReceiver.position.set(0, 0.02, 0.14);
  const shBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 8), gunDarkMat);
  shBarrel.rotation.x = Math.PI / 2;
  shBarrel.position.set(0, 0.045, 0.34);
  const shPump = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.065, 0.22), gunWoodMat);
  shPump.position.set(0, -0.01, 0.34);
  shotgunMesh.add(shReceiver, shBarrel, shPump);

  // Apex Carbine Rifle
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

  weaponGroup.add(pistolMesh, smgMesh, shotgunMesh, rifleMesh);
  rightA.forearmPivot.add(weaponGroup);

  const setWeapon = (weapon: WeaponId) => {
    pistolMesh.visible = weapon === 'pistol';
    smgMesh.visible = weapon === 'smg';
    shotgunMesh.visible = weapon === 'shotgun';
    rifleMesh.visible = weapon === 'rifle';
  };
  setWeapon('fists');

  root.add(createContactShadowDisc(shadowTex, 0.44, 0.44, 0.48));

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
    armorVest,
    weaponGroup,
    setWeapon,
  };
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
    tier2.castShadow = !isSoftwareGl;
    tier2.receiveShadow = true;

    const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, b.height * 0.2, d * 0.72), capMat);
    cap.position.y = b.height * 0.88 - 1.0;
    cap.castShadow = !isSoftwareGl;
    group.add(tier1, tier2, cap);
    return group;
  }

  if (b.style === 'lodge') {
    const timberMat = new THREE.MeshStandardMaterial({ map: textures.woodDeckMap, color: 0xc29b6f, roughness: 0.8 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
    });

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 2.2, d + 0.8), stoneMat);
    foundation.position.y = 0.6;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.68, d), timberMat);
    cabin.position.y = b.height * 0.34 + 1.2;
    cabin.castShadow = !isSoftwareGl;
    cabin.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, 4.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height * 0.68 + 3.2;
    roof.castShadow = !isSoftwareGl;

    const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 2.1, d * 0.55), winMat);
    win.position.y = 3.5;

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.5, 1.6), stoneMat);
    chimney.position.set(w * 0.25, b.height + 1.2, d * 0.2);

    group.add(foundation, cabin, roof, win, chimney);
    return group;
  }

  if (b.style === 'diner') {
    const stuccoMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.55 });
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

    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 8.5, 8), trimMat);
    signPost.position.set(w * 0.5 + 1.5, 4.2, d * 0.4);
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 3.6), trimMat);
    signBox.position.set(w * 0.5 + 1.5, 7.6, d * 0.4);

    group.add(body, canopy, windows, signPost, signBox);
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
      emissiveIntensity: 0.4,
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

  if (b.style === 'lighthouse') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 2.8,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 4.0, 16), whiteMat);
    base.position.y = 1.6;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.3, 8.0, 16), redMat);
    band1.position.y = 7.6;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.5, 8.0, 16), whiteMat);
    band2.position.y = 15.6;
    const band3 = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.8, 5.0, 16), redMat);
    band3.position.y = 22.0;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.6, 16), darkMat);
    gallery.position.y = 24.8;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.6, 14), lanternMat);
    lantern.position.y = 26.2;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.8, 16), darkMat);
    cap.position.y = 28.4;

    group.add(base, band1, band2, band3, gallery, lantern, cap);
    return group;
  }

  if (b.style === 'lifeguard') {
    const deckMat = new THREE.MeshStandardMaterial({ map: textures.woodDeckMap, roughness: 0.82 });
    const hutMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.38 });

    for (const px of [-1.25, 1.25]) {
      for (const pz of [-1.25, 1.25]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), deckMat);
        post.position.set(px, 1.1, pz);
        group.add(post);
      }
    }
    const platform = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 3.4), deckMat);
    platform.position.y = 2.2;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 3.3), deckMat);
    rail.position.y = 2.95;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.85, 2.3), hutMat);
    cabin.position.y = 3.2;
    cabin.castShadow = !isSoftwareGl;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.25, 0.92, 4), trimMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.55;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.08, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }),
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.set(1.2, 3.2, 0);
    const rampStair = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 2.4), deckMat);
    rampStair.position.set(0, 1.1, 1.9);
    rampStair.rotation.x = -0.68;
    group.add(platform, rail, cabin, roof, ring, rampStair);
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
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const lobbyGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 1.0,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), facadeMat);
    base.position.y = b.height * 0.5;
    base.castShadow = !isSoftwareGl;
    base.receiveShadow = true;
    group.add(base);

    const lobby = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.4, d * 0.72), lobbyGlassMat);
    lobby.position.set(w * 0.5 - 0.3, 1.7, 0);
    group.add(lobby);

    for (let pz = -d * 0.42; pz <= d * 0.42; pz += d * 0.28) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 3.6, 8), concreteMat);
      col.position.set(w * 0.5 + 1.9, 1.8, pz);
      group.add(col);
    }

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.32, d * 0.72),
      new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.38 }),
    );
    canopy.position.set(w * 0.5 + 1.6, 3.65, 0);
    group.add(canopy);

    const levels = Math.floor((b.height - 5) / 4.2);
    for (let lv = 1; lv <= levels; lv++) {
      const by = 3.8 + lv * 3.8;
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, d * 0.42), concreteMat);
      balcony.position.set(w * 0.5 + 0.55, by, 0);
      group.add(balcony);

      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.75, d * 0.4),
        new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.1, transparent: true, opacity: 0.45 }),
      );
      rail.position.set(w * 0.5 + 0.55, by + 0.45, 0);
      group.add(rail);
    }

    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.8, d * 0.72), facadeMat);
    crown.position.y = b.height + 1.4;
    const finBlade = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.4, 0.5), trimMat);
    finBlade.position.set(w * 0.45, b.height + 2.4, 0);
    const neonBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.45, d + 0.24), trimMat);
    neonBand.position.y = b.height - 0.35;
    group.add(crown, finBlade, neonBand);
    return group;
  }

  if (b.style === 'villa') {
    const stuccoMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.56 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.terracottaMap,
      roughness: 0.68,
    });

    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(w, b.height * 0.75, d * 0.8), stuccoMat);
    mainWing.position.y = b.height * 0.375;
    mainWing.castShadow = !isSoftwareGl;
    group.add(mainWing);

    for (const pz of [-6.5, -2.5, 2.5, 6.5]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, b.height * 0.75, 10), trimMat);
      pillar.position.set(-w * 0.5 - 1.5, b.height * 0.375, pz);
      group.add(pillar);
    }
    const terraceDeck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.35, d * 0.62), trimMat);
    terraceDeck.position.set(-w * 0.5 - 1.2, b.height * 0.74, 0);
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, b.height * 0.45, d * 0.58), stuccoMat);
    upperWing.position.y = b.height * 0.88;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.52, 3.6, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.height + 2.2;

    const poolCoping = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.25, 19.4), trimMat);
    poolCoping.position.set(-w * 0.5 - 8.5, 0.05, 0);
    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.32, 18),
      new THREE.MeshPhysicalMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.35,
        roughness: 0.06,
        clearcoat: 1.0,
      }),
    );
    pool.position.set(-w * 0.5 - 8.5, 0.14, 0);
    group.add(terraceDeck, upperWing, roof, poolCoping, pool);
    return group;
  }

  // Downtown Skyscraper
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.skyscraperMap,
    bumpMap: textures.skyscraperBump,
    bumpScale: 0.14,
    emissive: 0xffffff,
    emissiveMap: textures.skyscraperEmissive,
    emissiveIntensity: 0.55,
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 0.85,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.78,
    roughness: 0.32,
  });

  const podiumH = 5.4;
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.2, podiumH, d + 1.2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 }),
  );
  podium.position.y = podiumH * 0.5;
  group.add(podium);

  const lowerH = b.height * 0.68;
  const upperH = b.height * 0.32;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), glassMat);
  lower.position.y = lowerH * 0.5;
  lower.castShadow = !isSoftwareGl;
  lower.receiveShadow = true;
  group.add(lower);

  for (const cxOff of [-w * 0.49, w * 0.49]) {
    for (const czOff of [-d * 0.49, d * 0.49]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, lowerH, 1.1), frameMat);
      pier.position.set(cxOff, lowerH * 0.5, czOff);
      group.add(pier);
    }
  }

  const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, upperH, d * 0.78), glassMat);
  upper.position.y = lowerH + upperH * 0.5;
  upper.castShadow = !isSoftwareGl;
  group.add(upper);

  const crownAccent = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.8, 0.55, d * 0.8),
    new THREE.MeshStandardMaterial({
      color: b.accentColor,
      emissive: b.accentColor,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    }),
  );
  crownAccent.position.y = b.height - 0.3;

  const mechBox = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 2.8, d * 0.36), frameMat);
  mechBox.position.set(-w * 0.14, b.height + 1.4, -d * 0.12);

  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.8, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }),
  );
  helipad.position.set(w * 0.14, b.height + 0.1, d * 0.12);

  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.45, 8.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 }),
  );
  spire.position.set(-w * 0.14, b.height + 5.6, -d * 0.12);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff1133, emissiveIntensity: 2.5 }),
  );
  beacon.position.set(-w * 0.14, b.height + 9.9, -d * 0.12);

  group.add(crownAccent, mechBox, helipad, spire, beacon);
  return group;
}

export function createYachtMesh(): THREE.Group {
  const yacht = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.14, clearcoat: 1.0 });
  const teakMat = new THREE.MeshStandardMaterial({ color: 0x92643b, roughness: 0.62 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.06, metalness: 0.35, clearcoat: 1.0 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });

  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.8, -9.5);
  hullShape.lineTo(2.8, -9.5);
  hullShape.lineTo(2.9, 3.0);
  hullShape.quadraticCurveTo(2.2, 9.2, 0, 12.2);
  hullShape.quadraticCurveTo(-2.2, 9.2, -2.9, 3.0);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 2.1,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.18,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 1.65;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.2, 16.2), teakMat);
  deck.position.set(0, 1.78, -0.8);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.85, 9.8), hullMat);
  cabin.position.set(0, 2.72, -1.2);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.95, 4.8), glassMat);
  bridgeGlass.position.set(0, 2.95, 1.7);
  const flybridge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 5.2), stripeMat);
  flybridge.position.set(0, 4.05, -1.4);
  const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.4, 8), chromeMat);
  radarMast.position.set(0, 5.4, -1.2);
  const radarDome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), hullMat);
  radarDome.scale.set(1.2, 0.65, 1.2);
  radarDome.position.set(0, 6.6, -1.2);

  yacht.add(hull, deck, cabin, bridgeGlass, flybridge, radarMast, radarDome);
  return yacht;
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
    new THREE.TorusGeometry(0.62, 0.1, 10, 20),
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
      color: 0xf43f5e,
      emissive: 0xf43f5e,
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
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 48, 16, 1, true), beamMat);
  beam.position.y = 24;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.4, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.24;

  g.add(beam, ring);
  return g;
}
