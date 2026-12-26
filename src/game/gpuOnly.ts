import type * as THREE from 'three';

/**
 * Scenery that never changes once built does not need two copies: the graphics chip keeps its own, so the one in the
 * game's memory is let go the moment it has been handed over. Only for things that can be built again from scratch,
 * since the graphics chip can lose its copy (see `webglcontextrestored`).
 */
export function gpuOnly(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const parts = Object.values(geometry.attributes) as THREE.BufferAttribute[];
  if (geometry.index) parts.push(geometry.index);
  for (const a of parts) a.onUpload(letGo);
  return geometry;
}

function letGo(this: THREE.BufferAttribute) {
  this.array = this.array.slice(0, 0) as THREE.TypedArray;
}
