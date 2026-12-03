// The screenshot scenes behind ?shot=race|start|select|finish. Each one plays the real game forward
// from a fixed seed (the player's car steered by the same driver code as the rivals), stops at a
// telling moment, points the camera, paints twice and sets window.__shotReady for the capture.
import { driveAI } from './aiDriver.js';
import { COUNTDOWN, defaultEntrants } from './race.js';
import { followCar, orbit, podiumShot } from './camera.js';
import { TRACKS } from './trackLibrary.js';
import { UI } from './ui.js';

const IDLE = { steer: 0, throttle: 0, brake: 0, handbrake: false };

function autopilotFor(race, pace) {
  const k = race.cars.indexOf(race.player);
  const driver = race.drivers[k];
  return (step) => {
    if (race.clock < -0.5) return IDLE;
    const controls = driveAI(driver, race.track, race.cars, pace, step);
    return { ...controls };
  };
}

/** Run the countdown and `seconds` of racing, following the player with the chase camera. */
function runFor(api, race, seconds, pilot) {
  const steps = Math.ceil((COUNTDOWN + seconds) / api.STEP);
  api.stepWorld(race, 0, steps - 240, pilot);
  for (let k = 0; k < 240; k += 1) {
    api.stepWorld(race, 0, 1, pilot);
    followCar(api.app.camera, race.player, api.STEP, 'chase');
  }
}

/** Upcoming bend for car: summed curvature over the next ~60 m. */
function bendAhead(race, car) {
  let sum = 0;
  for (let k = 4; k < 24; k += 1) sum += race.track.curvature[(car.loc.index + k) % race.track.n];
  return sum;
}

/** Distance to the closest rival ahead (dir 1) or behind (dir -1) along the lap. */
function nearestRival(race, car, dir) {
  let best = Infinity;
  for (const other of race.cars) {
    if (other === car) continue;
    const gap = (other.distance - car.distance) * dir;
    if (gap > 0 && gap < best) best = gap;
  }
  return best;
}

/** True when no rival sits between the chase camera and the car (it would fill the picture). */
function lensClear(race, car) {
  const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
  for (const other of race.cars) {
    if (other === car) continue;
    const dx = other.x - car.x, dz = other.z - car.z;
    const along = dx * fx + dz * fz;
    const side = dx * -fz + dz * fx;
    if (along > -16 && along < 2 && Math.abs(side) < 4.5) return false;
  }
  return true;
}

/** A good cover moment: a fast bend coming, a rival close ahead, nobody filling the lens. */
function coverMoment(race, car) {
  return Math.abs(bendAhead(race, car)) > 0.16 && car.forward > 36 && car.place > 1 &&
    nearestRival(race, car, 1) < 26 && lensClear(race, car);
}

function stageRace(api) {
  const { app } = api;
  api.startRace('coral', defaultEntrants('marlin', 3), 3);
  const race = app.race;
  const pilot = autopilotFor(race, 0.985);
  runFor(api, race, 46, pilot);
  // Drive on to a corner entry with a rival close ahead, then flick into a handbrake drift.
  for (let k = 0; k < 120 * 30; k += 1) {
    if (coverMoment(race, race.player)) break;
    api.stepWorld(race, 0, 1, pilot);
    followCar(app.camera, race.player, api.STEP, 'chase');
  }
  const turn = Math.sign(bendAhead(race, race.player));
  const drift = (step) => ({ ...pilot(step), handbrake: true, steer: turn, throttle: 1, brake: 0 });
  for (let k = 0; k < 45; k += 1) {
    api.stepWorld(race, 0, 1, drift);
    followCar(app.camera, race.player, api.STEP, 'chase');
  }
  app.banners = [];
}

function stageStart(api) {
  const { app } = api;
  api.startRace('lantern', defaultEntrants('wasp', 5), 3);
  const race = app.race;
  const steps = Math.round((COUNTDOWN - 1.25) / api.STEP);
  api.stepWorld(race, 0, steps, () => IDLE);
  const car = race.player;
  const cam = app.camera;
  const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
  cam.eye[0] = car.x - fx * 8.5 - fz * 1.5;
  cam.eye[1] = 3.4;
  cam.eye[2] = car.z - fz * 8.5 + fx * 1.5;
  cam.target[0] = race.track.xs[0] - fx * 6;
  cam.target[1] = 4.2;
  cam.target[2] = race.track.zs[0] - fz * 6;
  cam.fov = 58;
  cam.shake = 0;
  app.banners = [];
}

function stageSelect(api) {
  const { app } = api;
  app.menu.carIndex = 1;
  app.menu.trackIndex = 1;
  api.goSelect('quick');
  app.menu.row = 0;
  api.refreshShowroom();
  const car = app.showroom;
  orbit(app.camera, car.x, 0.9, car.z, 8.5, 2.2, car.heading + 0.55, 46);
}

function stageFinish(api) {
  const { app } = api;
  api.startRace('pine', defaultEntrants('puffin', 0), 3);
  const race = app.race;
  const pilot = autopilotFor(race, 1.0);
  const limit = Math.ceil((COUNTDOWN + 400) / api.STEP);
  for (let k = 0; k < limit && !race.player.finished; k += 1) api.stepWorld(race, 0, 1, pilot);
  api.showResults();
  app.menu.focus = 0;
  // A second and a half of the cool-down lap: the car rolls clear of the gantry and the confetti.
  for (let k = 0; k < 180; k += 1) {
    api.stepWorld(race, 0, 1, pilot);
    podiumShot(app.camera, race.player, k * api.STEP, api.STEP);
  }
}

const STAGES = { race: stageRace, start: stageStart, select: stageSelect, finish: stageFinish };

export function stageShot(name, api) {
  const stage = STAGES[name] ?? stageRace;
  stage(api);
  let painted = 0;
  const paint = () => {
    api.render();
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
  return { tracks: TRACKS.length, accent: UI.gold };
}
