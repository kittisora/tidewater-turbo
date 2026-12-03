// The cameras: a chase view that swings with a drift and widens its lens with speed, a far chase and
// a bonnet view, a sweeping fly-in over the grid while the lights come on, a slow orbit for menus,
// and a tracking shot behind the result sheet. Shake comes from knocks and rough ground.
import { clamp, damp, lerp, lookAt, mat4, multiply, perspective } from './math3d.js';

export const CAMERA_MODES = ['chase', 'far', 'hood'];

export function createCamera() {
  return {
    eye: [0, 6, -12],
    target: [0, 0, 0],
    up: [0, 1, 0],
    fov: 62,
    view: mat4(),
    proj: mat4(),
    viewProj: mat4(),
    basis: { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1] },
    tanX: 1,
    tanY: 1,
    yaw: 0,
    shake: 0,
    ready: false,
    seed: 1,
  };
}

function noise(cam) {
  cam.seed = (cam.seed * 16807) % 2147483647;
  return cam.seed / 2147483647 - 0.5;
}

/** Recompute the matrices for the current eye, target and fov at an aspect ratio. */
export function updateMatrices(cam, aspect) {
  const eye = cam.eye;
  if (cam.shake > 0.001) {
    eye[0] += noise(cam) * cam.shake;
    eye[1] += noise(cam) * cam.shake * 0.6;
    eye[2] += noise(cam) * cam.shake;
  }
  const fovY = (cam.fov * Math.PI) / 180;
  perspective(cam.proj, fovY, aspect, 0.4, 3200);
  lookAt(cam.view, eye, cam.target, cam.up, cam.basis);
  multiply(cam.viewProj, cam.proj, cam.view);
  cam.tanY = Math.tan(fovY / 2);
  cam.tanX = cam.tanY * aspect;
}

/** Follow `car` in a mode: chase, far or hood. */
export function followCar(cam, car, dt, mode, snap = false) {
  const speed = Math.hypot(car.vx, car.vz);
  const travel = speed > 3 ? Math.atan2(car.vz, car.vx) : car.heading;
  // Swing between where the car points and where it travels, so a drift shows its angle.
  const slip = Math.atan2(Math.sin(travel - car.heading), Math.cos(travel - car.heading));
  const wanted = car.heading + clamp(slip, -0.9, 0.9) * 0.55;
  if (!cam.ready || snap) cam.yaw = wanted;
  const dy = Math.atan2(Math.sin(wanted - cam.yaw), Math.cos(wanted - cam.yaw));
  cam.yaw += dy * damp(mode === 'hood' ? 20 : 7, dt);
  const fx = Math.cos(cam.yaw), fz = Math.sin(cam.yaw);
  let dist, height, look, aim;
  if (mode === 'hood') {
    dist = -0.6; height = 1.45; look = 30; aim = 0.9;
  } else if (mode === 'far') {
    dist = 13 + speed * 0.05; height = 4.6 + speed * 0.02; look = 8; aim = 1.3;
  } else {
    dist = 7.4 + speed * 0.04; height = 2.7 + speed * 0.012; look = 6; aim = 1.15;
  }
  const ex = car.x - fx * dist, ez = car.z - fz * dist, ey = height;
  const k = !cam.ready || snap || mode === 'hood' ? 1 : damp(14, dt);
  cam.eye[0] = lerp(cam.eye[0], ex, k);
  cam.eye[1] = lerp(cam.eye[1], ey, k);
  cam.eye[2] = lerp(cam.eye[2], ez, k);
  cam.target[0] = car.x + fx * look;
  cam.target[1] = aim;
  cam.target[2] = car.z + fz * look;
  const fovWanted = (mode === 'hood' ? 70 : 60) + Math.min(speed, 75) * 0.26 + car.draft * 4 + car.launchBoost * 6;
  cam.fov = !cam.ready || snap ? fovWanted : lerp(cam.fov, fovWanted, damp(3, dt));
  const rough = car.offroad ? Math.min(speed / 40, 1) * 0.12 : 0;
  cam.shake = Math.max(cam.shake * Math.exp(-dt * 6), rough, Math.min(car.impact / 30, 0.8));
  cam.ready = true;
}

/**
 * The grid fly-in during the countdown: from high in front of the gantry down to behind the
 * player's car. `t` runs 0..1.
 */
export function sweepToCar(cam, track, car, t) {
  const e = t * t * (3 - 2 * t);
  const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
  const nx = -fz, nz = fx;
  const startEye = [track.xs[0] + fx * 26 + nx * 10, 16, track.zs[0] + fz * 26 + nz * 10];
  const endEye = [car.x - fx * 7.6, 2.75, car.z - fz * 7.6];
  const startTarget = [car.x, 1, car.z];
  const endTarget = [car.x + fx * 6, 1.15, car.z + fz * 6];
  // Arc out to the side on the way so the grid passes by the lens.
  const swing = Math.sin(e * Math.PI) * 14;
  for (let k = 0; k < 3; k += 1) {
    cam.eye[k] = lerp(startEye[k], endEye[k], e);
    cam.target[k] = lerp(startTarget[k], endTarget[k], e);
  }
  cam.eye[0] += nx * swing;
  cam.eye[2] += nz * swing;
  cam.eye[1] += Math.sin(e * Math.PI) * 5;
  cam.fov = lerp(48, 60, e);
  cam.yaw = car.heading;
  cam.shake = 0;
  cam.ready = true;
}

/** A slow orbit round a point, for menus. */
export function orbit(cam, x, y, z, radius, height, angle, fov = 50) {
  cam.eye[0] = x + Math.cos(angle) * radius;
  cam.eye[1] = y + height;
  cam.eye[2] = z + Math.sin(angle) * radius;
  cam.target[0] = x;
  cam.target[1] = y;
  cam.target[2] = z;
  cam.fov = fov;
  cam.shake = 0;
  cam.ready = false;
}

/**
 * The cool-down shot behind the result sheet: a tracking view from in front of the car, on the
 * side of the road with more room, aimed so the car sits in the left third of the picture (the
 * sheet covers the right). `time` slowly swings the angle.
 */
export function podiumShot(cam, car, time, dt) {
  const side = car.loc.lat > 0 ? -1 : 1;
  const wanted = side * (0.7 + 0.18 * Math.sin(time * 0.25));
  if (!cam.ready || cam.podium === undefined) cam.podium = wanted;
  cam.podium += (wanted - cam.podium) * damp(1.2, dt);
  const a = car.heading + cam.podium;
  const ex = car.x + Math.cos(a) * 15, ez = car.z + Math.sin(a) * 15;
  // Screen right for a camera looking along (fx, fz) is (-fz, fx); push the aim point that way.
  const len = Math.hypot(car.x - ex, car.z - ez) || 1;
  const fx = (car.x - ex) / len, fz = (car.z - ez) / len;
  cam.eye[0] = ex;
  cam.eye[1] = 3.1;
  cam.eye[2] = ez;
  cam.target[0] = car.x - fz * 5.4;
  cam.target[1] = 1.2;
  cam.target[2] = car.z + fx * 5.4;
  cam.fov = 44;
  cam.shake = 0;
  cam.yaw = car.heading;
  cam.ready = true;
}
