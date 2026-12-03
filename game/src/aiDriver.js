// Rival drivers. Each follows the racing line with its own lane bias, looks further ahead the faster
// it goes, brakes to a speed profile worked out for its own car's grip, swings out to pass a car in
// its way, and reverses out of trouble. The same driver also steers the player's car in the attract
// mode, the cool-down lap and the screenshot scenes.
import { angleDelta, clamp } from './math3d.js';
import { SPACING, speedProfile } from './track.js';

export function createDriver(car, track, skill, random) {
  const cls = car.cls;
  const grip = cls.grip * track.def.grip * 0.93;
  return {
    car,
    skill,
    random,
    profile: speedProfile(track, grip, cls.brake * 0.72, cls.topSpeed),
    lane: (random() - 0.5) * 2.2,
    laneTarget: 0,
    laneTimer: 0,
    stuckTime: 0,
    reverseTime: 0,
    lateBrake: 0,
    mistakeTimer: 8 + random() * 20,
    controls: { steer: 0, throttle: 0, brake: 0, handbrake: false },
  };
}

/** The controls for this step. `others` are the other cars; `pace` scales the target speeds. */
export function driveAI(driver, track, others, pace, dt) {
  const input = driver.controls;
  const car = driver.car;
  const n = track.n;
  const i = car.loc.index < 0 ? 0 : car.loc.index;
  const speed = car.forward;

  if (driver.reverseTime > 0) {
    driver.reverseTime -= dt;
    const j = (i + 6) % n;
    const desired = Math.atan2(track.zs[j] - car.z, track.xs[j] - car.x);
    input.steer = -clamp(angleDelta(car.heading, desired) * 2, -1, 1);
    input.throttle = 0;
    input.brake = 1;
    input.handbrake = false;
    return input;
  }

  // Wander a little between lanes so the field does not drive in single file.
  driver.laneTimer -= dt;
  if (driver.laneTimer <= 0) {
    driver.laneTimer = 2 + driver.random() * 4;
    driver.laneTarget = (driver.random() - 0.5) * 3;
  }

  // Pass: a slower car close ahead in our lane pushes our line to its emptier side.
  let avoid = 0;
  const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x, dz = other.z - car.z;
    const along = dx * fx + dz * fz;
    if (along < 1 || along > 26) continue;
    const side = dx * -fz + dz * fx;
    if (Math.abs(side) > 3.4) continue;
    const closing = speed - other.forward;
    if (closing < -2 && along > 8) continue;
    const room = other.loc.lat;
    const dir = room > 0 ? -1 : 1;
    avoid += dir * (3.6 - Math.abs(side)) * (1 - along / 30) * 1.8;
  }
  driver.lane += (driver.laneTarget + avoid - driver.lane) * Math.min(1, dt * 1.6);

  const lookMetres = 7 + Math.abs(speed) * 0.42;
  const j = (i + Math.max(2, Math.round(lookMetres / SPACING))) % n;
  const limit = track.halfWidth - 1.4;
  const offset = clamp(track.lineOffset[j] + driver.lane, -limit, limit);
  const tx = track.xs[j] + track.nx[j] * offset;
  const tz = track.zs[j] + track.nz[j] * offset;
  const desired = Math.atan2(tz - car.z, tx - car.x);
  const error = angleDelta(car.heading, desired);
  input.steer = clamp(error * 2.4 - car.yawRate * 0.08, -1, 1);

  // Speed: the slowest the profile allows over the next few samples, scaled by skill and pace.
  let target = Infinity;
  for (let k = 1; k <= 4; k += 1) target = Math.min(target, driver.profile[(i + k) % n]);
  driver.mistakeTimer -= dt;
  if (driver.mistakeTimer <= 0) {
    driver.mistakeTimer = 14 + driver.random() * 26;
    driver.lateBrake = 1.2;
  }
  let scale = driver.skill * pace;
  if (driver.lateBrake > 0) {
    driver.lateBrake -= dt;
    scale *= 1.12;
  }
  target *= scale;
  if (car.offroad) target = Math.min(target, 30);
  if (speed < target - 0.8) {
    input.throttle = 1;
    input.brake = 0;
  } else if (speed > target + 1.2) {
    input.throttle = 0;
    input.brake = clamp((speed - target) / 5, 0.25, 1);
  } else {
    input.throttle = 0.45;
    input.brake = 0;
  }
  input.handbrake = false;
  if (Math.abs(error) > 1.3 && speed > 10 && speed < 26) input.handbrake = true;

  // Stuck against something: back out.
  if (Math.abs(speed) < 2 && input.throttle > 0) {
    driver.stuckTime += dt;
    if (driver.stuckTime > 1.6) {
      driver.stuckTime = 0;
      driver.reverseTime = 1.1;
    }
  } else {
    driver.stuckTime = Math.max(0, driver.stuckTime - dt);
  }
  return input;
}
