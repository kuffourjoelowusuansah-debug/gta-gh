import type * as THREE from 'three';

/**
 * The graphics chip keeps positions with about seven digits. Tokyo is 280 km from the middle of the map, so a road
 * stored with map positions can only sit on a 3 cm grid there, and shakes and flickers as the camera moves.
 * Anything stored that way is measured from a point nearby instead, and the mesh itself is put at that point.
 */
export const nearby = (v: number) => Math.round(v / 64) * 64;

/** Same place in the world, but with its shape measured from a point close to it. */
export function recentre<T extends THREE.Mesh>(mesh: T): T {
  const p = mesh.geometry.attributes.position;
  if (!p?.count) return mesh;
  const x = nearby(p.getX(0));
  const z = nearby(p.getZ(0));
  if (!x && !z) return mesh;
  mesh.geometry.translate(-x, 0, -z);
  mesh.position.x += x;
  mesh.position.z += z;
  return mesh;
}
