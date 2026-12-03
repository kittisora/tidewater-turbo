// A circuit's geometry from its control points: a centripetal Catmull-Rom loop resampled every
// SPACING metres, with tangents, right-hand normals, signed curvature, the barrier distance on
// each side, a smoothed racing line and the speed it allows. Cars ask locate() where they are.
import { angleDelta, clamp } from './math3d.js';

export const SPACING = 3;

function centripetal(p0, p1, p2, p3, t) {
  const d01 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-4;
  const d12 = Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 1e-4;
  const d23 = Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-4;
  const t0 = 0, t1 = d01, t2 = t1 + d12, t3 = t2 + d23;
  const u = t1 + (t2 - t1) * t;
  const mix = (a, b, ta, tb) => [
    (a[0] * (tb - u) + b[0] * (u - ta)) / (tb - ta),
    (a[1] * (tb - u) + b[1] * (u - ta)) / (tb - ta),
  ];
  const a1 = mix(p0, p1, t0, t1);
  const a2 = mix(p1, p2, t1, t2);
  const a3 = mix(p2, p3, t2, t3);
  const b1 = mix(a1, a2, t0, t2);
  const b2 = mix(a2, a3, t1, t3);
  return mix(b1, b2, t1, t2);
}

/** The control loop as a dense polyline, then resampled at equal steps. */
function sampleLoop(points) {
  const n = points.length;
  const dense = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let k = 0; k < 40; k += 1) dense.push(centripetal(p0, p1, p2, p3, k / 40));
  }
  const cumulative = [0];
  for (let i = 1; i <= dense.length; i += 1) {
    const a = dense[i - 1], b = dense[i % dense.length];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cumulative[dense.length];
  const count = Math.round(length / SPACING);
  const xs = new Float32Array(count);
  const zs = new Float32Array(count);
  let seg = 0;
  for (let i = 0; i < count; i += 1) {
    const s = (i / count) * length;
    while (cumulative[seg + 1] < s) seg += 1;
    const a = dense[seg], b = dense[(seg + 1) % dense.length];
    const t = (s - cumulative[seg]) / (cumulative[seg + 1] - cumulative[seg] || 1);
    xs[i] = a[0] + (b[0] - a[0]) * t;
    zs[i] = a[1] + (b[1] - a[1]) * t;
  }
  return { xs, zs, length };
}

/** Headings of the closed polyline (xs, zs), each from its neighbours on both sides. */
function headingsOf(xs, zs, reach) {
  const n = xs.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = (i - reach + n) % n, b = (i + reach) % n;
    out[i] = Math.atan2(zs[b] - zs[a], xs[b] - xs[a]);
  }
  return out;
}

function curvaturesOf(headings, reach) {
  const n = headings.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = angleDelta(headings[(i - reach + n) % n], headings[(i + reach) % n]) / (2 * reach * SPACING);
  }
  return out;
}

export function buildTrack(def) {
  const { xs, zs } = sampleLoop(def.points);
  const n = xs.length;
  const length = n * SPACING;
  const halfWidth = def.width / 2;
  const heading = headingsOf(xs, zs, 1);
  const tx = new Float32Array(n), tz = new Float32Array(n), nx = new Float32Array(n), nz = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    tx[i] = Math.cos(heading[i]);
    tz[i] = Math.sin(heading[i]);
    nx[i] = -tz[i];
    nz[i] = tx[i];
  }
  const curvature = curvaturesOf(heading, 3);

  // Barriers: the track's runoff, kept inside tight corners and away from other parts of the loop.
  const wallLeft = new Float32Array(n).fill(halfWidth + def.runoff);
  const wallRight = new Float32Array(n).fill(halfWidth + def.runoff);
  const minWall = halfWidth + 1.6;
  const near = Math.ceil(90 / SPACING);
  for (let i = 0; i < n; i += 1) {
    const k = curvature[i];
    if (Math.abs(k) > 1e-4) {
      const inner = 0.8 / Math.abs(k);
      if (k > 0) wallRight[i] = Math.min(wallRight[i], inner);
      else wallLeft[i] = Math.min(wallLeft[i], inner);
    }
    for (let j = 0; j < n; j += 1) {
      const gap = Math.abs(i - j);
      if (Math.min(gap, n - gap) < near) continue;
      const dx = xs[j] - xs[i], dz = zs[j] - zs[i];
      const d = Math.hypot(dx, dz);
      if (d > 2 * (halfWidth + def.runoff) + 10) continue;
      const side = dx * nx[i] + dz * nz[i];
      const limit = d / 2 - 1;
      if (side > 0) wallRight[i] = Math.min(wallRight[i], limit);
      else wallLeft[i] = Math.min(wallLeft[i], limit);
    }
  }
  for (const wall of [wallLeft, wallRight]) {
    const eroded = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      let m = Infinity;
      for (let k = -5; k <= 5; k += 1) m = Math.min(m, wall[(i + k + n) % n]);
      eroded[i] = m;
    }
    for (let i = 0; i < n; i += 1) {
      let sum = 0;
      for (let k = -3; k <= 3; k += 1) sum += eroded[(i + k + n) % n];
      wall[i] = Math.max(minWall, sum / 7);
    }
  }

  const track = {
    def,
    n,
    length,
    halfWidth,
    xs, zs, tx, tz, nx, nz, heading, curvature,
    wallLeft, wallRight,
    lineOffset: new Float32Array(n),
    bounds: boundsOf(xs, zs),
    grid: null,
  };
  computeRacingLine(track);
  track.grid = buildSampleGrid(track);
  return track;
}

function boundsOf(xs, zs) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < xs.length; i += 1) {
    minX = Math.min(minX, xs[i]); maxX = Math.max(maxX, xs[i]);
    minZ = Math.min(minZ, zs[i]); maxZ = Math.max(maxZ, zs[i]);
  }
  return { minX, maxX, minZ, maxZ };
}

/** Pull each line point toward the midpoint of its neighbours, coarse to fine, inside the kerbs. */
function computeRacingLine(track) {
  const { n, xs, zs, nx, nz, lineOffset } = track;
  const limit = track.halfWidth - 1.8;
  for (const reach of [14, 8, 4, 2]) {
    for (let iter = 0; iter < 60; iter += 1) {
      for (let i = 0; i < n; i += 1) {
        const a = (i - reach + n) % n, b = (i + reach) % n;
        const ax = xs[a] + nx[a] * lineOffset[a], az = zs[a] + nz[a] * lineOffset[a];
        const bx = xs[b] + nx[b] * lineOffset[b], bz = zs[b] + nz[b] * lineOffset[b];
        const px = xs[i] + nx[i] * lineOffset[i], pz = zs[i] + nz[i] * lineOffset[i];
        const delta = ((ax + bx) / 2 - px) * nx[i] + ((az + bz) / 2 - pz) * nz[i];
        lineOffset[i] = clamp(lineOffset[i] + delta * 0.7, -limit, limit);
      }
    }
  }
  const lx = new Float32Array(n), lz = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    lx[i] = xs[i] + nx[i] * lineOffset[i];
    lz[i] = zs[i] + nz[i] * lineOffset[i];
  }
  track.lineX = lx;
  track.lineZ = lz;
  track.lineCurvature = curvaturesOf(headingsOf(lx, lz, 2), 2);
}

/**
 * The fastest speed at each sample for a car with lateral grip `grip` (m/s^2) that brakes at
 * `brake` (m/s^2), following the racing line: corner limits, then a backward braking pass.
 */
export function speedProfile(track, grip, brake, topSpeed) {
  const { n, lineCurvature } = track;
  const v = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = Math.max(Math.abs(lineCurvature[i]), 1e-5);
    v[i] = Math.min(topSpeed, Math.sqrt(grip / k));
  }
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = n - 1; i >= 0; i -= 1) {
      const next = v[(i + 1) % n];
      v[i] = Math.min(v[i], Math.sqrt(next * next + 2 * brake * SPACING));
    }
  }
  return v;
}

function buildSampleGrid(track) {
  const cell = 40;
  const cells = new Map();
  for (let i = 0; i < track.n; i += 1) {
    const key = `${Math.floor(track.xs[i] / cell)},${Math.floor(track.zs[i] / cell)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  return { cell, cells };
}

/** The nearest centre-line sample to (x, z) by brute force over nearby grid cells. */
export function nearestSample(track, x, z) {
  const { cell, cells } = track.grid;
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  let best = -1, bestD = Infinity;
  // Widen the square of cells until it holds a sample, then one ring more for a closer one.
  let found = -1;
  for (let r = 1; r <= 40 && (found < 0 || r <= found + 1); r += 1) {
    for (let i = -r; i <= r; i += 1) {
      for (let j = -r; j <= r; j += 1) {
        if (Math.abs(i) !== r && Math.abs(j) !== r && r > 1) continue;
        const list = cells.get(`${cx + i},${cz + j}`);
        if (!list) continue;
        for (const k of list) {
          const d = (track.xs[k] - x) ** 2 + (track.zs[k] - z) ** 2;
          if (d < bestD) { bestD = d; best = k; }
        }
      }
    }
    if (best >= 0 && found < 0) found = r;
  }
  if (best < 0) {
    for (let k = 0; k < track.n; k += 1) {
      const d = (track.xs[k] - x) ** 2 + (track.zs[k] - z) ** 2;
      if (d < bestD) { bestD = d; best = k; }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

/** Distance from (x, z) to the centre line (to within half a sample). */
export function distanceToTrack(track, x, z) {
  return nearestSample(track, x, z).distance;
}

/**
 * Where a point is on the track: the nearest sample (searched near `hint` when it is >= 0), the
 * signed lateral offset (positive to the right of travel) and the distance along the lap.
 */
export function locate(track, x, z, hint, out) {
  const { n, xs, zs } = track;
  let best = -1, bestD = Infinity;
  if (hint >= 0) {
    for (let k = -8; k <= 14; k += 1) {
      const i = (hint + k + n) % n;
      const d = (xs[i] - x) ** 2 + (zs[i] - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  if (best < 0 || bestD > 60 * 60) best = nearestSample(track, x, z).index;
  const dx = x - xs[best], dz = z - zs[best];
  const along = dx * track.tx[best] + dz * track.tz[best];
  out.index = best;
  out.lat = dx * track.nx[best] + dz * track.nz[best];
  out.s = (best * SPACING + along + track.length) % track.length;
  return out;
}

/** The sample `ahead` samples after i, wrapping round the lap. */
export function ahead(track, i, count) {
  return (i + count + track.n * 4) % track.n;
}
