// Landmarks: one big shape per island that you remember it by and can see from far down the road.
// A sandstone arch spans the braking zone into Redrock's first corner, a lit wheel turns over the
// Signal Quay finish, a windmill stands above the Ambergrove grid, a striped lighthouse sits off
// Coral Kite, container cranes lean over the Lanternport docks, a ski jump drops down the
// Pinewhistle slope and a pier runs out to sea off Sunset Strand. (Ember Hook has its volcano,
// built with the rest of its scenery.) Each is placed from a sample of the forward layout, so the
// same landmark stands in the same spot when the island is raced the other way round.
import { hexColor, mixColor, scaleColor } from './math3d.js';

/** Where each island's landmark goes: a sample as a fraction of the lap, a side and how far out. */
const SPOTS = {
  mesa: { kind: 'arch', at: 90 / 659, side: 1, out: 0, keep: 34 },
  quay: { kind: 'wheel', at: 50 / 437, side: 1, out: 36, keep: 40 },
  amber: { kind: 'windmill', at: 45 / 592, side: -1, out: 58, keep: 18 },
  coral: { kind: 'lighthouse', at: 0.5, side: 1, out: 0, keep: 0 },
  lantern: { kind: 'cranes', at: 0.36, side: -1, out: 30, keep: 34 },
  pine: { kind: 'skijump', at: 0.12, side: -1, out: 70, keep: 52 },
  strand: { kind: 'pier', at: 0.3, side: 1, out: 0, keep: 0 },
};

/**
 * The landmark's anchor on this layout: {kind, i (sample), side, x, z, heading, keep (radius the
 * other scenery stays clear of)}, or null for an island without one.
 */
export function landmarkSpot(track) {
  const def = track.def;
  const spot = SPOTS[def.baseId ?? def.id];
  if (!spot) return null;
  const n = track.n;
  const forward = Math.round(spot.at * n) % n;
  // A reversed layout runs the same samples backwards, so its left and right swap too.
  const i = def.reversed ? (n - forward) % n : forward;
  const side = def.reversed ? -spot.side : spot.side;
  const wall = Math.max(track.wallLeft[i], track.wallRight[i]);
  const lat = spot.out ? side * (wall + spot.out) : 0;
  return {
    kind: spot.kind, i, side, wall,
    x: track.xs[i] + track.nx[i] * lat,
    z: track.zs[i] + track.nz[i] * lat,
    heading: track.heading[i],
    keep: spot.keep,
  };
}

/** A square beam `t` thick from point a to point c, in the builder's current placement. */
function beam(b, a, c, t, color, glow = 0) {
  const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  // Two vectors across the beam, half its thickness long: u = d x h for a helper axis h (x for an
  // upright beam, y otherwise), then v = d x u.
  const hx = Math.abs(dy / len) > 0.9 ? 1 : 0, hy = 1 - hx;
  let ux = -dz * hy, uy = dz * hx, uz = dx * hy - dy * hx;
  const ul = (Math.hypot(ux, uy, uz) || 1) / (t * 0.5);
  ux /= ul; uy /= ul; uz /= ul;
  const vx = (dy * uz - dz * uy) / len, vy = (dz * ux - dx * uz) / len, vz = (dx * uy - dy * ux) / len;
  const corner = (p, su, sv) => [p[0] + ux * su + vx * sv, p[1] + uy * su + vy * sv, p[2] + uz * su + vz * sv];
  b.block([
    corner(a, -1, -1), corner(a, 1, -1), corner(a, 1, 1), corner(a, -1, 1),
    corner(c, -1, -1), corner(c, 1, -1), corner(c, 1, 1), corner(c, -1, 1),
  ], color, glow);
}

/** Redrock: a natural arch of banded sandstone over the road, its feet clear of both walls. */
function arch(b, track, s, random) {
  const rock = hexColor(track.def.colors.rock);
  const bands = [rock, scaleColor(mixColor(rock, hexColor('#f0b880'), 0.35), 1.05), scaleColor(rock, 0.86)];
  let wall = 0;
  for (let k = -4; k <= 4; k += 1) {
    const j = (s.i + k + track.n) % track.n;
    wall = Math.max(wall, track.wallLeft[j], track.wallRight[j]);
  }
  const wi = wall + 4, hi = wi * 0.72; // inner half-span and height
  const wo = wi + 10, ho = hi + 7; // outer: thick at the feet, thinner over the top
  b.place(s.x, 0, s.z, s.heading, 1);
  const steps = 20;
  const from = -0.14, to = Math.PI + 0.14; // the feet run into the ground
  const section = (a) => {
    const c = Math.cos(a), sn = Math.sin(a);
    const depth = 7 + 7 * (1 - Math.max(0, sn)); // along the road: deeper at the feet
    const inner = [wi * c, hi * sn], outer = [wo * c, ho * sn];
    return [
      [-depth / 2, inner[1], inner[0]], [depth / 2, inner[1], inner[0]],
      [depth / 2, outer[1], outer[0]], [-depth / 2, outer[1], outer[0]],
    ];
  };
  for (let k = 0; k < steps; k += 1) {
    const a0 = from + ((to - from) * k) / steps, a1 = from + ((to - from) * (k + 1)) / steps;
    const mid = Math.max(0, Math.sin((a0 + a1) / 2)) * (hi + ho) * 0.5;
    b.block([...section(a0), ...section(a1)], bands[Math.floor(mid / 6) % 3]);
  }
  // Boulders heaped at the feet and a few on the crest, so it reads as rock rather than a bridge.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      b.rock((random() - 0.5) * 14, -1, side * (wi + 4 + random() * 8), 4 + random() * 4, scaleColor(rock, 0.85 + random() * 0.2), random);
    }
  }
  for (let k = 0; k < 3; k += 1) {
    const a = 1.1 + k * 0.45;
    b.rock((random() - 0.5) * 4, ho * Math.sin(a) - 1, wo * Math.cos(a) * 0.92, 2.5 + random() * 2, bands[k % 3], random);
  }
  b.clearPlacement();
}

/** Signal Quay: a lit observation wheel on a plinth by the start straight, facing the road. */
function wheel(b, track, s, glows) {
  const R = 30, hub = R + 7, rims = 2, spokes = 16, segs = 36;
  const steel = hexColor('#dfe3ea');
  const bulbs = [hexColor('#ff3fa8'), hexColor('#ffd25a'), hexColor('#29e6ff')];
  const y0 = Math.max(0, track.heightAt(s.x, s.z));
  b.place(s.x, y0, s.z, s.heading, 1);
  b.box(0, 1, 0, 16, 2, 22, hexColor('#5a5b63'));
  // Local x runs along the road, so the wheel's face (the y-z plane) looks up the straight.
  const rim = (k, x) => {
    const a = (k / segs) * Math.PI * 2;
    return [x, hub + Math.sin(a) * R, Math.cos(a) * R];
  };
  for (const x of [-rims, rims]) {
    for (let k = 0; k < segs; k += 1) beam(b, rim(k, x), rim(k + 1, x), 0.7, steel);
    for (let k = 0; k < spokes; k += 1) beam(b, [x, hub, 0], rim(k * (segs / spokes), x), 0.3, steel);
  }
  b.cylinder(0, hub, 0, 1.6, rims * 2 + 1.4, 10, hexColor('#8d8f97'), 0, true);
  // The A-frame legs.
  for (const x of [-1, 1]) {
    beam(b, [x * 7, 2, -10], [x * rims, hub, 0], 1.1, steel);
    beam(b, [x * 7, 2, 10], [x * rims, hub, 0], 1.1, steel);
  }
  // Gondolas hang under every other spoke; bulbs ring the rims.
  for (let k = 0; k < spokes; k += 1) {
    const p = rim(k * (segs / spokes), 0);
    beam(b, [-rims, p[1], p[2]], [rims, p[1], p[2]], 0.3, steel);
    b.box(0, p[1] - 2.2, p[2], 2.6, 2.6, 2.4, bulbs[k % 3], 0.35);
  }
  for (let k = 0; k < segs; k += 1) {
    for (const x of [-rims - 0.4, rims + 0.4]) {
      const p = rim(k + 0.5, x);
      b.box(p[0], p[1], p[2], 0.6, 0.9, 0.9, bulbs[k % 3], 1);
    }
  }
  b.clearPlacement();
  const c = Math.cos(s.heading), sn = Math.sin(s.heading);
  for (let k = 0; k < segs; k += 2) {
    const a = (k / segs) * Math.PI * 2;
    const lz = Math.cos(a) * R;
    glows.push([s.x - sn * lz, y0 + hub + Math.sin(a) * R, s.z + c * lz, 3.2, bulbs[(k / 2) % 3], 0.55]);
  }
  glows.push([s.x, y0 + hub, s.z, 30, [1, 0.6, 0.8], 0.12]);
}

/** Ambergrove: a whitewashed windmill on the hill above the grid, sails turned to the road. */
function windmill(b, track, s, random) {
  const y0 = track.heightAt(s.x, s.z) - 0.5;
  const plaster = hexColor('#efe4cc');
  const timber = hexColor('#6b3e26');
  const canvas = hexColor('#f6efe0');
  b.place(s.x, y0, s.z, s.heading, 1.35);
  b.cylinder(0, 0, 0, 6, 18, 8, plaster, 0, false, 3.9);
  b.cylinder(0, 6.5, 0, 7.4, 0.6, 8, timber);
  b.cone(0, 18, 0, 4.6, 5.5, 8, hexColor('#8a2f22'));
  b.box(0, 1.6, -s.side * 5.5, 2.2, 3.2, 1.2, timber);
  for (const y of [9, 13]) b.box(0, y, -s.side * (5.6 - y * 0.1), 1.3, 1.6, 0.5, hexColor('#2a3140'));
  // The sails turn in the x-y plane on the side facing the road (local -z for a right-hand mill).
  const face = -s.side * 5.2, hub = 17;
  b.cylinder(0, hub, face * 0.85, 0.9, 2.6, 8, timber);
  const turn = 0.4 + random() * 0.3;
  for (let k = 0; k < 4; k += 1) {
    const a = turn + (k * Math.PI) / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const at = (r, w) => [ca * r - sa * w, hub + sa * r + ca * w, face];
    beam(b, at(0, 0), at(15, 0), 0.5, timber);
    b.quad(at(3, 0.3), at(14.5, 0.3), at(14.5, 2.8), at(3, 2.8), canvas);
    for (let r = 4; r <= 14; r += 2.5) beam(b, at(r, 0), at(r, 3), 0.18, timber);
  }
  b.clearPlacement();
}

/** Coral Kite: a red and white lighthouse on a rocky islet off the beach, its lamp lit. */
function lighthouse(b, track, s, random, glows) {
  // Walk out from the road on the landmark's side until the sea is deep enough.
  let x = s.x, z = s.z;
  for (const side of [s.side, -s.side]) {
    let found = false;
    for (let out = s.wall + 30; out < s.wall + 160; out += 6) {
      x = track.xs[s.i] + track.nx[s.i] * side * out;
      z = track.zs[s.i] + track.nz[s.i] * side * out;
      if (track.heightAt(x, z) < -2.5) { found = true; break; }
    }
    if (found) break;
  }
  const rock = hexColor(track.def.colors.rock);
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * Math.PI * 2;
    b.rock(x + Math.cos(a) * 6, -1.6, z + Math.sin(a) * 6, 4 + random() * 3, scaleColor(rock, 0.8 + random() * 0.3), random);
  }
  const red = hexColor('#d8322a'), white = hexColor('#f4f1ea');
  const base = 1.2, band = 6;
  for (let k = 0; k < 4; k += 1) {
    const r0 = 4 - k * 0.45, r1 = 4 - (k + 1) * 0.45;
    b.cylinder(x, base + k * band, z, r0, band, 12, k % 2 ? white : red, 0, false, r1);
  }
  const top = base + 4 * band;
  b.cylinder(x, top, z, 3.2, 0.6, 12, hexColor('#2a2c31'));
  b.cylinder(x, top + 0.6, z, 1.9, 3, 12, hexColor('#fff1b0'), 1);
  b.cone(x, top + 3.6, z, 2.4, 2.4, 12, red);
  glows.push([x, top + 2, z, 16, [1, 0.92, 0.6], 0.5]);
}

/** Lanternport: two container cranes leaning out over the water, with boxes stacked under them. */
function cranes(b, track, s, random, glows) {
  const blue = hexColor('#2f6fd8'), boxes = ['#d8322a', '#2fa36b', '#e8a21a', '#3a7bd5', '#8a5cd8'].map(hexColor);
  b.place(s.x, 0, s.z, s.heading, 1);
  for (const along of [-18, 18]) {
    for (const lx of [along - 5, along + 5]) {
      for (const lz of [-7, 7]) beam(b, [lx, 0, lz], [lx, 30, lz], 1.2, blue);
    }
    beam(b, [along - 5, 30, -7], [along - 5, 30, 7], 1.2, blue);
    beam(b, [along + 5, 30, -7], [along + 5, 30, 7], 1.2, blue);
    // The boom reaches back over the road side and out over the water.
    const out = s.side * 34;
    for (const lx of [along - 3, along + 3]) beam(b, [lx, 32, -s.side * 14], [lx, 32, out], 1.0, blue);
    beam(b, [along - 3, 32, out], [along + 3, 32, out], 1.0, blue);
    b.box(along, 36, 0, 8, 8, 8, hexColor('#e8e2d0'));
    b.box(along, 31, out * 0.5, 4, 2.5, 4, hexColor('#2a2c31'));
    b.box(along, 40.5, 0, 0.6, 1, 0.6, hexColor('#ff3030'), 1);
  }
  for (let k = 0; k < 14; k += 1) {
    const lx = -26 + (k % 7) * 8.5, lz = (k < 7 ? -1 : 1) * 3.2;
    const stack = 1 + Math.floor(random() * 3);
    for (let h = 0; h < stack; h += 1) b.box(lx, 1.3 + h * 2.6, lz, 6.1, 2.5, 2.4, boxes[Math.floor(random() * boxes.length)]);
  }
  b.clearPlacement();
  glows.push([s.x, 42, s.z, 4, [1, 0.2, 0.2], 0.7]);
}

/** Pinewhistle: a ski jump down the slope beside the track, its take-off lit. */
function skiJump(b, track, s) {
  const y0 = track.heightAt(s.x, s.z);
  const timber = hexColor('#5a3a26'), snow = hexColor('#f4f7fb');
  b.place(s.x, y0 - 1, s.z, s.heading, 1);
  // The in-run: a ramp from a tower 40 m up down to the take-off lip.
  const top = 40, length = 70, w = 5;
  b.block([
    [-length / 2, top - 1.5, -w], [length / 2, 3, -w], [length / 2, 3, w], [-length / 2, top - 1.5, w],
    [-length / 2, top, -w], [length / 2, 4.5, -w], [length / 2, 4.5, w], [-length / 2, top, w],
  ], snow);
  for (let k = 0; k <= 4; k += 1) {
    const lx = -length / 2 + (k * length) / 5;
    const h = top - (k * (top - 4)) / 5;
    for (const lz of [-w + 0.6, w - 0.6]) beam(b, [lx, 0, lz], [lx, h - 1.5, lz], 0.9, timber);
  }
  b.box(-length / 2 - 3, top + 3, 0, 7, 8, 12, hexColor('#c43a2a'));
  b.box(length / 2 + 1, 4.6, 0, 3, 0.4, w * 2.2, hexColor('#ff4b4b'), 0.6);
  b.clearPlacement();
}

/** Sunset Strand: a timber pier from the beach out over the sea, lamps along it, a pavilion at the end. */
function pier(b, track, s, glows) {
  // Find the shore on whichever side the sea is.
  let shore = null, dir = s.side;
  for (const side of [s.side, -s.side]) {
    for (let out = s.wall + 6; out < s.wall + 140; out += 3) {
      const x = track.xs[s.i] + track.nx[s.i] * side * out, z = track.zs[s.i] + track.nz[s.i] * side * out;
      if (track.heightAt(x, z) < -0.6) { shore = out; dir = side; break; }
    }
    if (shore !== null) break;
  }
  if (shore === null) return;
  const deck = hexColor('#9a6a42'), post = hexColor('#5a3a26');
  const x0 = track.xs[s.i], z0 = track.zs[s.i];
  b.place(x0, 0, z0, s.heading, 1);
  const from = dir * (shore - 14), to = dir * (shore + 70);
  b.box(0, 1.2, (from + to) / 2, 7, 0.5, Math.abs(to - from), deck);
  for (let k = 0; k <= 14; k += 1) {
    const lz = from + ((to - from) * k) / 14;
    for (const lx of [-3, 3]) b.box(lx, -1.5, lz, 0.6, 5.4, 0.6, post);
    if (k % 3 === 1) {
      b.box(3.2, 3.6, lz, 0.25, 4.4, 0.25, hexColor('#2a2c31'));
      b.box(3.2, 5.9, lz, 0.7, 0.7, 0.7, hexColor('#ffd98a'), 1);
    }
  }
  b.box(0, 3.6, to, 12, 4.4, 10, hexColor('#f1ece0'));
  b.box(0, 6.3, to, 13.5, 1, 11.5, hexColor('#d8322a'));
  b.clearPlacement();
  const c = Math.cos(s.heading), sn = Math.sin(s.heading);
  for (let k = 1; k <= 14; k += 3) {
    const lz = from + ((to - from) * k) / 14;
    glows.push([x0 + c * 3.2 - sn * lz, 5.9, z0 + sn * 3.2 + c * lz, 3, [1, 0.85, 0.55], 0.6]);
  }
}

/** Build this island's landmark into `b`, adding its lights to `glows`. Needs track.heightAt. */
export function buildLandmark(b, track, glows, random) {
  const s = landmarkSpot(track);
  if (!s) return;
  switch (s.kind) {
    case 'arch': arch(b, track, s, random); break;
    case 'wheel': wheel(b, track, s, glows); break;
    case 'windmill': windmill(b, track, s, random); break;
    case 'lighthouse': lighthouse(b, track, s, random, glows); break;
    case 'cranes': cranes(b, track, s, random, glows); break;
    case 'skijump': skiJump(b, track, s); break;
    case 'pier': pier(b, track, s, glows); break;
    default: break;
  }
}
