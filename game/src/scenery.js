// Each island around its circuit: terrain shaped by distance from the track (beaches sinking into
// the sea, ash hills, snowy slopes, a flat harbour of quays, red canyon terraces, rolling autumn
// hills), distant mountains, and the props that tell the islands apart: palms and sailboats, a
// smoking volcano and lava, pines and cabins, lit towers, street lamps and lanterns, cacti, buttes
// and rock spires, autumn trees, hay bales and barns. Grandstands line every start straight, and
// each island's landmark (landmarks.js) stands where the rest of the props keep clear of it.
import { MeshBuilder } from './meshBuilder.js';
import { buildLandmark, landmarkSpot } from './landmarks.js';
import { createRandom, fbm, valueNoise } from './random.js';
import { distanceToTrack, nearestSample } from './track.js';
import { atlasUV } from './textures.js';
import { hexColor, mixColor, scaleColor } from './math3d.js';
import { SPRITE_STRIDE } from './renderer.js';

const GROUND_CELL = 9;
const MARGIN = 520;

/** Height of the ground at (x, z) for a biome, with `d` the distance to the centre line. */
function groundHeight(track, x, z, d) {
  const def = track.def;
  const flat = track.halfWidth + def.runoff + 6;
  const beyond = Math.max(0, d - flat);
  const n = fbm(x, z, 140, 11);
  switch (def.biome) {
    case 'beach': {
      const shore = 26 + n * 55;
      if (beyond < shore) return -0.25 + Math.max(0, beyond - shore * 0.4) * 0.02 * (n - 0.3);
      return -0.25 - Math.min(9, (beyond - shore) * 0.14);
    }
    case 'volcano':
      return -0.25 + Math.pow(beyond / 60, 1.4) * (6 + n * 26) + valueNoise(x, z, 23, 5) * Math.min(1, beyond / 30) * 3;
    case 'snow':
      return -0.25 + Math.pow(beyond / 70, 1.3) * (10 + n * 34) + valueNoise(x, z, 31, 3) * Math.min(1, beyond / 20) * 2.5;
    case 'harbour': {
      const quay = 70 + n * 50;
      return beyond < quay ? -0.25 : -4;
    }
    case 'desert': {
      // Canyon terraces: flat shelves of red rock with steep steps between them.
      const raw = Math.pow(beyond / 55, 1.25) * (8 + n * 46);
      const step = 7;
      const f = (raw % step) / step;
      return -0.25 + Math.floor(raw / step) * step + step * Math.max(0, (f - 0.78) / 0.22);
    }
    case 'forest':
      return -0.25 + Math.pow(beyond / 80, 1.2) * (4 + n * 20) + valueNoise(x, z, 41, 7) * Math.min(1, beyond / 25) * 3;
    default:
      return -0.25;
  }
}

function groundColor(track, h, d, x, z, random) {
  const c = track.def.colors;
  const def = track.def;
  const n = valueNoise(x, z, 37, 8);
  const flat = track.halfWidth + def.runoff;
  if (d < flat + 2) return [hexColor(c.runoff), 0];
  let near = hexColor(c.groundNear), far = hexColor(c.groundFar), alt = hexColor(c.groundAlt);
  let color = mixColor(near, far, Math.min(1, (d - flat) / 90));
  color = mixColor(color, alt, n * 0.6);
  let glow = 0;
  switch (def.biome) {
    case 'beach':
      if (h < -0.6) color = mixColor(hexColor('#e8d8a8'), hexColor('#c9b57d'), Math.min(1, -h / 4));
      break;
    case 'volcano': {
      // Glowing cracks of lava in the low ground.
      const crack = valueNoise(x, z, 19, 21);
      if (d > flat + 25 && crack > 0.78 && h < 8) {
        color = hexColor(c.lava);
        glow = 0.85;
      }
      break;
    }
    case 'snow':
      if (h > 14 && n > 0.55) color = mixColor(color, hexColor(c.rock), 0.55);
      break;
    case 'harbour':
      if (h < -1) color = hexColor('#2a2c33');
      break;
    case 'desert':
      // Strata: alternate bands of rust and sand up every cliff.
      if (h > 1.5) color = mixColor(color, Math.floor(h / 3.5) % 2 ? hexColor(c.rock) : hexColor('#e3a874'), 0.6);
      break;
    case 'forest':
      // Drifts of fallen leaves.
      if (n > 0.62) color = mixColor(color, hexColor(n > 0.8 ? '#c8462a' : '#d98a2a'), 0.55);
      break;
    default:
      break;
  }
  const jitter = 0.95 + random() * 0.08;
  return [scaleColor(color, jitter), glow];
}

export function buildGround(b, track) {
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const x0 = minX - MARGIN, z0 = minZ - MARGIN;
  const nx = Math.ceil((maxX - minX + MARGIN * 2) / GROUND_CELL);
  const nz = Math.ceil((maxZ - minZ + MARGIN * 2) / GROUND_CELL);
  const random = createRandom(5);
  const heights = new Float32Array((nx + 1) * (nz + 1));
  const dist = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const x = x0 + i * GROUND_CELL, z = z0 + j * GROUND_CELL;
      const d = distanceToTrack(track, x, z);
      dist[j * (nx + 1) + i] = d;
      heights[j * (nx + 1) + i] = groundHeight(track, x, z, d);
    }
  }
  track.heightAt = (x, z) => groundHeight(track, x, z, distanceToTrack(track, x, z));
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const k = j * (nx + 1) + i;
      const xa = x0 + i * GROUND_CELL, za = z0 + j * GROUND_CELL;
      const p00 = [xa, heights[k], za];
      const p10 = [xa + GROUND_CELL, heights[k + 1], za];
      const p11 = [xa + GROUND_CELL, heights[k + nx + 2], za + GROUND_CELL];
      const p01 = [xa, heights[k + nx + 1], za + GROUND_CELL];
      const h = (p00[1] + p10[1] + p11[1] + p01[1]) / 4;
      const d = (dist[k] + dist[k + 1] + dist[k + nx + 1] + dist[k + nx + 2]) / 4;
      const [color, glow] = groundColor(track, h, d, xa, za, random);
      if ((i + j) % 2 === 0) {
        b.tri(p00, p10, p11, color, glow);
        b.tri(p00, p11, p01, scaleColor(color, 0.97), glow);
      } else {
        b.tri(p00, p10, p01, color, glow);
        b.tri(p10, p11, p01, scaleColor(color, 0.97), glow);
      }
    }
  }
}

function buildWater(b, track) {
  const c = track.def.colors;
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const y = track.def.biome === 'harbour' ? -1.6 : -1.1;
  const size = 2600;
  const shallow = hexColor(c.water), deep = hexColor(c.deepWater);
  const rings = 6;
  for (let r = 0; r < rings; r += 1) {
    const inner = r === 0 ? 0 : 240 + (r - 1) * 300;
    const outer = r === rings - 1 ? size : 240 + r * 300;
    const color = mixColor(shallow, deep, r / (rings - 1));
    for (let k = 0; k < 24; k += 1) {
      const a0 = (k / 24) * Math.PI * 2, a1 = ((k + 1) / 24) * Math.PI * 2;
      b.quad([cx + Math.cos(a0) * inner, y, cz + Math.sin(a0) * inner], [cx + Math.cos(a0) * outer, y, cz + Math.sin(a0) * outer],
        [cx + Math.cos(a1) * outer, y, cz + Math.sin(a1) * outer], [cx + Math.cos(a1) * inner, y, cz + Math.sin(a1) * inner], color);
    }
  }
}

function buildMountains(b, track, random) {
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const biome = track.def.biome;
  const base = {
    beach: hexColor('#4f8a5c'), volcano: hexColor('#3a2a2c'), snow: hexColor('#7d8ea3'), harbour: hexColor('#1d2438'),
    desert: hexColor('#b0573a'), forest: hexColor('#7a6a38'),
  }[biome] ?? hexColor('#5a6a5a');
  const count = biome === 'harbour' ? 10 : 22;
  for (let k = 0; k < count; k += 1) {
    const a = (k / count) * Math.PI * 2 + random() * 0.2;
    const r = 1050 + random() * 380;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const height = (biome === 'beach' ? 60 : 130) + random() * (biome === 'snow' ? 260 : 150);
    const radius = height * (1.4 + random() * 0.8);
    const color = scaleColor(base, 0.85 + random() * 0.3);
    if (biome === 'desert') {
      // Flat-topped mesas on the horizon, banded like the cliffs by the road.
      butte(b, x, -2, z, radius * 0.7, height * 0.8, color);
      continue;
    }
    b.cone(x, -2, z, radius, height, 7, color);
    if (biome === 'snow' || (biome === 'volcano' && random() < 0.3)) {
      b.cone(x, height * 0.62 - 2, z, radius * 0.4, height * 0.38 + 0.5, 7, biome === 'snow' ? [0.95, 0.97, 1] : hexColor('#5a4038'));
    }
  }
}

/** A random point in a band [lo, hi] metres from the centre line, or null after a few tries. */
function spotNearTrack(track, random, lo, hi) {
  for (let tries = 0; tries < 12; tries += 1) {
    const i = Math.floor(random() * track.n);
    const side = random() < 0.5 ? -1 : 1;
    const wall = side > 0 ? track.wallRight[i] : track.wallLeft[i];
    const lat = side * (Math.max(lo, wall + 3) + random() * (hi - lo));
    const x = track.xs[i] + track.nx[i] * lat + (random() - 0.5) * 10;
    const z = track.zs[i] + track.nz[i] * lat + (random() - 0.5) * 10;
    const near = nearestSample(track, x, z);
    const w = Math.max(track.wallLeft[near.index], track.wallRight[near.index]);
    if (near.distance < Math.min(w, track.halfWidth + track.def.runoff) + 4) continue;
    if (near.distance < track.halfWidth + 6) continue;
    const mark = track.landmark;
    if (mark && Math.hypot(x - mark.x, z - mark.z) < mark.keep) continue;
    return { x, z, d: near.distance };
  }
  return null;
}

function palm(b, x, y, z, random, scale) {
  const trunk = hexColor('#8a6a45');
  const leaf = scaleColor(hexColor('#3f9a3a'), 0.85 + random() * 0.3);
  const lean = (random() - 0.5) * 0.5, leanDir = random() * Math.PI * 2;
  let px = 0, pz = 0;
  const seg = 5;
  for (let k = 0; k < seg; k += 1) {
    const t = k / seg;
    const ox = Math.cos(leanDir) * lean * t * t * 6, oz = Math.sin(leanDir) * lean * t * t * 6;
    b.place(x + ox, y + k * 1.5 * scale, z + oz, 0, scale);
    b.cylinder(0, 0, 0, 0.32 - k * 0.03, 1.55, 6, scaleColor(trunk, 0.9 + (k % 2) * 0.15));
    px = ox; pz = oz;
  }
  const topY = y + seg * 1.5 * scale;
  b.place(x + px, topY, z + pz, random() * 6, scale);
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * Math.PI * 2;
    const dx = Math.cos(a), dz = Math.sin(a);
    const sx = -dz * 0.7, sz = dx * 0.7;
    b.quad([sx * 0.3, 0.2, sz * 0.3], [dx * 2.2 + sx, 0.4, dz * 2.2 + sz], [dx * 4.2, -1.3, dz * 4.2], [dx * 2.2 - sx, 0.4, dz * 2.2 - sz], leaf);
  }
  b.cone(0, -0.3, 0, 0.5, 0.6, 5, hexColor('#6b4e2e'));
  b.clearPlacement();
}

function pine(b, x, y, z, random, scale, snowy) {
  const green = scaleColor(hexColor('#1f5a3e'), 0.8 + random() * 0.35);
  b.place(x, y, z, random() * 6, scale);
  b.cylinder(0, 0, 0, 0.35, 2, 5, hexColor('#5a4030'));
  const tiers = 3;
  for (let k = 0; k < tiers; k += 1) {
    const r = 3.2 - k * 0.85;
    b.cone(0, 1.5 + k * 2.1, 0, r, 3.4, 7, green);
    if (snowy) b.cone(0, 3.0 + k * 2.1, 0, r * 0.45, 1.9, 7, [0.95, 0.97, 1]);
  }
  b.clearPlacement();
}

/** A flat-topped butte in three bands, each a little narrower than the one below. */
function butte(b, x, y, z, radius, height, color) {
  const bands = [color, scaleColor(mixColor(color, hexColor('#f0b880'), 0.35), 1.05), scaleColor(color, 0.9)];
  for (let k = 0; k < 3; k += 1) {
    b.cylinder(x, y + (k * height) / 3, z, radius * (1 - k * 0.1), height / 3, 9, bands[k], 0, false, radius * (1 - (k + 1) * 0.1));
  }
}

function cactus(b, x, y, z, random, scale) {
  const green = scaleColor(hexColor('#4f7a3a'), 0.85 + random() * 0.3);
  b.place(x, y, z, random() * 6, scale);
  b.cylinder(0, 0, 0, 0.45, 5.0, 6, green, 0, false, 0.4);
  b.cone(0, 5.0, 0, 0.4, 0.45, 6, green);
  for (const side of [-1, 1]) {
    if (random() < 0.3) continue;
    const h0 = 1.6 + random() * 1.6;
    b.cylinder(side * 0.8, h0, 0, 0.26, 0.9, 5, green, 0, true);
    const up = 1.2 + random() * 1.2;
    b.cylinder(side * 1.2, h0 - 0.2, 0, 0.27, up, 5, green, 0, false, 0.24);
    b.cone(side * 1.2, h0 - 0.2 + up, 0, 0.24, 0.3, 5, green);
  }
  b.clearPlacement();
}

/** A leaning finger of red rock with a boulder balanced on top. */
function spire(b, x, y, z, random, color) {
  const h = 14 + random() * 18;
  b.cylinder(x, y - 1, z, 3.2 + random() * 1.5, h, 6, color, 0, false, 1.3 + random() * 0.8);
  b.rock(x, y + h - 1.6, z, 2.2 + random() * 1.2, scaleColor(color, 1.12), random);
}

function autumnTree(b, x, y, z, random, scale) {
  const leaves = ['#e8792a', '#d8452a', '#f2b632', '#c98a2a', '#b8402a', '#e0a030'];
  const c = scaleColor(hexColor(leaves[Math.floor(random() * leaves.length)]), 0.85 + random() * 0.3);
  b.place(x, y, z, random() * 6, scale);
  b.cylinder(0, 0, 0, 0.32, 3.4, 5, hexColor('#5a4030'), 0, false, 0.22);
  b.rock(0, 3.0, 0, 2.7, c, random);
  b.rock(0.8 * (random() - 0.5) * 2, 4.6, 0.8 * (random() - 0.5) * 2, 1.9, scaleColor(c, 1.12), random);
  b.clearPlacement();
}

function hayBale(b, x, y, z, random) {
  b.place(x, y, z, random() * 6, 1);
  b.cylinder(0, 0.75, 0, 0.78, 1.4, 8, hexColor('#d9b45a'), 0, true);
  b.clearPlacement();
}

function barn(b, x, y, z, random) {
  b.place(x, y, z, random() * 6, 1);
  b.box(0, 2.6, 0, 10, 5.2, 7, hexColor('#a8322a'));
  const roof = hexColor('#3a3a40');
  b.quad([-5.4, 5.2, -3.9], [5.4, 5.2, -3.9], [5.4, 8.0, 0], [-5.4, 8.0, 0], roof);
  b.quad([-5.4, 5.2, 3.9], [5.4, 5.2, 3.9], [5.4, 8.0, 0], [-5.4, 8.0, 0], roof);
  b.box(0, 1.9, 3.52, 3.2, 3.8, 0.06, hexColor('#f2eee2'));
  b.box(0, 1.9, 3.56, 2.6, 3.2, 0.06, hexColor('#7a2420'));
  b.clearPlacement();
}

function sailboat(b, x, y, z, random) {
  b.place(x, y, z, random() * 6, 1);
  const hull = random() < 0.5 ? hexColor('#f4f1ea') : hexColor('#1f3c66');
  b.taper(-0.3, 0.9, 1.3, -4, 3.2, 1.6, -4.4, 4.2, hull);
  b.box(0, 5, -0.4, 0.15, 9, 0.15, [0.85, 0.85, 0.85]);
  b.quad([0, 1.4, -0.3], [0, 1.4, -3.6], [0, 9.2, -0.3], [0, 9.2, -0.3], [0.98, 0.97, 0.94]);
  b.quad([0, 1.6, 0.0], [0, 1.6, 2.6], [0, 7.5, 0.0], [0, 7.5, 0.0], random() < 0.5 ? hexColor('#ffc21a') : hexColor('#e8403a'));
  b.clearPlacement();
}

function umbrella(b, x, y, z, random) {
  const colors = ['#e8403a', '#ffc21a', '#19c3b1', '#3b7bff'];
  b.place(x, y, z, random() * 6, 1);
  b.box(0, 1.2, 0, 0.08, 2.4, 0.08, [0.9, 0.9, 0.9]);
  const c = hexColor(colors[Math.floor(random() * colors.length)]);
  for (let k = 0; k < 8; k += 1) {
    const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
    b.tri([0, 2.7, 0], [Math.cos(a0) * 1.9, 2.1, Math.sin(a0) * 1.9], [Math.cos(a1) * 1.9, 2.1, Math.sin(a1) * 1.9], k % 2 ? c : [0.97, 0.97, 0.95]);
  }
  b.box(1.2, 0.05, 0.3, 0.9, 0.04, 1.9, hexColor(colors[Math.floor(random() * colors.length)]));
  b.clearPlacement();
}

function cabin(b, x, y, z, random, snowy) {
  b.place(x, y, z, random() * 6, 1);
  b.box(0, 1.6, 0, 6, 3.2, 5, hexColor(snowy ? '#7a4a32' : '#c9a36a'));
  const roof = snowy ? [0.96, 0.97, 1] : hexColor('#b4553a');
  b.quad([-3.4, 3.2, -2.9], [3.4, 3.2, -2.9], [3.4, 5.2, 0], [-3.4, 5.2, 0], roof);
  b.quad([-3.4, 3.2, 2.9], [3.4, 3.2, 2.9], [3.4, 5.2, 0], [-3.4, 5.2, 0], roof);
  b.box(0, 1.5, 2.52, 1.2, 1.0, 0.06, hexColor('#ffd98a'), 0.8);
  b.clearPlacement();
}

function building(b, x, y, z, yaw, w, l, h, random) {
  b.place(x, y, z, yaw, 1);
  const wall = scaleColor(hexColor('#2b2f3a'), 0.8 + random() * 0.4);
  b.box(0, h / 2, 0, w, h, l, wall);
  const uv = atlasUV(random() < 0.6 ? 'windows' : 'windowsDark');
  // Window panels on each side, one per 8 m by 8 m.
  const faces = [[w, l, 0], [l, w, 1]];
  for (const [span, depth, axis] of faces) {
    const cols = Math.max(1, Math.round(span / 8)), rows = Math.max(1, Math.round((h - 2) / 8));
    for (const side of [-1, 1]) {
      for (let ci = 0; ci < cols; ci += 1) {
        for (let ri = 0; ri < rows; ri += 1) {
          const a = -span / 2 + (ci * span) / cols + 0.3, bb = -span / 2 + ((ci + 1) * span) / cols - 0.3;
          const y0 = 2 + (ri * (h - 2)) / rows, y1 = 2 + ((ri + 1) * (h - 2)) / rows - 0.2;
          const off = side * (depth / 2 + 0.03);
          if (axis === 0) b.quad([a, y0, off], [bb, y0, off], [bb, y1, off], [a, y1, off], [1, 1, 1], 0.92, uv);
          else b.quad([off, y0, a], [off, y0, bb], [off, y1, bb], [off, y1, a], [1, 1, 1], 0.92, uv);
        }
      }
    }
  }
  if (random() < 0.5) {
    const neon = atlasUV(['neonA', 'neonB', 'neonC', 'neonD'][Math.floor(random() * 4)]);
    b.quad([-w * 0.4, h + 0.4, l / 2 + 0.1], [w * 0.4, h + 0.4, l / 2 + 0.1], [w * 0.4, h + 3.4, l / 2 + 0.1], [-w * 0.4, h + 3.4, l / 2 + 0.1], [1, 1, 1], 1, neon);
    b.quad([w * 0.4, h + 0.4, -l / 2 - 0.1], [-w * 0.4, h + 0.4, -l / 2 - 0.1], [-w * 0.4, h + 3.4, -l / 2 - 0.1], [w * 0.4, h + 3.4, -l / 2 - 0.1], [1, 1, 1], 1, neon);
  }
  b.box(0, h + 0.2, 0, w + 0.3, 0.4, l + 0.3, scaleColor(wall, 0.7));
  b.clearPlacement();
}

function grandstand(b, track, i, side, glows) {
  const wall = side > 0 ? track.wallRight[i] : track.wallLeft[i];
  const lat = side * (wall + 7);
  const x = track.xs[i] + track.nx[i] * lat, z = track.zs[i] + track.nz[i] * lat;
  // Local x along the lap, local +z toward the right of travel; seats rise away from the track.
  b.place(x, -0.25, z, track.heading[i], 1);
  const away = side;
  const steel = hexColor('#d9dde3');
  const crowd = atlasUV('crowd');
  for (let k = 0; k < 6; k += 1) {
    const zz = away * (k * 1.6);
    b.box(0, 0.5 + k * 0.9, zz, 36, 1.0 + k * 1.8 - k * 0.9, 1.6, scaleColor(steel, 0.75 + k * 0.03));
    b.quad([-17.5, 1.0 + k * 0.9, zz - away * 0.82], [17.5, 1.0 + k * 0.9, zz - away * 0.82], [17.5, 1.7 + k * 0.9, zz - away * 0.82], [-17.5, 1.7 + k * 0.9, zz - away * 0.82], [1, 1, 1], 0, crowd);
  }
  b.box(0, 9.5, away * 4.5, 38, 0.4, 11, hexColor('#e8453c'));
  for (const px of [-17, 0, 17]) b.box(px, 4.8, away * 9.4, 0.4, 9.6, 0.4, steel);
  b.clearPlacement();
  if (glows) glows.push([x, 9, z, 18, [1, 0.9, 0.7], 0.12]);
}

function lamp(b, track, i, side, glows, color) {
  const wall = side > 0 ? track.wallRight[i] : track.wallLeft[i];
  const lat = side * (wall + 1.2);
  const x = track.xs[i] + track.nx[i] * lat, z = track.zs[i] + track.nz[i] * lat;
  b.place(x, 0, z, track.heading[i], 1);
  b.box(0, 4.5, 0, 0.22, 9, 0.22, hexColor('#3b3f48'));
  b.box(0, 9, -side * 1.6, 0.2, 0.2, 3.2, hexColor('#3b3f48'));
  b.box(0, 8.8, -side * 3.0, 0.6, 0.25, 1.0, color, 1);
  b.clearPlacement();
  const hx = track.xs[i] + track.nx[i] * (lat - side * 3), hz = track.zs[i] + track.nz[i] * (lat - side * 3);
  glows.push([hx, 0.08, hz, 9, color, 0.28, true]);
  glows.push([hx, 8.6, hz, 2.2, color, 0.7]);
}

function volcano(b, track, random, glows) {
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const x = minX - 330, z = (minZ + maxZ) / 2 - 120;
  const rock = hexColor('#3b2b2b');
  b.cone(x, -1, z, 420, 260, 12, rock);
  b.cylinder(x, 200, z, 110, 62, 12, scaleColor(rock, 0.8), 0, false, 70);
  b.disc(x, 262.5, z, 70, 12, hexColor('#ff6a1a'), 1);
  for (let k = 0; k < 5; k += 1) {
    const a = -0.4 + k * 0.32 + random() * 0.1;
    const dx = Math.cos(a), dz = Math.sin(a);
    const top = [x + dx * 75, 258, z + dz * 75];
    const mid = [x + dx * 230, 120, z + dz * 230];
    const low = [x + dx * 360, 30, z + dz * 360];
    const sx = -dz * 9, sz = dx * 9;
    b.quad([top[0] - sx, top[1] + 2, top[2] - sz], [top[0] + sx, top[1] + 2, top[2] + sz], [mid[0] + sx * 1.6, mid[1] + 2, mid[2] + sz * 1.6], [mid[0] - sx * 1.6, mid[1] + 2, mid[2] - sz * 1.6], hexColor('#ff5b16'), 1);
    b.quad([mid[0] - sx * 1.6, mid[1] + 2, mid[2] - sz * 1.6], [mid[0] + sx * 1.6, mid[1] + 2, mid[2] + sz * 1.6], [low[0] + sx, low[1] + 2, low[2] + sz], [low[0] - sx, low[1] + 2, low[2] - sz], hexColor('#e8400f'), 1);
  }
  glows.push([x, 280, z, 160, [1, 0.45, 0.15], 0.35]);
  track.volcano = { x, y: 265, z };
}

/**
 * Build the static scenery into builder `b` and return the list of glows (light pools, lamp
 * halos) as [x, y, z, radius, colour, alpha, flatOnGround].
 */
export function buildScenery(b, track, seed) {
  const random = createRandom(seed);
  const biome = track.def.biome;
  const glows = [];
  track.landmark = landmarkSpot(track);
  buildGround(b, track);
  if (biome === 'beach' || biome === 'harbour') buildWater(b, track);
  buildMountains(b, track, random);
  const h = (x, z) => track.heightAt(x, z);

  grandstand(b, track, Math.floor(track.n * 0.985), 1, null);
  grandstand(b, track, Math.floor(track.n * 0.06), -1, null);

  if (biome === 'beach') {
    for (let k = 0; k < 230; k += 1) {
      const p = spotNearTrack(track, random, 4, 70);
      if (!p) continue;
      const y = h(p.x, p.z);
      if (y < -0.5) {
        if (y < -3 && random() < 0.08) sailboat(b, p.x, -1.1, p.z, random);
        continue;
      }
      if (random() < 0.12) umbrella(b, p.x, y, p.z, random);
      else if (random() < 0.15) b.rock(p.x, y, p.z, 1 + random() * 2.2, hexColor(track.def.colors.rock), random);
      else palm(b, p.x, y, p.z, random, 0.85 + random() * 0.5);
    }
    for (let k = 0; k < 30; k += 1) {
      const p = spotNearTrack(track, random, 60, 260);
      if (p && h(p.x, p.z) < -4) sailboat(b, p.x, -1.1, p.z, random);
    }
    for (let k = 0; k < 6; k += 1) {
      const p = spotNearTrack(track, random, 12, 40);
      if (p && h(p.x, p.z) > -0.5) cabin(b, p.x, h(p.x, p.z), p.z, random, false);
    }
  } else if (biome === 'volcano') {
    volcano(b, track, random, glows);
    for (let k = 0; k < 260; k += 1) {
      const p = spotNearTrack(track, random, 3, 120);
      if (!p) continue;
      const y = h(p.x, p.z);
      b.rock(p.x, y - 0.3, p.z, 0.8 + random() * (p.d > 60 ? 6 : 2.5), hexColor(track.def.colors.rock), random);
    }
    for (let k = 0; k < 40; k += 1) {
      const p = spotNearTrack(track, random, 20, 90);
      if (!p) continue;
      const y = h(p.x, p.z);
      b.disc(p.x, y + 0.08, p.z, 2 + random() * 4, 7, hexColor('#ff6a1a'), 1);
      glows.push([p.x, y + 0.5, p.z, 9, [1, 0.42, 0.12], 0.35, true]);
    }
  } else if (biome === 'snow') {
    for (let k = 0; k < 420; k += 1) {
      const p = spotNearTrack(track, random, 3, 140);
      if (!p) continue;
      const y = h(p.x, p.z);
      if (random() < 0.1) b.rock(p.x, y - 0.3, p.z, 1 + random() * 2.5, hexColor(track.def.colors.rock), random);
      else pine(b, p.x, y - 0.2, p.z, random, 0.8 + random() * 0.9, true);
    }
    for (let k = 0; k < 7; k += 1) {
      const p = spotNearTrack(track, random, 10, 40);
      if (p) cabin(b, p.x, h(p.x, p.z), p.z, random, true);
    }
  } else if (biome === 'harbour') {
    for (let i = 0; i < track.n; i += 10) {
      const color = i % 20 === 0 ? [1, 0.82, 0.5] : [0.75, 0.9, 1];
      lamp(b, track, i, i % 20 === 0 ? 1 : -1, glows, color);
    }
    const mark = track.landmark;
    const placed = mark && mark.keep ? [{ x: mark.x, z: mark.z, r: mark.keep }] : [];
    for (let k = 0; k < 340 && placed.length < 90; k += 1) {
      const p = spotNearTrack(track, random, 8, 60);
      if (!p || h(p.x, p.z) < -1) continue;
      const w = 12 + random() * 14, l = 12 + random() * 14;
      const r = Math.max(w, l) * 0.75;
      if (placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + r)) continue;
      if (p.d < r + track.halfWidth + 4) continue;
      const near = nearestSample(track, p.x, p.z);
      placed.push({ x: p.x, z: p.z, r });
      building(b, p.x, -0.25, p.z, track.heading[near.index], w, l, 10 + random() * (p.d > 40 ? 46 : 22), random);
    }
    for (let k = 0; k < 18; k += 1) {
      const p = spotNearTrack(track, random, 90, 300);
      if (p && h(p.x, p.z) < -2) sailboat(b, p.x, -1.6, p.z, random);
    }
    // Strings of lanterns across the start straight.
    for (let k = 0; k < 5; k += 1) {
      const i = Math.floor(track.n * 0.03) + k * 9;
      for (let q = -8; q <= 8; q += 1) {
        const lat = (q / 8) * (track.halfWidth + 2);
        const sag = 7.5 - (1 - (q / 8) ** 2) * 1.6;
        const x = track.xs[i] + track.nx[i] * lat, z = track.zs[i] + track.nz[i] * lat;
        const color = hexColor(['#ff3fa8', '#ffd25a', '#29e6ff'][(q + 9 + k) % 3]);
        b.box(x, sag, z, 0.4, 0.5, 0.4, color, 1);
        glows.push([x, sag, z, 1.4, color, 0.6]);
      }
    }
  } else if (biome === 'desert') {
    const rock = hexColor(track.def.colors.rock);
    for (let k = 0; k < 300; k += 1) {
      const p = spotNearTrack(track, random, 3, 110);
      if (!p) continue;
      const y = h(p.x, p.z);
      const roll = random();
      if (roll < 0.5) cactus(b, p.x, y - 0.1, p.z, random, 0.8 + random() * 0.6);
      else if (roll < 0.9) b.rock(p.x, y - 0.3, p.z, 0.8 + random() * (p.d > 50 ? 5 : 2), scaleColor(rock, 0.9 + random() * 0.25), random);
      else if (p.d > 30) spire(b, p.x, y, p.z, random, scaleColor(rock, 0.9 + random() * 0.2));
    }
    for (let k = 0; k < 14; k += 1) {
      const p = spotNearTrack(track, random, 70, 220);
      if (p) butte(b, p.x, h(p.x, p.z) - 1, p.z, 18 + random() * 22, 26 + random() * 30, scaleColor(rock, 0.85 + random() * 0.2));
    }
  } else if (biome === 'forest') {
    for (let k = 0; k < 440; k += 1) {
      const p = spotNearTrack(track, random, 3, 140);
      if (!p) continue;
      const y = h(p.x, p.z);
      const roll = random();
      if (roll < 0.68) autumnTree(b, p.x, y - 0.2, p.z, random, 0.85 + random() * 0.7);
      else if (roll < 0.9) pine(b, p.x, y - 0.2, p.z, random, 0.8 + random() * 0.8, false);
      else if (roll < 0.97 && p.d < 50) hayBale(b, p.x, y - 0.1, p.z, random);
      else b.rock(p.x, y - 0.3, p.z, 1 + random() * 2, hexColor(track.def.colors.rock), random);
    }
    for (let k = 0; k < 5; k += 1) {
      const p = spotNearTrack(track, random, 18, 50);
      if (p) barn(b, p.x, h(p.x, p.z), p.z, random);
    }
  }
  buildLandmark(b, track, glows, random);
  return glows;
}

/**
 * Glows as additive sprite quads into `data`: flat ones lie on the ground as light pools, the rest
 * are halos turned to face the camera (`basis`). Returns the vertex count.
 */
export function buildGlowSprites(glows, basis, data) {
  let o = 0;
  const put = (x, y, z, u, v, c, a) => {
    data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = u; data[o + 4] = v;
    data[o + 5] = c[0]; data[o + 6] = c[1]; data[o + 7] = c[2]; data[o + 8] = a;
    o += SPRITE_STRIDE;
  };
  const corners = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
  for (const [x, y, z, r, c, a, flat] of glows) {
    for (const [sx, sy, u, v] of corners) {
      if (flat) put(x + sx * r, y, z + sy * r, u, v, c, a);
      else {
        const R = basis.right, U = basis.up;
        put(x + (R[0] * sx + U[0] * sy) * r, y + (R[1] * sx + U[1] * sy) * r, z + (R[2] * sx + U[2] * sy) * r, u, v, c, a);
      }
    }
  }
  return glows.length * 6;
}

export function glowBufferFor(glows) {
  return new Float32Array(Math.max(1, glows.length) * 6 * SPRITE_STRIDE);
}
