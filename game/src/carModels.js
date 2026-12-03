// The four car classes: their handling numbers and the low-poly bodies that make each one read at a
// glance from behind (wedge coupe, open-wheel racer with wings, tall rally hatch, pickup with a bed).
import { MeshBuilder } from './meshBuilder.js';
import { hexColor, mixColor, scaleColor } from './math3d.js';

export const CAR_CLASSES = [
  {
    id: 'marlin', name: 'Marlin GT', kind: 'Grand tourer',
    blurb: 'Planted and predictable. The all-rounder.',
    topSpeed: 65, accel: 10.8, brake: 23, grip: 17.2, steerLock: 0.5, steerFade: 30, wheelbase: 2.7,
    mass: 1.0, driftGrip: 0.38, offroadGrip: 1.0, offroadDrag: 1.0, wallLoss: 1.0, halfLength: 2.25,
    stats: { speed: 4, accel: 3, grip: 4, toughness: 3 },
  },
  {
    id: 'wasp', name: 'Wasp F-Wing', kind: 'Open-wheel racer',
    blurb: 'Fastest on tarmac, lost the moment it leaves it.',
    topSpeed: 68, accel: 11.2, brake: 25, grip: 18, steerLock: 0.46, steerFade: 34, wheelbase: 2.9,
    mass: 0.75, driftGrip: 0.3, offroadGrip: 0.7, offroadDrag: 1.6, wallLoss: 1.35, halfLength: 2.4,
    stats: { speed: 5, accel: 4, grip: 5, toughness: 1 },
  },
  {
    id: 'puffin', name: 'Puffin Rally', kind: 'Rally hatch',
    blurb: 'Light and eager to slide. Shrugs off sand and snow.',
    topSpeed: 60, accel: 12.5, brake: 22, grip: 16.5, steerLock: 0.56, steerFade: 26, wheelbase: 2.4,
    mass: 0.85, driftGrip: 0.5, offroadGrip: 1.45, offroadDrag: 0.45, wallLoss: 0.9, halfLength: 1.95,
    stats: { speed: 2, accel: 5, grip: 3, toughness: 3 },
  },
  {
    id: 'ox', name: 'Ox Hauler', kind: 'Pickup truck',
    blurb: 'Slow to wake, impossible to push around.',
    topSpeed: 64.5, accel: 10.2, brake: 21, grip: 16, steerLock: 0.5, steerFade: 28, wheelbase: 3.1,
    mass: 1.7, driftGrip: 0.42, offroadGrip: 1.2, offroadDrag: 0.7, wallLoss: 0.6, halfLength: 2.5,
    stats: { speed: 4, accel: 2, grip: 2, toughness: 5 },
  },
];

export function carClassById(id) {
  return CAR_CLASSES.find((c) => c.id === id) ?? CAR_CLASSES[0];
}

const TYRE = hexColor('#17171b');
const RIM = hexColor('#c9ccd2');
const GLASS = hexColor('#1a2533');
const DARK = hexColor('#22252b');
const CHROME = hexColor('#d8dde3');
const HEAD = hexColor('#fff6d8');
const TAIL = hexColor('#ff2a2a');
const AMBER = hexColor('#ffb830');

function wheel(b, x, y, z, radius, width) {
  b.cylinder(x, y, z, radius, width, 10, TYRE, 0, true);
  b.cylinder(x + Math.sign(x) * (width / 2 + 0.005), y, z, radius * 0.55, 0.02, 8, RIM, 0, true);
}

function marlin(b, body, trim) {
  b.block([
    [-0.98, 0.3, -2.22], [0.98, 0.3, -2.22], [0.98, 0.3, 2.25], [-0.98, 0.3, 2.25],
    [-0.96, 0.84, -2.16], [0.96, 0.84, -2.16], [0.92, 0.62, 2.22], [-0.92, 0.62, 2.22],
  ], body);
  b.taper(0.82, 1.22, 0.86, -1.4, 0.8, 0.66, -1.02, 0.18, GLASS);
  b.taper(1.2, 1.27, 0.66, -1.02, 0.18, 0.6, -0.96, 0.1, body);
  b.box(0, 0.9, -1.6, 1.6, 0.08, 0.95, body);
  b.box(-0.72, 1.06, -2.02, 0.07, 0.3, 0.18, DARK);
  b.box(0.72, 1.06, -2.02, 0.07, 0.3, 0.18, DARK);
  b.box(0, 1.22, -2.05, 1.86, 0.07, 0.42, trim);
  b.box(0, 0.42, 2.27, 1.7, 0.18, 0.06, DARK);
  b.box(-0.62, 0.64, 2.2, 0.46, 0.1, 0.08, HEAD, 1);
  b.box(0.62, 0.64, 2.2, 0.46, 0.1, 0.08, HEAD, 1);
  b.box(-0.64, 0.72, -2.24, 0.52, 0.12, 0.05, TAIL, 1);
  b.box(0.64, 0.72, -2.24, 0.52, 0.12, 0.05, TAIL, 1);
  b.box(0, 0.86, 0.9, 0.36, 0.02, 2.4, trim);
  for (const z of [1.45, -1.45]) for (const x of [-0.9, 0.9]) wheel(b, x, 0.36, z, 0.36, 0.3);
}

function wasp(b, body, trim) {
  b.taper(0.24, 0.56, 0.24, 1.0, 2.45, 0.12, 1.0, 2.35, body);
  b.taper(0.2, 0.72, 0.44, -1.7, 1.2, 0.34, -1.5, 1.0, body);
  b.box(-0.64, 0.44, -0.35, 0.42, 0.42, 1.7, body);
  b.box(0.64, 0.44, -0.35, 0.42, 0.42, 1.7, body);
  b.taper(0.7, 1.18, 0.26, -1.95, -0.15, 0.08, -1.95, -0.5, body);
  b.box(0, 0.74, 0.38, 0.52, 0.05, 0.85, DARK);
  b.box(0, 0.94, 0.2, 0.34, 0.32, 0.38, trim);
  b.box(0, 0.94, 0.4, 0.3, 0.1, 0.04, GLASS);
  b.box(0, 0.17, 2.32, 1.95, 0.06, 0.48, trim);
  b.box(-0.97, 0.27, 2.32, 0.05, 0.22, 0.52, body);
  b.box(0.97, 0.27, 2.32, 0.05, 0.22, 0.52, body);
  b.box(0, 1.2, -2.2, 1.55, 0.09, 0.48, trim);
  b.box(0, 1.02, -2.2, 1.55, 0.05, 0.3, trim);
  b.box(-0.78, 0.95, -2.2, 0.05, 0.6, 0.6, body);
  b.box(0.78, 0.95, -2.2, 0.05, 0.6, 0.6, body);
  b.box(0, 0.85, -2.05, 0.1, 0.5, 0.16, DARK);
  b.box(0, 0.5, -2.28, 0.16, 0.12, 0.05, TAIL, 1);
  wheel(b, -0.86, 0.36, 1.6, 0.36, 0.34);
  wheel(b, 0.86, 0.36, 1.6, 0.36, 0.34);
  wheel(b, -0.86, 0.43, -1.45, 0.43, 0.46);
  wheel(b, 0.86, 0.43, -1.45, 0.43, 0.46);
}

function puffin(b, body, trim) {
  b.block([
    [-0.94, 0.38, -1.88], [0.94, 0.38, -1.88], [0.94, 0.38, 1.95], [-0.94, 0.38, 1.95],
    [-0.92, 1.0, -1.86], [0.92, 1.0, -1.86], [0.9, 0.86, 1.92], [-0.9, 0.86, 1.92],
  ], body);
  b.taper(0.98, 1.62, 0.88, -1.84, 0.8, 0.8, -1.78, -0.02, GLASS);
  b.taper(1.6, 1.7, 0.8, -1.8, 0.0, 0.78, -1.78, -0.06, body);
  b.box(0, 1.62, -1.9, 1.5, 0.07, 0.34, trim);
  b.box(0, 1.76, -0.2, 1.3, 0.05, 0.9, DARK);
  for (const x of [-0.48, -0.16, 0.16, 0.48]) b.box(x, 1.86, 0.18, 0.24, 0.2, 0.12, HEAD, 1);
  b.box(0, 0.88, 1.2, 0.5, 0.02, 1.4, trim);
  b.box(0, 1.0, -0.9, 1.86, 0.03, 0.4, trim);
  b.box(-0.82, 0.3, -1.25, 0.34, 0.34, 0.04, DARK);
  b.box(0.82, 0.3, -1.25, 0.34, 0.34, 0.04, DARK);
  b.box(-0.82, 0.3, 1.2, 0.34, 0.3, 0.04, DARK);
  b.box(0.82, 0.3, 1.2, 0.34, 0.3, 0.04, DARK);
  b.box(-0.6, 0.86, 1.94, 0.4, 0.14, 0.06, HEAD, 1);
  b.box(0.6, 0.86, 1.94, 0.4, 0.14, 0.06, HEAD, 1);
  b.box(-0.7, 0.86, -1.9, 0.28, 0.2, 0.05, TAIL, 1);
  b.box(0.7, 0.86, -1.9, 0.28, 0.2, 0.05, TAIL, 1);
  for (const z of [1.25, -1.25]) for (const x of [-0.88, 0.88]) wheel(b, x, 0.38, z, 0.38, 0.32);
}

function ox(b, body, trim) {
  b.box(0, 0.78, 0, 1.96, 0.46, 4.9, DARK);
  b.box(0, 1.27, 1.75, 2.0, 0.52, 1.45, body);
  b.taper(1.0, 1.54, 1.0, -0.45, 1.05, 1.0, -0.45, 1.05, body);
  b.taper(1.52, 1.98, 0.96, -0.42, 1.02, 0.9, -0.36, 0.72, GLASS);
  b.taper(1.96, 2.06, 0.9, -0.36, 0.72, 0.88, -0.32, 0.66, body);
  b.box(0, 2.12, 0.3, 1.4, 0.12, 0.18, AMBER, 1);
  b.box(0, 1.06, -1.5, 1.96, 0.08, 2.0, scaleColor(body, 0.55));
  b.box(-0.96, 1.32, -1.5, 0.08, 0.52, 2.0, body);
  b.box(0.96, 1.32, -1.5, 0.08, 0.52, 2.0, body);
  b.box(0, 1.32, -2.46, 1.96, 0.52, 0.08, body);
  b.box(0, 1.16, 2.58, 1.6, 0.08, 0.08, CHROME);
  b.box(0, 1.4, 2.58, 1.6, 0.08, 0.08, CHROME);
  b.box(-0.6, 1.25, 2.58, 0.08, 0.6, 0.08, CHROME);
  b.box(0.6, 1.25, 2.58, 0.08, 0.6, 0.08, CHROME);
  b.box(0, 1.27, 2.48, 1.2, 0.2, 0.04, DARK);
  b.box(-0.72, 1.36, 2.49, 0.4, 0.14, 0.04, HEAD, 1);
  b.box(0.72, 1.36, 2.49, 0.4, 0.14, 0.04, HEAD, 1);
  b.box(-0.82, 1.4, -2.51, 0.24, 0.3, 0.04, TAIL, 1);
  b.box(0.82, 1.4, -2.51, 0.24, 0.3, 0.04, TAIL, 1);
  b.box(0, 1.56, 1.1, 1.96, 0.03, 0.5, trim);
  for (const z of [1.62, -1.55]) for (const x of [-0.96, 0.96]) wheel(b, x, 0.5, z, 0.5, 0.4);
}

const BUILDERS = { marlin, wasp, puffin, ox };

/** One car's mesh in its own frame (forward +z, up +y, wheels on y = 0) in a body colour. */
export function buildCarMesh(renderer, classId, colorHex, trimHex) {
  const b = new MeshBuilder();
  const body = hexColor(colorHex);
  const trim = trimHex ? hexColor(trimHex) : mixColor(body, [1, 1, 1], 0.75);
  BUILDERS[classId](b, body, trim);
  return b.build(renderer);
}

/** The start-light lamp: a small glowing block drawn five times under the gantry with a tint. */
export function buildLampMesh(renderer) {
  const b = new MeshBuilder();
  b.box(0, 0, 0, 0.62, 0.62, 0.3, [1, 1, 1], 1);
  return b.build(renderer);
}
