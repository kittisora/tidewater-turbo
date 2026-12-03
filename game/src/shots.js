// The screenshot scenes behind ?shot=race|brake|select|start (and title|finish|ghost for checking
// the other screens). Each one plays the real game forward from a fixed seed (the player's car
// steered by the same driver code as the rivals), stops at a telling moment, points the camera,
// paints three times and sets window.__shotReady for the capture. Optional query keys (track, car,
// slot, at, pace, cam, weather) try other islands, moments and weather.
import { driveAI } from './aiDriver.js';
import { COUNTDOWN, defaultEntrants } from './race.js';
import { followCar, orbit } from './camera.js';
import { cornerCue } from './racingLine.js';
import { CAR_CLASSES } from './carModels.js';
import { TRACKS } from './trackLibrary.js';
import { UI } from './ui.js';

const IDLE = { steer: 0, throttle: 0, brake: 0, handbrake: false };

function autopilotFor(race, pace) {
  const k = race.cars.indexOf(race.player);
  const driver = race.drivers[k];
  return (step) => (race.clock < -0.5 ? IDLE : { ...driveAI(driver, race.track, race.cars, pace, step) });
}

/** Run the countdown and `seconds` of racing, following the player with the chase camera. */
function runFor(api, race, seconds, pilot, mode) {
  const steps = Math.ceil((COUNTDOWN + seconds) / api.STEP);
  api.stepWorld(race, 0, steps - 240, pilot);
  for (let k = 0; k < 240; k += 1) {
    api.stepWorld(race, 0, 1, pilot);
    followCar(api.app.camera, race.player, api.STEP, mode);
  }
}

/** Upcoming bend for car: summed curvature over the next ~60 m. */
function bendAhead(race, car) {
  let sum = 0;
  for (let k = 4; k < 24; k += 1) sum += race.track.curvature[(car.loc.index + k) % race.track.n];
  return sum;
}

/** Distance to the closest rival ahead along the lap. */
function rivalAhead(race, car) {
  let best = Infinity;
  for (const other of race.cars) {
    const gap = other.distance - car.distance;
    if (other !== car && gap > 0 && gap < best) best = gap;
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

/** How far ahead the start/finish gantry is, and how far off the nose it sits (radians). */
function gantryView(race, car) {
  const g = race.track.gantry;
  const dx = g.x - car.x, dz = g.z - car.z;
  const off = Math.atan2(dz, dx) - car.heading;
  return { distance: Math.hypot(dx, dz), angle: Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) };
}

/** Step on, chase camera following, until `ok()` or `seconds` pass. */
function driveUntil(api, race, pilot, ok, seconds, mode) {
  for (let k = 0; k < seconds / api.STEP; k += 1) {
    if (ok()) return true;
    api.stepWorld(race, 0, 1, pilot);
    followCar(api.app.camera, race.player, api.STEP, mode);
  }
  return false;
}

/**
 * The cover: the final corner of the last lap, a rival close ahead, the finish gantry and the
 * harbour wheel in view up the road, the lap's sector splits and corner grades on the HUD, then a
 * handbrake flick into a drift. The player's car is driven a little under the line's pace, as a
 * person would, so its corners collect a mix of grades.
 */
function stageRace(api, q) {
  const { app } = api;
  api.startRace(q('track', 'quay'), defaultEntrants(q('car', 'bison'), Number(q('slot', 4))), 3);
  const race = app.race;
  const car = race.player;
  const pilot = autopilotFor(race, Number(q('pace', 0.97)));
  runFor(api, race, Number(q('at', 118)), pilot, 'chase');
  const near = Number(q('near', 70)), far = Number(q('far', 190));
  driveUntil(api, race, pilot, () => {
    const g = gantryView(race, car);
    return g.distance > near && g.distance < far && g.angle < 0.42 && car.forward > 30 && car.place > 1 &&
      rivalAhead(race, car) < 30 && lensClear(race, car);
  }, 90, 'chase');
  const turn = Math.sign(bendAhead(race, car)) || 1;
  const drift = (step) => ({ ...pilot(step), handbrake: true, steer: turn, throttle: 1, brake: 0 });
  for (let k = 0; k < Number(q('flick', 45)); k += 1) {
    api.stepWorld(race, 0, 1, drift);
    followCar(app.camera, car, api.STEP, 'chase');
  }
  app.banners = [];
}

/**
 * The braking test: a hairpin coming up, the line on the road turned red, the 150/100/50 boards
 * by the barrier, a rival's brake lights ahead and the BRAKE call in the corner panel.
 */
function stageBrake(api, q) {
  const { app } = api;
  api.startRace(q('track', 'mesa'), defaultEntrants(q('car', 'wasp'), Number(q('slot', 6))), 3);
  const race = app.race;
  const car = race.player;
  const pilot = autopilotFor(race, 0.985);
  const mode = q('cam', 'high');
  const follow = mode === 'high' ? 'far' : mode;
  runFor(api, race, Number(q('at', 2)), pilot, follow);
  const lo = Number(q('near', 65)), hi = Number(q('far', 85));
  const grades = q('grades', 'HAIRPIN,TIGHT').split(',');
  driveUntil(api, race, pilot, () => {
    const cue = cornerCue(race.track, app.scene.corners, car, app.scene.speeds);
    return cue && cue.brake && grades.includes(cue.corner.grade) && cue.ahead > lo && cue.ahead < hi &&
      rivalAhead(race, car) < 40 && lensClear(race, car);
  }, 120, follow);
  if (mode === 'high') {
    // Up and back, looking down the braking zone into the corner.
    const cam = app.camera;
    const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
    const back = Number(q('back', 15)), up = Number(q('up', 8)), look = Number(q('look', 40));
    cam.eye[0] = car.x - fx * back;
    cam.eye[1] = up;
    cam.eye[2] = car.z - fz * back;
    cam.target[0] = car.x + fx * look;
    cam.target[1] = 0;
    cam.target[2] = car.z + fz * look;
    cam.fov = Number(q('fov', 58));
    cam.shake = 0;
  }
  app.banners = [];
}

function stageSelect(api, q) {
  const { app } = api;
  app.menu.carIndex = Math.max(0, CAR_CLASSES.findIndex((c) => c.id === q('car', 'heron')));
  app.menu.trackIndex = Math.max(0, TRACKS.findIndex((t) => t.id === q('track', 'mesa')));
  app.menu.reverse = q('dir', 'forward') === 'reverse';
  api.goSelect(q('mode', 'quick'));
  app.menu.row = Number(q('row', 1));
  api.refreshShowroom();
  const car = app.showroom;
  orbit(app.camera, car.x, 0.9, car.z, 8.5, 2.2, car.heading + 0.55, 46);
}

/** The grid with four of the five lights on, seen from behind and above the back row. */
function stageStart(api, q) {
  const { app } = api;
  api.startRace(q('track', 'amber'), defaultEntrants(q('car', 'wasp'), Number(q('slot', 7))), 3);
  const race = app.race;
  api.stepWorld(race, 0, Math.round((COUNTDOWN - 1.25) / api.STEP), () => IDLE);
  const track = race.track;
  const fx = track.tx[0], fz = track.tz[0];
  const back = race.cars.reduce((m, c) => Math.min(m, (c.x - track.xs[0]) * fx + (c.z - track.zs[0]) * fz), 0);
  const cam = app.camera;
  const behind = -back + Number(q('behind', 10)), side = Number(q('side', 7)), height = Number(q('height', 6.5));
  cam.eye[0] = track.xs[0] - fx * behind + track.nx[0] * side;
  cam.eye[1] = height;
  cam.eye[2] = track.zs[0] - fz * behind + track.nz[0] * side;
  cam.target[0] = track.xs[0] - fx * Number(q('look', 14));
  cam.target[1] = 2.6;
  cam.target[2] = track.zs[0] - fz * Number(q('look', 14));
  cam.fov = Number(q('fov', 56));
  cam.shake = 0;
  cam.ready = true;
  app.banners = [];
}

/** The title screen over the attract-mode race. */
function stageTitle(api) {
  api.goTitle();
  api.stepWorld(api.app.attract, 0, 240, null);
  followCar(api.app.camera, api.app.attract.cars[0], api.STEP, 'far', true);
}

/** The result sheet of a finished race, for checking the medals and the table. */
function stageFinish(api, q) {
  const { app } = api;
  app.mode = q('mode', 'quick');
  api.startRace(q('track', 'coral'), app.mode === 'trial'
    ? [{ name: 'You', car: q('car', 'marlin'), color: '#ffc21a', trim: '#141414', player: true }]
    : defaultEntrants(q('car', 'marlin'), Number(q('slot', 3))), 3);
  const race = app.race;
  const pilot = autopilotFor(race, 1.0);
  for (let k = 0; k < (COUNTDOWN + 400) / api.STEP && !race.player.finished; k += 1) api.stepWorld(race, 0, 1, pilot);
  api.showResults();
  followCar(app.camera, race.player, api.STEP, 'far', true);
}

/** Time Trial on the second lap, with the ghost of the first lap driving alongside. */
function stageGhost(api, q) {
  const { app } = api;
  app.mode = 'trial';
  api.startRace(q('track', 'coral'), [{ name: 'You', car: q('car', 'marlin'), color: '#ffc21a', trim: '#141414', player: true }], 3);
  const race = app.race;
  const car = race.player;
  let pilot = autopilotFor(race, 1.0);
  driveUntil(api, race, pilot, () => car.lapTimes.length >= 1, 200, 'chase');
  pilot = autopilotFor(race, Number(q('pace', 0.9)));
  driveUntil(api, race, pilot, () => false, Number(q('at', 12)), 'chase');
}

const STAGES = { race: stageRace, brake: stageBrake, select: stageSelect, start: stageStart, title: stageTitle, finish: stageFinish, ghost: stageGhost };

export function stageShot(name, api, params = new URLSearchParams()) {
  const q = (key, fallback) => params.get(key) ?? fallback;
  const stage = STAGES[name] ?? stageRace;
  api.app.menu.weather = q('weather', 'clear');
  stage(api, q);
  if (api.app.race) api.app.showLine = q('line', '1') === '1';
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
