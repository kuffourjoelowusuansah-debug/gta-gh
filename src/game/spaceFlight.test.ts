import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  EARTH_LANDING_LATLON,
  flightGeometry,
  HANDOVER_ALT_EARTH,
  HANDOVER_ALT_MOON,
  MOON_CENTER,
  planFlight,
  R_EARTH,
  R_MOON,
} from './spaceFlight';
import type { FlightBody } from './spaceFlight';

const geo = flightGeometry();
const routes: Array<[FlightBody, FlightBody]> = [
  ['earth', 'iss'],
  ['earth', 'moon'],
  ['iss', 'earth'],
  ['iss', 'moon'],
  ['moon', 'earth'],
  ['moon', 'iss'],
];
const launchSites: Array<[number, number]> = [EARTH_LANDING_LATLON, [28.39, -80.6], [48.86, 2.35], [35.68, 139.69]];

for (const [from, to] of routes) {
  for (const site of from === 'earth' ? launchSites : [EARTH_LANDING_LATLON]) {
    test(`flight ${from} → ${to} (launch ${site.join(',')}) is continuous and never goes through a planet`, () => {
      const segs = planFlight(from, to, site, geo);
      assert.ok(segs.length >= 2);
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        assert.ok(seg.duration > 0, `${seg.label} has a duration`);
        // Joins the next segment without a jump (no teleport between phases)
        if (i + 1 < segs.length) {
          seg.pos(1, a);
          segs[i + 1].pos(0, b);
          assert.ok(a.distanceTo(b) < 1.0, `${seg.label} → ${segs[i + 1].label} jump ${a.distanceTo(b).toFixed(2)} km`);
        }
        // Small steps everywhere and never under a surface
        let prev: THREE.Vector3 | null = null;
        for (let k = 0; k <= 400; k++) {
          const p = seg.pos(k / 400, new THREE.Vector3());
          const altE = p.length() - R_EARTH;
          const altM = p.distanceTo(MOON_CENTER) - R_MOON;
          assert.ok(altE > HANDOVER_ALT_EARTH - 0.01, `${seg.label} dips to ${altE.toFixed(1)} km above Earth`);
          assert.ok(altM > HANDOVER_ALT_MOON - 0.01, `${seg.label} dips to ${altM.toFixed(1)} km above the Moon`);
          if (prev) assert.ok(prev.distanceTo(p) < 8000, `${seg.label} jumps ${prev.distanceTo(p).toFixed(0)} km in one step`);
          prev = p;
        }
      }
      // Ends where the destination takes over
      const end = segs[segs.length - 1].pos(1, new THREE.Vector3());
      if (to === 'earth') assert.ok(Math.abs(end.length() - R_EARTH - HANDOVER_ALT_EARTH) < 0.5);
      if (to === 'moon') assert.ok(Math.abs(end.distanceTo(MOON_CENTER) - R_MOON - HANDOVER_ALT_MOON) < 0.5);
      if (to === 'iss') assert.ok(end.distanceTo(geo.issDock) < 0.01);
      // Departures start where the open-world climb ends
      const start = segs[0].pos(0, new THREE.Vector3());
      if (from === 'earth') assert.ok(Math.abs(start.length() - R_EARTH - HANDOVER_ALT_EARTH) < 0.5);
      if (from === 'moon') assert.ok(Math.abs(start.distanceTo(MOON_CENTER) - R_MOON - HANDOVER_ALT_MOON) < 0.5);
      if (from === 'iss') assert.ok(start.distanceTo(geo.issDock) < 0.01);
    });
  }
}
