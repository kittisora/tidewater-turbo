// What a slide, a scrape and speed leave behind: tyre smoke, sand, dust, leaf or snow spray, rain
// spray off wet tyres, sparks off the barriers, exhaust flame on a perfect launch, finish-line
// confetti and skid marks that stay on the road. Particles live in a fixed pool; both are written
// into sprite buffers for the renderer.
import { SPRITE_STRIDE } from './renderer.js';
import { hexColor } from './math3d.js';

const MAX_PARTICLES = 1600;
const MAX_SKIDS = 2600;
const QUAD_FLOATS = 6 * SPRITE_STRIDE;

const OFFROAD_COLORS = {
  sand: hexColor('#e6d3a0'),
  ash: hexColor('#4a3f3c'),
  snow: hexColor('#f4f8ff'),
  kerbstone: hexColor('#8a8c94'),
  dust: hexColor('#d9a56c'),
  leaves: hexColor('#c07a32'),
};
const SMOKE = [0.86, 0.87, 0.9];
const SPRAY = [0.8, 0.84, 0.9];
const SPARK = [1.0, 0.72, 0.25];
const FLAME = [1.0, 0.5, 0.12];
const CONFETTI = ['#ffc21a', '#e8403a', '#3b7bff', '#2fbf71', '#ff7ab8', '#ffffff'].map(hexColor);

export function createEffects() {
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 0, r: 1, g: 1, b: 1, a: 1, add: false, gravity: 0, drag: 0 });
  }
  return {
    particles,
    next: 0,
    skids: new Float32Array(MAX_SKIDS * QUAD_FLOATS),
    skidHead: 0,
    skidCount: 0,
    wheels: new Map(),
    alpha: new Float32Array(MAX_PARTICLES * QUAD_FLOATS),
    additive: new Float32Array(MAX_PARTICLES * QUAD_FLOATS),
    shadows: new Float32Array(16 * QUAD_FLOATS),
    seed: 12345,
  };
}

function rand(fx) {
  fx.seed = (fx.seed * 16807) % 2147483647;
  return fx.seed / 2147483647;
}

export function clearEffects(fx) {
  for (const p of fx.particles) p.life = 0;
  fx.skidHead = 0;
  fx.skidCount = 0;
  fx.wheels.clear();
}

export function emit(fx, x, y, z, vx, vy, vz, size, grow, life, color, alpha, additive, gravity = 0, drag = 1.5) {
  const p = fx.particles[fx.next];
  fx.next = (fx.next + 1) % MAX_PARTICLES;
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
  p.size = size; p.grow = grow; p.life = life; p.max = life;
  p.r = color[0]; p.g = color[1]; p.b = color[2]; p.a = alpha; p.add = additive;
  p.gravity = gravity; p.drag = drag;
}

/** Spawn what this car is doing this step: smoke, spray, sparks, flame; lay skid marks. */
export function emitCarEffects(fx, car, track, dt) {
  const fx0 = Math.cos(car.heading), fz0 = Math.sin(car.heading);
  const lx = fz0, lz = -fx0;
  const speed = Math.hypot(car.vx, car.vz);
  const rearX = car.x - fx0 * car.cls.halfLength * 0.62, rearZ = car.z - fz0 * car.cls.halfLength * 0.62;
  const wheels = [[rearX + lx * 0.85, rearZ + lz * 0.85], [rearX - lx * 0.85, rearZ - lz * 0.85]];

  const skid = car.skidding;
  if (skid > 0.05 && !car.offroad) {
    for (let w = 0; w < 2; w += 1) {
      if (rand(fx) < skid * dt * 26) {
        emit(fx, wheels[w][0], 0.35, wheels[w][1], car.vx * 0.15 + (rand(fx) - 0.5) * 2, 0.6 + rand(fx), car.vz * 0.15 + (rand(fx) - 0.5) * 2,
          0.6, 2.6, 1.3 + rand(fx) * 0.8, SMOKE, 0.5 * skid + 0.12, false, -0.3, 1.2);
      }
    }
  }
  layWheelMarks(fx, car, wheels, skid > 0.12 && !car.offroad ? skid : 0);

  // In the rain every tyre throws up a plume of spray that grows with speed.
  if (track.def.weather === 'rain' && speed > 10 && !car.offroad) {
    const rate = Math.min(1, speed / 45) * dt * 18;
    for (let w = 0; w < 2; w += 1) {
      if (rand(fx) < rate) {
        emit(fx, wheels[w][0], 0.25, wheels[w][1], car.vx * 0.6 + (rand(fx) - 0.5) * 2, 0.4 + rand(fx) * 0.8, car.vz * 0.6 + (rand(fx) - 0.5) * 2,
          0.45, 1.9, 0.4 + rand(fx) * 0.3, SPRAY, 0.16, false, 1.5, 2.6);
      }
    }
  }

  if (car.offroad && speed > 6) {
    const color = OFFROAD_COLORS[track.def.offroad.name] ?? SMOKE;
    const rate = Math.min(1, speed / 40) * dt * 40;
    for (let w = 0; w < 2; w += 1) {
      if (rand(fx) < rate) {
        emit(fx, wheels[w][0], 0.2, wheels[w][1], -fx0 * speed * 0.12 + (rand(fx) - 0.5) * 3, 1.5 + rand(fx) * 2.5, -fz0 * speed * 0.12 + (rand(fx) - 0.5) * 3,
          0.5, 1.8, 0.9 + rand(fx) * 0.5, color, 0.75, false, 4, 1.8);
      }
    }
  }

  if (car.scrape > 0.15 && speed > 6) {
    const i = car.loc.index;
    const side = car.loc.lat >= 0 ? 1 : -1;
    const sx = car.x + track.nx[i] * side * 1.0, sz = car.z + track.nz[i] * side * 1.0;
    const count = Math.ceil(car.scrape * 3);
    for (let k = 0; k < count; k += 1) {
      emit(fx, sx + (rand(fx) - 0.5), 0.5 + rand(fx) * 0.4, sz + (rand(fx) - 0.5), car.vx * 0.5 + (rand(fx) - 0.5) * 8, 2 + rand(fx) * 4, car.vz * 0.5 + (rand(fx) - 0.5) * 8,
        0.18, -0.1, 0.35 + rand(fx) * 0.3, SPARK, 1, true, 12, 0.5);
    }
  }

  // Exhaust flame only while a launch boost lasts, so a flame always means "good start".
  if (car.launchBoost > 0.05) {
    const ex = car.x - fx0 * (car.cls.halfLength + 0.2), ez = car.z - fz0 * (car.cls.halfLength + 0.2);
    if (rand(fx) < dt * 40) {
      emit(fx, ex + lx * 0.4, 0.45, ez + lz * 0.4, car.vx * 0.6 - fx0 * 4, 0.3, car.vz * 0.6 - fz0 * 4, 0.35, 0.8, 0.18, FLAME, 0.9, true, 0, 2);
      emit(fx, ex - lx * 0.4, 0.45, ez - lz * 0.4, car.vx * 0.6 - fx0 * 4, 0.3, car.vz * 0.6 - fz0 * 4, 0.35, 0.8, 0.18, FLAME, 0.9, true, 0, 2);
    }
  }
}

function layWheelMarks(fx, car, wheels, strength) {
  let memory = fx.wheels.get(car);
  if (!memory) {
    memory = [{ x: wheels[0][0], z: wheels[0][1], on: false }, { x: wheels[1][0], z: wheels[1][1], on: false }];
    fx.wheels.set(car, memory);
  }
  for (let w = 0; w < 2; w += 1) {
    const m = memory[w];
    const x = wheels[w][0], z = wheels[w][1];
    const dx = x - m.x, dz = z - m.z;
    const d = Math.hypot(dx, dz);
    if (strength <= 0) {
      m.on = false;
      m.x = x; m.z = z;
      continue;
    }
    if (d < 0.7) continue;
    if (m.on && d < 6) addSkidQuad(fx, m.x, m.z, x, z, 0.34, Math.min(0.75, 0.25 + strength * 0.6));
    m.on = true;
    m.x = x; m.z = z;
  }
}

function addSkidQuad(fx, x0, z0, x1, z1, width, alpha) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const px = (-dz / len) * width * 0.5, pz = (dx / len) * width * 0.5;
  const y = 0.03;
  const base = fx.skidHead * QUAD_FLOATS;
  const c = [0.06, 0.06, 0.07, alpha];
  writeQuad(fx.skids, base, [x0 - px, y, z0 - pz], [x0 + px, y, z0 + pz], [x1 + px, y, z1 + pz], [x1 - px, y, z1 - pz], c);
  fx.skidHead = (fx.skidHead + 1) % MAX_SKIDS;
  fx.skidCount = Math.min(MAX_SKIDS, fx.skidCount + 1);
}

/** Write a quad (two triangles) a b c d with uv (0,0) (1,0) (1,1) (0,1). */
function writeQuad(out, base, a, b, c, d, color) {
  const verts = [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]];
  let o = base;
  for (const [p, u, v] of verts) {
    out[o] = p[0]; out[o + 1] = p[1]; out[o + 2] = p[2];
    out[o + 3] = u; out[o + 4] = v;
    out[o + 5] = color[0]; out[o + 6] = color[1]; out[o + 7] = color[2]; out[o + 8] = color[3];
    o += SPRITE_STRIDE;
  }
}

/** Confetti over the finish line. */
export function burstConfetti(fx, x, z, heading) {
  for (let k = 0; k < 140; k += 1) {
    const color = CONFETTI[k % CONFETTI.length];
    emit(fx, x + (rand(fx) - 0.5) * 14, 6 + rand(fx) * 4, z + (rand(fx) - 0.5) * 14,
      (rand(fx) - 0.5) * 10 + Math.cos(heading) * 8, 3 + rand(fx) * 7, (rand(fx) - 0.5) * 10 + Math.sin(heading) * 8,
      0.22, 0, 2.4 + rand(fx) * 1.5, color, 1, false, 5, 0.8);
  }
}

/** Falling snow around a point (the camera), for the snowy island. */
export function emitSnowfall(fx, x, z, dt) {
  const count = Math.floor(dt * 160 + rand(fx));
  for (let k = 0; k < count; k += 1) {
    emit(fx, x + (rand(fx) - 0.5) * 90, 14 + rand(fx) * 10, z + (rand(fx) - 0.5) * 90, (rand(fx) - 0.5) * 2, -3 - rand(fx) * 2, (rand(fx) - 0.5) * 2,
      0.12, 0, 5, [1, 1, 1], 0.9, false, 0, 0);
  }
}

export function updateEffects(fx, dt) {
  for (const p of fx.particles) {
    if (p.life <= 0) continue;
    p.life -= dt;
    const k = Math.max(0, 1 - p.drag * dt);
    p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.05) { p.y = 0.05; p.vy = Math.abs(p.vy) * 0.2; }
    p.size += p.grow * dt;
  }
}

/** Fill the particle sprite buffers facing the camera; returns vertex counts. */
export function buildParticleSprites(fx, basis) {
  const rx = basis.right[0], ry = basis.right[1], rz = basis.right[2];
  const ux = basis.up[0], uy = basis.up[1], uz = basis.up[2];
  let na = 0, nb = 0;
  for (const p of fx.particles) {
    if (p.life <= 0) continue;
    const t = p.life / p.max;
    const s = Math.max(0.02, p.size);
    const a = [p.x - rx * s - ux * s, p.y - ry * s - uy * s, p.z - rz * s - uz * s];
    const b = [p.x + rx * s - ux * s, p.y + ry * s - uy * s, p.z + rz * s - uz * s];
    const c = [p.x + rx * s + ux * s, p.y + ry * s + uy * s, p.z + rz * s + uz * s];
    const d = [p.x - rx * s + ux * s, p.y - ry * s + uy * s, p.z - rz * s + uz * s];
    const color = [p.r, p.g, p.b, p.a * Math.min(1, t * 2.2)];
    if (p.add) { writeQuad(fx.additive, nb * QUAD_FLOATS, a, b, c, d, color); nb += 1; }
    else { writeQuad(fx.alpha, na * QUAD_FLOATS, a, b, c, d, color); na += 1; }
  }
  return { alpha: na * 6, additive: nb * 6 };
}

/** Soft dark boxes under each car. */
export function buildShadowSprites(fx, cars) {
  let n = 0;
  for (const car of cars) {
    if (n >= 16) break;
    const f = [Math.cos(car.heading), Math.sin(car.heading)];
    const l = [f[1], -f[0]];
    const hl = car.cls.halfLength + 0.35, hw = 1.25;
    const corner = (sf, sl) => [car.x + f[0] * hl * sf + l[0] * hw * sl, 0.04, car.z + f[1] * hl * sf + l[1] * hw * sl];
    writeQuad(fx.shadows, n * QUAD_FLOATS, corner(-1, -1), corner(-1, 1), corner(1, 1), corner(1, -1), [0, 0, 0, 0.55]);
    n += 1;
  }
  return n * 6;
}

export function skidVertexCount(fx) {
  return fx.skidCount * 6;
}
