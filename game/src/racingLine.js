// The braking-line assist and the corner list. From one car's achievable speed round the lap (its
// grip-limited corner speeds, a braking pass and an acceleration pass) it paints chevrons along the
// ideal line, green where the car can stay flat out, amber through the corner and red where it must
// already be braking; it numbers the corners and grades them (hairpin, tight, medium, fast), and the
// HUD asks it, every frame, whether the player should be on the brakes for the next one yet.
import { MeshBuilder } from './meshBuilder.js';
import { SPACING, speedProfile } from './track.js';
import { hexColor, mixColor } from './math3d.js';

const GREEN = hexColor('#33e36b');
const AMBER = hexColor('#ffc21a');
const RED = hexColor('#ff3326');
const LINE_Y = 0.06;

/** Share of full braking the painted line plans with: its red zones start early enough to react. */
export const LINE_BRAKE = 0.5;

/**
 * Speed (m/s) a class can carry at every sample of the lap, braking (at `brakeShare` of its full
 * braking) and accelerating as it must.
 */
export function lapSpeeds(track, cls, brakeShare = 0.75) {
  const n = track.n;
  const u = speedProfile(track, cls.grip * track.def.grip * 0.95, cls.brake * brakeShare, cls.topSpeed);
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < n; i += 1) {
      const prev = u[(i - 1 + n) % n];
      const fade = 1 - Math.min(1, prev / cls.topSpeed) ** 1.7;
      u[i] = Math.min(u[i], Math.sqrt(prev * prev + 2 * cls.accel * Math.max(0.25, fade) * SPACING));
    }
  }
  return u;
}

/** What the driver does at sample i: 'brake', 'corner' or 'flat'. */
export function phaseAt(speeds, i, top) {
  const n = speeds.length;
  const d = speeds[(i + 1) % n] - speeds[i];
  if (d < -0.04) return 'brake';
  if (speeds[i] < top * 0.95 && d < 0.12) return 'corner';
  return 'flat';
}

/** Corners: each apex (a local speed minimum well under top speed), its number, grade and speed. */
export function findCorners(track, speeds, top) {
  const n = track.n;
  const corners = [];
  for (let i = 0; i < n; i += 1) {
    const v = speeds[i];
    if (v > top * 0.88) continue;
    if (v > speeds[(i - 1 + n) % n] || v > speeds[(i + 1) % n]) continue;
    // Walk back to where braking for it starts.
    let entry = i;
    for (let k = 0; k < 80; k += 1) {
      const j = (entry - 1 + n) % n;
      if (speeds[j] <= speeds[entry] + 0.01) break;
      entry = j;
    }
    const last = corners[corners.length - 1];
    if (last && (i - last.apex) * SPACING < 45) {
      if (v < last.speed) { last.apex = i; last.speed = v; }
      continue;
    }
    corners.push({ apex: i, entry, speed: v });
  }
  if (corners.length > 1) {
    const first = corners[0], last = corners[corners.length - 1];
    if ((first.apex + n - last.apex) * SPACING < 45) corners.pop();
  }
  corners.forEach((c, k) => {
    c.number = k + 1;
    const kmh = c.speed * 3.6;
    c.grade = kmh < 85 ? 'HAIRPIN' : kmh < 120 ? 'TIGHT' : kmh < 165 ? 'MEDIUM' : 'FAST';
    c.brakeMetres = Math.max(0, ((c.apex - c.entry + n) % n) * SPACING);
  });
  return corners;
}

/** Chevrons along the racing line, coloured by what the car should be doing there. */
export function buildRacingLine(renderer, track, speeds, top) {
  const b = new MeshBuilder();
  const n = track.n;
  for (let i = 0; i < n; i += 2) {
    const phase = phaseAt(speeds, i, top);
    let color = phase === 'brake' ? RED : phase === 'corner' ? AMBER : GREEN;
    if (phase === 'brake') {
      const hard = Math.min(1, (speeds[i] - speeds[(i + 2) % n]) / 1.2);
      color = mixColor(AMBER, RED, 0.45 + hard * 0.55);
    }
    const off = track.lineOffset[i];
    const cx = track.xs[i] + track.nx[i] * off, cz = track.zs[i] + track.nz[i] * off;
    const tx = track.tx[i], tz = track.tz[i];
    const rx = track.nx[i], rz = track.nz[i];
    const at = (side, fwd) => [cx + rx * side + tx * fwd, LINE_Y, cz + rz * side + tz * fwd];
    // A chevron pointing along the lap: two arms meeting at the tip.
    b.quad(at(-1.1, -0.9), at(0, 1.0), at(0, 0.3), at(-1.1, -1.6), color, 0.8);
    b.quad(at(0, 1.0), at(1.1, -0.9), at(1.1, -1.6), at(0, 0.3), color, 0.8);
  }
  return b.build(renderer);
}

/**
 * The cue for a car: the next corner within 260 m, how far it is, how far to the red chevrons, and
 * whether to brake now: the car is on the red part of the line (or already faster than the line
 * plans for this spot) and still faster than the corner. `speeds` is the line's own lapSpeeds, so
 * the call and the paint always agree. Returns null on a straight with nothing coming.
 */
export function cornerCue(track, corners, car, speeds) {
  if (!corners.length || car.loc.index < 0) return null;
  const n = track.n;
  const i = car.loc.index;
  let best = null;
  for (const c of corners) {
    const ahead = ((c.apex - i + n) % n) * SPACING;
    if (ahead > 260) continue;
    if (!best || ahead < best.ahead) best = { corner: c, ahead };
  }
  if (!best) return null;
  const speed = Math.max(0, car.forward);
  let red = -1;
  for (let k = 0; k * SPACING <= best.ahead; k += 1) {
    const j = (i + k) % n;
    if (speeds[(j + 1) % n] - speeds[j] < -0.04) {
      red = k * SPACING;
      break;
    }
  }
  const brake = speed > best.corner.speed + 2 && ((red >= 0 && red < 6) || speed > speeds[i] + 1.5);
  return { ...best, brake, distanceToBrake: Math.max(0, red) };
}
