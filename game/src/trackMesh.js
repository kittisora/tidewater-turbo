// The circuit itself as geometry: the asphalt ribbon, striped kerbs where corners bend, the runoff
// out to the barriers, the barriers in the island's colours, the checkered line with its gantry
// and grid boxes, braking boards before the big stops and chevrons round the hairpins.
import { MeshBuilder } from './meshBuilder.js';
import { atlasUV } from './textures.js';
import { hexColor, scaleColor } from './math3d.js';
import { SPACING, speedProfile } from './track.js';

const ROAD_Y = 0;
const KERB_Y = 0.05;
const RUNOFF_Y = -0.03;
const KERB_WIDTH = 1.4;
const WALL_HEIGHT = 1.05;

/** Lateral point of sample i at signed offset `lat` (positive right), at height y. */
function edge(track, i, lat, y) {
  return [track.xs[i] + track.nx[i] * lat, y, track.zs[i] + track.nz[i] * lat];
}

/** The asphalt ribbon, textured: u across, v along (one repeat every 18 m). */
export function buildRoadMesh(renderer, track) {
  const b = new MeshBuilder();
  const color = [1, 1, 1];
  const hw = track.halfWidth;
  for (let i = 0; i < track.n; i += 1) {
    const j = (i + 1) % track.n;
    const v0 = (i * SPACING) / 18;
    const v1 = v0 + SPACING / 18;
    b.quad(edge(track, i, -hw, ROAD_Y), edge(track, i, hw, ROAD_Y), edge(track, j, hw, ROAD_Y), edge(track, j, -hw, ROAD_Y), color, 0, [0, v1, 1, v0]);
  }
  return b.build(renderer);
}

/** Samples where the bend is tight enough for kerbs, widened a little either side. */
function kerbMask(track) {
  const mask = new Uint8Array(track.n);
  for (let i = 0; i < track.n; i += 1) {
    if (Math.abs(track.curvature[i]) > 1 / 110) {
      for (let k = -4; k <= 4; k += 1) mask[(i + k + track.n) % track.n] = 1;
    }
  }
  return mask;
}

/** Everything static around the road that uses the atlas. */
export function buildTrackside(b, track) {
  const c = track.def.colors;
  const kerbA = hexColor(c.kerbA), kerbB = hexColor(c.kerbB);
  const runoff = hexColor(c.runoff);
  const wallA = hexColor(c.wallA), wallB = hexColor(c.wallB);
  const hw = track.halfWidth;
  const mask = kerbMask(track);
  const n = track.n;

  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    for (const side of [-1, 1]) {
      const wallI = side > 0 ? track.wallRight[i] : track.wallLeft[i];
      const wallJ = side > 0 ? track.wallRight[j] : track.wallLeft[j];
      let inner = hw;
      if (mask[i] && mask[j]) {
        const stripe = Math.floor(i / 1) % 2 === 0 ? kerbA : kerbB;
        b.quad(edge(track, i, side * hw, KERB_Y), edge(track, i, side * (hw + KERB_WIDTH), KERB_Y), edge(track, j, side * (hw + KERB_WIDTH), KERB_Y), edge(track, j, side * hw, KERB_Y), stripe);
        b.quad(edge(track, i, side * (hw + KERB_WIDTH), KERB_Y), edge(track, i, side * (hw + KERB_WIDTH + 0.3), RUNOFF_Y), edge(track, j, side * (hw + KERB_WIDTH + 0.3), RUNOFF_Y), edge(track, j, side * (hw + KERB_WIDTH), KERB_Y), scaleColor(stripe, 0.8));
        inner = hw + KERB_WIDTH + 0.3;
      }
      // Runoff out to the barrier.
      const shade = 0.94 + ((i * 7) % 5) * 0.015;
      b.quad(edge(track, i, side * inner, RUNOFF_Y), edge(track, i, side * wallI, RUNOFF_Y), edge(track, j, side * wallJ, RUNOFF_Y), edge(track, j, side * inner, RUNOFF_Y), scaleColor(runoff, shade));
      // Barrier: alternating blocks of the island's two colours, with a darker top.
      const block = Math.floor(i / 2) % 2 === 0 ? wallA : wallB;
      const a0 = edge(track, i, side * wallI, RUNOFF_Y), a1 = edge(track, j, side * wallJ, RUNOFF_Y);
      const t0 = edge(track, i, side * wallI, WALL_HEIGHT), t1 = edge(track, j, side * wallJ, WALL_HEIGHT);
      b.quad(a0, a1, t1, t0, block);
      const o0 = edge(track, i, side * (wallI + 0.6), WALL_HEIGHT), o1 = edge(track, j, side * (wallJ + 0.6), WALL_HEIGHT);
      b.quad(t0, t1, o1, o0, scaleColor(block, 0.7));
      const g0 = edge(track, i, side * (wallI + 0.6), RUNOFF_Y - 0.2), g1 = edge(track, j, side * (wallJ + 0.6), RUNOFF_Y - 0.2);
      b.quad(o0, o1, g1, g0, scaleColor(block, 0.55));
    }
  }

  buildStartLine(b, track);
  buildBrakingBoards(b, track);
  buildChevrons(b, track);
  buildWallBoards(b, track);
}

function buildStartLine(b, track) {
  const hw = track.halfWidth;
  // Checkered strip 2.5 m long across the road at s = 0.
  const t = [track.tx[0], track.tz[0]];
  const p = (lat, along) => [track.xs[0] + track.nx[0] * lat + t[0] * along, 0.02, track.zs[0] + track.nz[0] * lat + t[1] * along];
  const uv = atlasUV('checker');
  b.quad(p(-hw, -1.25), p(hw, -1.25), p(hw, 1.25), p(-hw, 1.25), [1, 1, 1], 0, uv);

  // Grid boxes: a white bracket for each slot behind the line.
  const white = [0.95, 0.95, 0.95];
  for (let slot = 0; slot < 6; slot += 1) {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -3.4 : 3.4;
    const s = -(9 + row * 8 + (slot % 2) * 3) + 2.6;
    const i = ((Math.round(s / SPACING) % track.n) + track.n) % track.n;
    const bx = track.xs[i] + track.nx[i] * side, bz = track.zs[i] + track.nz[i] * side;
    const tx = track.tx[i], tz = track.tz[i], nx = track.nx[i], nz = track.nz[i];
    const q = (lat, along, w, l) => {
      const cx = bx + nx * lat + tx * along, cz = bz + nz * lat + tz * along;
      b.quad([cx - nx * w - tx * l, 0.02, cz - nz * w - tz * l], [cx + nx * w - tx * l, 0.02, cz + nz * w - tz * l],
        [cx + nx * w + tx * l, 0.02, cz + nz * w + tz * l], [cx - nx * w + tx * l, 0.02, cz - nz * w + tz * l], white);
    };
    q(0, 0, 1.3, 0.12);
    q(-1.25, -0.6, 0.06, 0.6);
    q(1.25, -0.6, 0.06, 0.6);
  }

  // Gantry: two pillars, a beam, the FINISH banner facing arriving cars and the title facing away.
  const pillarColor = hexColor('#e9edf2');
  const span = Math.max(track.wallLeft[0], track.wallRight[0], hw + 2.5);
  const leftX = Math.min(track.wallLeft[0] - 0.8, hw + 3), rightX = Math.min(track.wallRight[0] - 0.8, hw + 3);
  const base = (lat) => [track.xs[0] + track.nx[0] * lat, track.zs[0] + track.nz[0] * lat];
  // Placement yaw heading - 90 degrees: local +z runs along the lap, so local -z faces arriving cars.
  const yaw = Math.atan2(track.tz[0], track.tx[0]);
  for (const lat of [-leftX, rightX]) {
    const [px, pz] = base(lat);
    b.place(px, 0, pz, yaw - Math.PI / 2);
    b.box(0, 3.6, 0, 0.9, 7.2, 0.9, pillarColor);
    b.box(0, 0.3, 0, 1.4, 0.6, 1.4, hexColor('#3a3f48'));
  }
  const [cx, cz] = base((rightX - leftX) / 2);
  const width = leftX + rightX + 0.9;
  b.place(cx, 0, cz, yaw - Math.PI / 2);
  b.box(0, 6.9, 0, width, 0.9, 0.7, hexColor('#2a2f38'));
  // Banner faces: local x runs across the road; -z faces arriving cars.
  const fu = atlasUV('finish');
  const tu = atlasUV('title');
  const bw = Math.min(width - 1.2, 16) / 2;
  b.quad([-bw, 7.75, -0.4], [bw, 7.75, -0.4], [bw, 10.6, -0.4], [-bw, 10.6, -0.4], [1, 1, 1], 0.35, [fu[2], fu[1], fu[0], fu[3]]);
  b.quad([-bw, 7.75, 0.4], [bw, 7.75, 0.4], [bw, 10.6, 0.4], [-bw, 10.6, 0.4], [1, 1, 1], 0.35, tu);
  b.box(0, 9.2, 0, bw * 2 + 0.2, 3.0, 0.7, hexColor('#1a1d22'));
  b.box(0, 6.0, -0.2, 4.6, 0.9, 0.5, hexColor('#15171b'));
  b.clearPlacement();
  track.gantry = { x: cx, z: cz, yaw, span };
}

/** Where the start lights hang: five positions under the beam, facing arriving cars. */
export function startLightPositions(track) {
  const g = track.gantry;
  const out = [];
  const ax = -track.nx[0], az = -track.nz[0];
  for (let k = 0; k < 5; k += 1) {
    const off = (k - 2) * 0.85;
    out.push([g.x + ax * off - track.tx[0] * 0.5, 6.0, g.z + az * off - track.tz[0] * 0.5]);
  }
  return out;
}

/** Braking boards 150, 100 and 50 m before each big stop, on the outside of the corner. */
function buildBrakingBoards(b, track) {
  const v = speedProfile(track, 16 * track.def.grip, 16, 66);
  const n = track.n;
  const placed = [];
  for (let i = 0; i < n; i += 1) {
    const prev = v[(i - 1 + n) % n], next = v[(i + 1) % n];
    if (!(v[i] <= prev && v[i] < next)) continue;
    // A real stop: well slower than the speed 200 m earlier.
    const before = v[(i - Math.round(200 / SPACING) + n) % n];
    if (before - v[i] < 16) continue;
    if (placed.some((p) => Math.min(Math.abs(p - i), n - Math.abs(p - i)) < 60)) continue;
    placed.push(i);
    // The corner's direction decides the outside.
    let turn = 0;
    for (let k = 0; k < 20; k += 1) turn += track.curvature[(i + k) % n];
    const side = turn > 0 ? -1 : 1;
    const entry = (i - Math.round(25 / SPACING) + n) % n;
    for (const [metres, name] of [[150, 'm150'], [100, 'm100'], [50, 'm50']]) {
      const k = (entry - Math.round(metres / SPACING) + n) % n;
      const wall = side > 0 ? track.wallRight[k] : track.wallLeft[k];
      const lat = side * Math.max(track.halfWidth + 2.2, wall - 1.4);
      const px = track.xs[k] + track.nx[k] * lat, pz = track.zs[k] + track.nz[k] * lat;
      board(b, px, pz, track.heading[k], name, 1.6, 0.8, 1.4);
    }
  }
}

/** A sign on a post facing cars that arrive along `heading` (local -z toward them, text unmirrored). */
function board(b, x, z, heading, region, w, h, y) {
  b.place(x, 0, z, heading - Math.PI / 2);
  b.box(0, y / 2, 0.05, 0.12, y, 0.12, [0.35, 0.36, 0.4]);
  const uv = atlasUV(region);
  b.quad([-w / 2, y, -0.04], [w / 2, y, -0.04], [w / 2, y + h, -0.04], [-w / 2, y + h, -0.04], [1, 1, 1], 0.2, [uv[2], uv[1], uv[0], uv[3]]);
  b.box(0, y + h / 2, 0.03, w + 0.1, h + 0.1, 0.06, [0.2, 0.2, 0.22]);
  b.clearPlacement();
}

/** Chevron boards round the outside of the tightest corners. */
function buildChevrons(b, track) {
  const n = track.n;
  let last = -100;
  for (let i = 0; i < n; i += 1) {
    const k = track.curvature[i];
    if (Math.abs(k) < 1 / 42) continue;
    if (i - last < 5) continue;
    last = i;
    const side = k > 0 ? -1 : 1;
    const wall = side > 0 ? track.wallRight[i] : track.wallLeft[i];
    const lat = side * (wall - 0.2);
    const px = track.xs[i] + track.nx[i] * lat, pz = track.zs[i] + track.nz[i] * lat;
    // Laid along the lap (local +x = direction of travel) so the arrows point the way round.
    b.place(px, 0, pz, track.heading[i]);
    b.quad([-1.6, 1.1, 0], [1.6, 1.1, 0], [1.6, 2.3, 0], [-1.6, 2.3, 0], [1, 1, 1], 0.25, atlasUV('chevron'));
    b.clearPlacement();
  }
}

/** Advertising boards along the barrier tops of the long straights. */
function buildWallBoards(b, track) {
  const n = track.n;
  let count = 0;
  for (let i = 8; i < n; i += 22) {
    if (Math.abs(track.curvature[i]) > 1 / 300) continue;
    const side = count % 2 === 0 ? 1 : -1;
    const wall = side > 0 ? track.wallRight[i] : track.wallLeft[i];
    const lat = side * (wall + 0.35);
    const px = track.xs[i] + track.nx[i] * lat, pz = track.zs[i] + track.nz[i] * lat;
    // Laid along the lap; local +z points to the right of travel, so the backing goes on the far side.
    b.place(px, 0, pz, track.heading[i]);
    const uv = atlasUV(`board${count % 4}`);
    const face = side > 0 ? [uv[2], uv[1], uv[0], uv[3]] : uv;
    b.quad([-4, WALL_HEIGHT, 0], [4, WALL_HEIGHT, 0], [4, WALL_HEIGHT + 2, 0], [-4, WALL_HEIGHT + 2, 0], [1, 1, 1], 0.2, face);
    b.box(0, WALL_HEIGHT + 1, side * 0.12, 8.1, 2.1, 0.12, [0.2, 0.2, 0.22]);
    b.clearPlacement();
    count += 1;
  }
}
