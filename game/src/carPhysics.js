// Arcade car dynamics on the flat island plane. Throttle and brakes act along the car; steering sets
// a yaw rate; the tyres can only bleed off so much sideways speed a second (the grip), so a car
// that turns in too fast slides wide, and a handbrake drops rear grip into a drift. Barriers push
// back and scrub speed, and cars shove each other by mass.
import { angleDelta, clamp, damp } from './math3d.js';
import { locate } from './track.js';

export function createCar(cls, color, trim, name, isPlayer) {
  return {
    cls, color, trim, name, isPlayer,
    x: 0, z: 0, heading: 0, vx: 0, vz: 0, yawRate: 0,
    forward: 0, lateral: 0, steer: 0, throttle: 0, brake: 0, handbrake: false,
    pitch: 0, roll: 0, rpm: 0.2, gear: 1,
    loc: { index: -1, lat: 0, s: 0 },
    offroad: false, drifting: false, skidding: 0, impact: 0, scrape: 0,
    draft: 0, launchBoost: 0, wheelspin: 0, powerMul: 1,
    distance: 0, lap: 0, maxLap: 0, lapStart: 0, lastLap: 0, bestLap: Infinity, lapTimes: [],
    finished: false, finishTime: 0, place: 0, wrongWay: 0, stuck: 0,
  };
}

/** Put a car at distance `s` along the lap with lateral offset `lat`, at rest and facing forward. */
export function placeCar(car, track, s, lat) {
  const n = track.n;
  const f = (((s / track.length) * n) % n + n) % n;
  const i = Math.floor(f);
  const j = (i + 1) % n;
  const t = f - i;
  const x = track.xs[i] + (track.xs[j] - track.xs[i]) * t;
  const z = track.zs[i] + (track.zs[j] - track.zs[i]) * t;
  car.x = x + track.nx[i] * lat;
  car.z = z + track.nz[i] * lat;
  car.heading = track.heading[i];
  car.vx = car.vz = car.yawRate = car.forward = car.lateral = 0;
  car.loc.index = -1;
  locate(track, car.x, car.z, -1, car.loc);
}

const GEAR_TOPS = [0.2, 0.36, 0.52, 0.68, 0.84, 1.02];

/** Advance one car by dt under input {steer -1..1, throttle 0..1, brake 0..1, handbrake}. */
export function stepCar(car, input, track, dt) {
  const cls = car.cls;
  const loc = locate(track, car.x, car.z, car.loc.index, car.loc);
  const onRoad = Math.abs(loc.lat) < track.halfWidth + 0.5;
  car.offroad = !onRoad;
  const off = track.def.offroad;
  let grip = cls.grip * track.def.grip;
  let drag = 0;
  if (!onRoad) {
    grip *= Math.min(1.05, off.grip * cls.offroadGrip);
    drag = off.drag * cls.offroadDrag * 0.34;
  }

  car.steer += (input.steer - car.steer) * damp(9, dt);
  car.throttle = input.throttle;
  car.brake = input.brake;
  car.handbrake = input.handbrake;

  const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
  const rx = -fz, rz = fx;
  let vF = car.vx * fx + car.vz * fz;
  let vL = car.vx * rx + car.vz * rz;

  // Along the car: engine, brakes, rolling and off-track drag.
  const top = cls.topSpeed * car.powerMul * (1 + car.draft * 0.075) * (1 + car.launchBoost * 0.06);
  let accel = 0;
  if (input.throttle > 0) {
    if (vF < -1) accel += cls.brake * input.throttle;
    else {
      const ratio = clamp(vF / top, 0, 1.3);
      const spin = car.wheelspin > 0 ? 0.35 : 1;
      accel += cls.accel * car.powerMul * input.throttle * Math.max(0, 1 - ratio ** 1.7) * (1 + car.launchBoost * 0.7) * spin;
    }
  }
  if (input.brake > 0) {
    if (vF > 1) accel -= cls.brake * input.brake;
    else if (vF > -12) accel -= 7 * input.brake;
  }
  if (input.throttle === 0 && input.brake === 0) accel -= vF * 0.06 + Math.sign(vF) * 0.35;
  if (input.handbrake) accel -= Math.sign(vF) * 3.5;
  accel -= vF * drag;
  accel -= vF * Math.abs(vF) * 0.0006;
  const before = vF;
  vF += accel * dt;
  if (input.brake > 0 && before > 0 && vF < 0 && input.throttle === 0) vF = Math.max(vF, -0.5);
  if (Math.abs(vF) < 0.05 && input.throttle === 0 && input.brake === 0) vF = 0;

  // Turning: a yaw rate from the steering angle, softer at speed.
  const lock = cls.steerLock / (1 + Math.abs(vF) / cls.steerFade);
  let yawTarget = (vF * Math.tan(car.steer * lock)) / cls.wheelbase;
  const sliding = Math.abs(vL) > 3.2 && Math.abs(vF) > 8;
  if (input.handbrake && Math.abs(vF) > 8) {
    yawTarget *= 1.55;
    car.drifting = true;
  } else if (car.drifting && (!sliding || input.throttle === 0)) {
    car.drifting = false;
  }
  if (car.drifting) yawTarget *= 1.2;
  car.yawRate += (yawTarget - car.yawRate) * damp(input.handbrake ? 6 : 11, dt);

  // Sideways: the tyres remove sideways speed up to their grip; a drift grips less.
  let latGrip = grip;
  if (input.handbrake) latGrip *= cls.driftGrip;
  else if (car.drifting) latGrip *= Math.min(1, cls.driftGrip + 0.3);
  const removed = Math.min(Math.abs(vL), latGrip * dt);
  vL -= Math.sign(vL) * removed;
  const slipSpeed = Math.abs(vL);
  if (slipSpeed > 1.5) vF -= Math.sign(vF) * Math.min(Math.abs(vF), Math.min(slipSpeed, 14) * 0.32 * dt);

  // Rebuild the velocity in the old frame, then turn the car.
  car.vx = fx * vF + rx * vL;
  car.vz = fz * vF + rz * vL;
  car.heading += car.yawRate * dt;

  // Self-aligning: a slide past the limit pulls the nose back toward the direction of travel.
  const slip = Math.atan2(vL, Math.max(Math.abs(vF), 1));
  const maxSlip = input.handbrake || car.drifting ? 0.95 : 0.5;
  const excess = Math.abs(slip) - maxSlip;
  if (excess > 0) car.heading += Math.sign(vL) * excess * Math.min(1, dt * 9);

  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.forward = vF;
  car.lateral = vL;
  car.skidding = Math.max(0, Math.min(1, (slipSpeed - 2.5) / 6)) * (Math.abs(vF) > 5 ? 1 : 0);
  if (input.brake > 0.7 && vF > 22 && onRoad) car.skidding = Math.max(car.skidding, 0.35);
  if (car.wheelspin > 0) car.skidding = Math.max(car.skidding, 0.8);

  collideWithBarriers(car, track, dt);

  // Body lean for the eye: nose dips under braking, the body rolls away from the turn.
  car.pitch += (clamp(-accel * 0.0045, -0.05, 0.05) - car.pitch) * damp(6, dt);
  car.roll += (clamp(vF * car.yawRate * 0.0042, -0.07, 0.07) - car.roll) * damp(6, dt);

  // A pretend gearbox, for the engine note and the HUD. It reads road speed (sideways included,
  // so a drift holds its gear) and the revs flare while the tyres are sliding.
  const r = clamp(Math.hypot(vF, vL) / cls.topSpeed, 0, 1.1);
  let gear = 1;
  while (gear < GEAR_TOPS.length && r > GEAR_TOPS[gear - 1]) gear += 1;
  const lo = gear === 1 ? 0 : GEAR_TOPS[gear - 2];
  const hi = GEAR_TOPS[gear - 1];
  const flare = input.throttle > 0.3 ? car.skidding * 0.18 : 0;
  const targetRpm = car.wheelspin > 0 ? 0.95 : Math.min(1, 0.25 + 0.72 * clamp((r - lo) / (hi - lo), 0, 1) + flare);
  car.rpm += (targetRpm - car.rpm) * damp(12, dt);
  car.gear = gear;

  if (car.launchBoost > 0) car.launchBoost = Math.max(0, car.launchBoost - dt / 1.6);
  if (car.wheelspin > 0) car.wheelspin = Math.max(0, car.wheelspin - dt);
  car.impact = Math.max(0, car.impact - dt * 40);
}

function collideWithBarriers(car, track, dt) {
  const loc = locate(track, car.x, car.z, car.loc.index, car.loc);
  const i = loc.index;
  const side = loc.lat >= 0 ? 1 : -1;
  const wall = side > 0 ? track.wallRight[i] : track.wallLeft[i];
  const reach = Math.abs(loc.lat) + 1.05;
  car.scrape = Math.max(0, car.scrape - dt * 4);
  if (reach <= wall) return;
  const nx = -track.nx[i] * side, nz = -track.nz[i] * side;
  const pen = reach - wall;
  car.x += nx * pen;
  car.z += nz * pen;
  const vn = car.vx * nx + car.vz * nz;
  if (vn < 0) {
    car.vx -= 1.3 * vn * nx;
    car.vz -= 1.3 * vn * nz;
    const loss = clamp(-vn * 0.035 * car.cls.wallLoss, 0, 0.4);
    car.vx *= 1 - loss;
    car.vz *= 1 - loss;
    car.impact = Math.max(car.impact, -vn);
    // Glancing blows turn the nose along the barrier.
    const along = Math.atan2(track.tz[i], track.tx[i]);
    const travel = car.vx * track.tx[i] + car.vz * track.tz[i] >= 0 ? along : along + Math.PI;
    car.heading += angleDelta(car.heading, travel) * 0.12;
    car.yawRate *= 0.6;
  }
  const speed = Math.hypot(car.vx, car.vz);
  car.vx *= 1 - Math.min(0.5, dt * 0.6);
  car.vz *= 1 - Math.min(0.5, dt * 0.6);
  car.scrape = Math.min(1, speed / 25);
  locate(track, car.x, car.z, car.loc.index, car.loc);
}

const CIRCLE_RADIUS = 1.02;

/** Each car as two circles (nose and tail); overlapping pairs are pushed apart and exchange momentum. */
export function collideCars(cars, events) {
  for (let a = 0; a < cars.length; a += 1) {
    for (let b = a + 1; b < cars.length; b += 1) {
      const A = cars[a], B = cars[b];
      const dx0 = A.x - B.x, dz0 = A.z - B.z;
      if (dx0 * dx0 + dz0 * dz0 > 36) continue;
      const fa = [Math.cos(A.heading), Math.sin(A.heading)];
      const fb = [Math.cos(B.heading), Math.sin(B.heading)];
      for (const oa of [-0.55, 0.55]) {
        for (const ob of [-0.55, 0.55]) {
          const ax = A.x + fa[0] * oa * A.cls.halfLength, az = A.z + fa[1] * oa * A.cls.halfLength;
          const bx = B.x + fb[0] * ob * B.cls.halfLength, bz = B.z + fb[1] * ob * B.cls.halfLength;
          const dx = ax - bx, dz = az - bz;
          const d = Math.hypot(dx, dz);
          const min = CIRCLE_RADIUS * 2;
          if (d >= min || d < 1e-4) continue;
          const nx = dx / d, nz = dz / d;
          const ia = 1 / A.cls.mass, ib = 1 / B.cls.mass;
          const push = (min - d) / (ia + ib);
          A.x += nx * push * ia; A.z += nz * push * ia;
          B.x -= nx * push * ib; B.z -= nz * push * ib;
          const rel = (A.vx - B.vx) * nx + (A.vz - B.vz) * nz;
          if (rel >= 0) continue;
          const j = (-(1 + 0.25) * rel) / (ia + ib);
          A.vx += j * ia * nx; A.vz += j * ia * nz;
          B.vx -= j * ib * nx; B.vz -= j * ib * nz;
          // An off-centre knock twists both cars a little.
          A.yawRate += (oa * -rel * 0.04) * ia;
          B.yawRate -= (ob * -rel * 0.04) * ib;
          A.impact = Math.max(A.impact, -rel);
          B.impact = Math.max(B.impact, -rel);
          if (events && -rel > 2) events.push({ type: 'bump', a: A, b: B, power: -rel, x: (ax + bx) / 2, z: (az + bz) / 2 });
        }
      }
    }
  }
}

/** Speed in km/h for the HUD. */
export function kmh(car) {
  return Math.round(Math.hypot(car.vx, car.vz) * 3.6);
}
