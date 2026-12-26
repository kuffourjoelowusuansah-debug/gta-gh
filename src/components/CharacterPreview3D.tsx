import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CharacterRig, createCharacterMesh, lookForProfile } from '../game/models';
import type { CharacterProfile, WeaponId } from '../game/types';

interface CharacterPreview3DProps {
  profile: CharacterProfile;
  weapon: WeaponId;
  showArmor?: boolean;
}

function makeStudioShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export const CharacterPreview3D: React.FC<CharacterPreview3DProps> = ({
  profile,
  weapon,
  showArmor = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const targetYawRef = useRef<number>(0.42);
  const targetPitchRef = useRef<number>(0.18);
  const autoSpinRef = useRef<boolean>(true);
  const weaponRef = useRef<WeaponId>(weapon);
  const [contextLost, setContextLost] = useState(false);

  weaponRef.current = weapon;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = Math.max(240, container.clientWidth || 420);
    const h = Math.max(240, container.clientHeight || 420);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.2, 40);
    camera.position.set(0, 1.48, 3.55);
    camera.lookAt(0, 1.02, 0);

    // Three-point studio lighting with warm Ghana gold key & cyan rim
    const hemi = new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
    keyLight.position.set(2.8, 4.4, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
    fillLight.position.set(-3.2, 2.1, 1.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffb27a, 1.35);
    rimLight.position.set(-1.2, 3.0, -3.4);
    scene.add(rimLight);

    // Round of asphalt with white and yellow road paint
    const studioGroup = new THREE.Group();
    const pedestalGeo = new THREE.CylinderGeometry(0.88, 0.98, 0.14, 36);
    const pedestalMat = new THREE.MeshPhysicalMaterial({
      color: 0x2b3438,
      metalness: 0.1,
      roughness: 0.85,
      clearcoat: 0,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.07;
    pedestal.receiveShadow = true;

    const ringGeo = new THREE.TorusGeometry(0.89, 0.018, 10, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf5f8f4,
      emissive: 0xf5f8f4,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.005;

    const innerRingGeo = new THREE.TorusGeometry(0.66, 0.008, 8, 40);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0xffc928,
      emissive: 0xffc928,
      emissiveIntensity: 0.65,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.002;

    studioGroup.add(pedestal, ring, innerRing);
    scene.add(studioGroup);

    const shadowTex = makeStudioShadowTexture();
    const rig = createCharacterMesh(
      shadowTex,
      profile.shirtColor,
      profile.pantsColor,
      profile.skinColor,
      profile.hairColor,
      profile.hasSunglasses,
      profile.accentColor,
      lookForProfile(profile),
    );
    rig.applyProfile(profile);
    // Hide the terrain-height contact disc so feet sit flush on studio pedestal
    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry instanceof THREE.PlaneGeometry) {
          obj.visible = false;
        } else {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      }
    });
    rig.setWeapon(weapon);
    rig.armorVest.visible = showArmor;
    scene.add(rig.group);
    rigRef.current = rig;

    // Interactive 360 drag-to-orbit
    let dragging = false;
    let activePid: number | null = null;
    let lastX = 0;
    let lastY = 0;

    const handleDown = (e: PointerEvent) => {
      dragging = true;
      autoSpinRef.current = false;
      activePid = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };
    const handleMove = (e: PointerEvent) => {
      if (!dragging || (activePid !== null && e.pointerId !== activePid)) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYawRef.current += dx * 0.012;
      targetPitchRef.current = THREE.MathUtils.clamp(targetPitchRef.current + dy * 0.006, -0.1, 0.55);
    };
    const handleUp = (e: PointerEvent) => {
      if (activePid !== null && e.pointerId !== activePid) return;
      dragging = false;
      activePid = null;
    };

    renderer.domElement.addEventListener('pointerdown', handleDown);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);

    const ro = new ResizeObserver(() => {
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      if (nw <= 0 || nh <= 0) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let rafId = 0;
    let prevMs = performance.now();
    let elapsed = 0;
    let curYaw = targetYawRef.current;
    let curPitch = targetPitchRef.current;

    // start already holding the pose, not swinging into it with the gun trailing behind
    const holds = weaponRef.current !== 'fists';
    rig.rightArm.rotation.x = holds ? -0.92 : 0.08;
    rig.rightForearm.rotation.x = holds ? -0.35 : -0.22;
    rig.leftArm.rotation.x = holds ? -0.45 : -0.06;
    rig.leftForearm.rotation.x = holds ? -0.7 : -0.22;
    rig.torso.rotation.y = holds ? 0.16 : 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - prevMs) * 0.001, 0.05);
      prevMs = now;
      elapsed += dt;

      if (autoSpinRef.current) {
        targetYawRef.current += dt * 0.48;
      }

      curYaw = THREE.MathUtils.damp(curYaw, targetYawRef.current, 10, dt);
      curPitch = THREE.MathUtils.damp(curPitch, targetPitchRef.current, 10, dt);

      rig.group.rotation.y = curYaw;
      studioGroup.rotation.y = curYaw * 0.5;

      // Subtle hero idle stance & weapon ready pose
      const breathe = Math.sin(elapsed * 2.2) * 0.012;
      rig.hips.position.y = 0.92 + breathe;
      const armed = weaponRef.current !== 'fists';
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, armed ? -0.92 : 0.08 + breathe * 1.4, 10, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, armed ? -0.35 : -0.22, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, armed ? -0.45 : -0.06 - breathe * 1.4, 10, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, armed ? -0.7 : -0.22, 10, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, armed ? 0.16 : 0, 10, dt);

      const camDist = 3.35;
      camera.position.set(0, 1.15 + curPitch * 1.55, Math.cos(curPitch * 0.45) * camDist);
      camera.lookAt(0, 0.98, 0);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handleDown);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      rig.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      // phones allow very few of these at once: hand it back now, not whenever
      renderer.forceContextLoss();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
    };
    // Rebuild the studio when the body shape changes (female/male, hairstyle);
    // colour/weapon updates happen via the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(profile.female), profile.hairStyle ?? '', profile.outfitStyle]);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.applyProfile(profile);
    rig.setWeapon(weapon);
    rig.armorVest.visible = showArmor;
  }, [profile, weapon, showArmor]);

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-panel text-mist text-sm p-4 text-center">
        <div className="font-bold text-white mb-1">The 3D view stopped</div>
        <div>Leave this page and come back to see it again.</div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full select-none">
      <div
        ref={mountRef}
        data-testid="character-3d-preview"
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />
    </div>
  );
};
