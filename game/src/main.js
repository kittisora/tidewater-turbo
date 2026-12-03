// Boot and the one loop. The game moves between screens (title, select, race, pause, results, cup
// standings); a race advances in fixed 1/120 s steps with the player's corners graded as they are
// taken, the camera and effects follow, the 3D scene is drawn with a speed blur, then the HUD or menu
// on the overlay canvas. ?shot=NAME stages a screenshot scene.
// What the game is (features, and a note for reviewers).
import { TAGLINE } from './about.js';
// The racing itself: tracks, cars, the race and its rules, the cup and the records.
import { buildTrack } from './track.js';
import { CUPS, TRACKS, trackById } from './trackLibrary.js';
import { CAR_CLASSES } from './carModels.js';
import { createCar, placeCar } from './carPhysics.js';
import { COUNTDOWN, PLAYER_COLOR, PLAYER_TRIM, ROSTER, classification, createRace, defaultEntrants, raceTime, stepRace } from './race.js';
import { championshipGrid, createChampionship, currentTrackId, scoreRound } from './championship.js';
import { loadRecords, recordCup, submitResult, formatTime } from './save.js';
import { medalFor, medalTimes } from './medals.js';
import { WEATHERS, withWeather } from './weather.js';
import { createGhost, finishGhostLap, ghostPose, recordGhost } from './ghost.js';
import { createGrader, updateGrader } from './cornerGrades.js';
// What the player touches, reads and hears.
import { createInput } from './input.js';
import { beginOverlay, hitButton, ordinal, UI } from './ui.js';
import { drawRaceHud } from './hud.js';
import { PAUSE_ITEMS, TITLE_ITEMS, drawPause, drawResults, drawSelect, drawStandings, drawTitle } from './menus.js';
import { CAMERA_MODES, createCamera, followCar, orbit, podiumShot, sweepToCar, updateMatrices } from './camera.js';
import { createAudio } from './audio.js';
import { burstConfetti, clearEffects, createEffects, emitCarEffects, emitSnowfall, updateEffects } from './effects.js';
// The 3D world it is drawn in, and the screenshot scenes.
import { createRenderer } from './renderer.js';
import { createScene, disposeScene, renderScene, useRacingLine } from './scene.js';
import { stageShot } from './shots.js';

export const STEP = 1 / 120;
const RESULTS_DELAY = 3.4;

const sceneCanvas = document.getElementById('scene');
const hudCanvas = document.getElementById('hud');
const status = document.getElementById('status');
const renderer = createRenderer(sceneCanvas);
const hud = hudCanvas.getContext('2d');

const app = {
  screen: 'title',
  mode: 'quick',
  menu: { focus: 0, row: 0, carIndex: 0, trackIndex: 0, cupIndex: 0, reverse: false, weather: 'clear' },
  scene: null,
  race: null,
  attract: null,
  showroom: null,
  fx: createEffects(),
  camera: createCamera(),
  cameraMode: 0,
  showLine: true,
  ghost: null,
  ghosts: new Map(),
  grader: createGrader(),
  banners: [],
  champ: null,
  result: null,
  resultItems: [],
  records: loadRecords(),
  time: 0,
  finishAt: -1,
  orbitAngle: 0,
  tvTimer: 0,
  tvCar: 0,
  frame: null,
  lastScrape: 0,
};
const previewTracks = TRACKS.map((def) => buildTrack(def));
const input = createInput(hudCanvas);
const audio = createAudio();

function announce(message) {
  status.textContent = message;
}

function useScene(trackId, weather = 'clear') {
  if (app.scene && app.scene.def.id === trackId && (app.scene.def.weather ?? 'clear') === weather) return app.scene;
  disposeScene(renderer, app.scene);
  app.scene = createScene(renderer, withWeather(trackById(trackId), weather));
  clearEffects(app.fx);
  return app.scene;
}

function banner(textValue, color, seconds = 2, size = 44, sub = null) {
  app.banners.push({ text: textValue, color, until: app.time + seconds, size, sub });
  if (app.banners.length > 3) app.banners.shift();
}

// ---- screens -------------------------------------------------------------------------------

function startAttract() {
  const def = TRACKS[Math.floor(app.time * 7) % TRACKS.length];
  const scene = useScene(def.id, 'clear');
  const race = createRace(scene.track, defaultEntrants('marlin', 2), { laps: 99, seed: 7, attract: true });
  race.clock = -STEP / 2;
  for (let k = 0; k < 120 * 6; k += 1) stepRace(race, STEP, IDLE);
  app.attract = race;
  app.tvTimer = 0;
}

const IDLE = { steer: 0, throttle: 0, brake: 0, handbrake: false };

function goTitle() {
  app.screen = 'title';
  app.menu.focus = 0;
  app.race = null;
  startAttract();
  audio.startMusic();
  announce(`Tidewater Turbo: ${TAGLINE}. Choose Championship, Quick Race or Time Trial with the arrow keys and Enter.`);
}

function goSelect(mode) {
  app.mode = mode;
  app.screen = 'select';
  app.menu.row = 0;
  refreshShowroom();
  announce(`${mode === 'cup' ? 'Championship' : mode === 'trial' ? 'Time Trial' : 'Quick Race'}: choose a car and ${mode === 'cup' ? 'a cup' : 'an island and its direction'}, then press Enter.`);
}

/** The layout the select screen points at: the cup's first round, or the island and direction. */
function selectedTrackId() {
  const m = app.menu;
  if (app.mode === 'cup') return CUPS[m.cupIndex].rounds[0];
  return TRACKS[m.trackIndex].id + (m.reverse ? '-rev' : '');
}

function refreshShowroom() {
  const scene = useScene(selectedTrackId(), app.menu.weather);
  const car = createCar(CAR_CLASSES[app.menu.carIndex], PLAYER_COLOR, PLAYER_TRIM, 'You', true);
  placeCar(car, scene.track, -14, 0);
  app.showroom = car;
  app.attract = null;
}

/** Begin a race on `trackId` with `entrants`, camera sweeping in while the lights come on. */
function startRace(trackId, entrants, laps = 3, weather = app.menu.weather) {
  const scene = useScene(trackId, weather);
  clearEffects(app.fx);
  app.race = createRace(scene.track, entrants, { laps, seed: 1000 + Math.floor(app.time * 1000) % 9000 });
  if (app.race.player) useRacingLine(renderer, scene, app.race.player.cls);
  app.grader = createGrader();
  // Time Trial keeps a ghost per layout, weather and car for the session.
  app.ghost = null;
  if (app.mode === 'trial' && app.race.player) {
    const key = `${trackId}:${weather}:${app.race.player.cls.id}`;
    if (!app.ghosts.has(key)) app.ghosts.set(key, createGhost());
    app.ghost = app.ghosts.get(key);
    app.ghost.lap = [];
  }
  app.screen = 'race';
  app.banners = [];
  app.finishAt = -1;
  app.result = null;
  app.camera.ready = false;
  audio.stopMusic();
  announce(`${scene.def.name}${scene.def.weather === 'rain' ? ', in the rain' : ''}. ${laps} laps. Lights are coming on: hold up as the last light comes on for a perfect start.`);
}

function startSelected() {
  const carId = CAR_CLASSES[app.menu.carIndex].id;
  if (app.mode === 'cup') {
    app.champ = createChampionship(carId, CUPS[app.menu.cupIndex]);
    startCupRound();
  } else if (app.mode === 'trial') {
    startRace(selectedTrackId(), [{ name: 'You', car: carId, color: PLAYER_COLOR, trim: PLAYER_TRIM, player: true }], 3);
  } else {
    startRace(selectedTrackId(), defaultEntrants(carId, 5), 3);
  }
}

function startCupRound() {
  startRace(currentTrackId(app.champ), championshipGrid(app.champ), 3);
}

function restartRace() {
  if (!app.race) return;
  const entrants = app.race.cars
    .slice()
    .sort((a, b) => a.slot - b.slot)
    .map((c) => ({
      name: c.name, car: c.cls.id, color: c.color, trim: c.trim, player: c.isPlayer,
      skill: ROSTER.find((r) => r.name === c.name)?.skill,
    }));
  startRace(app.scene.def.id, entrants, app.race.laps, app.scene.def.weather ?? 'clear');
}

/** The closest finish between the player and the car just ahead or behind, if within 0.3 s. */
function photoFinish(rows) {
  const k = rows.findIndex((r) => r.car.isPlayer);
  let best = null;
  for (const j of [k - 1, k + 1]) {
    const other = rows[j];
    if (!other || !other.finished || !rows[k].finished) continue;
    const gap = Math.abs(other.time - rows[k].time);
    if (gap < 0.3 && (!best || gap < best.gap)) best = { gap, name: other.car.name, ahead: j > k };
  }
  return best;
}

function showResults() {
  const race = app.race;
  const rows = classification(race);
  const player = race.player;
  const broke = submitResult(app.records, app.scene.def.id, player.cls.id, player.bestLap, player.finishTime);
  const trackName = `${app.scene.def.name}${app.scene.def.weather === 'rain' ? ' in the rain' : ''}`;
  app.result = {
    rows, broke, trackName, laps: race.laps, mode: app.mode,
    grades: { ...app.grader.counts },
    sectors: player.timing.best.slice(),
    photo: photoFinish(rows),
  };
  if (app.mode === 'trial') {
    app.result.medals = medalTimes(app.scene.track, player.cls);
    app.result.medal = medalFor(player.bestLap, app.result.medals);
  }
  if (app.mode === 'cup') {
    scoreRound(app.champ, rows);
    if (app.champ.done && rows.length && app.champ.drivers.slice().sort((a, b) => b.points - a.points)[0].player) recordCup(app.records, player.cls.id);
  }
  app.screen = 'results';
  app.menu.focus = 0;
  app.camera.ready = false;
  const place = rows.findIndex((r) => r.car.isPlayer) + 1;
  announce(`Finished ${ordinal(place)}. Best lap ${formatTime(player.bestLap)}.`);
}

// ---- input ---------------------------------------------------------------------------------

function act(action) {
  audio.click();
  if (action === 'cup' || action === 'quick' || action === 'trial') goSelect(action);
  else if (action === 'start') startSelected();
  else if (action === 'back' || action === 'menu' || action === 'quit') goTitle();
  else if (action === 'resume') app.screen = 'race';
  else if (action === 'restart' || action === 'retry') restartRace();
  else if (action === 'continue') app.screen = 'standings';
  else if (action === 'next') startCupRound();
  else if (action.startsWith('car:')) {
    app.menu.carIndex = Number(action.slice(4));
    app.menu.row = 0;
    refreshShowroom();
  } else if (action.startsWith('track:')) {
    app.menu.trackIndex = Number(action.slice(6));
    app.menu.row = 1;
    refreshShowroom();
  } else if (action.startsWith('cup:')) {
    app.menu.cupIndex = Number(action.slice(4));
    app.menu.row = 1;
    refreshShowroom();
  } else if (action.startsWith('dir:')) {
    app.menu.reverse = action === 'dir:1';
    app.menu.row = 2;
    refreshShowroom();
  } else if (action.startsWith('wx:')) {
    app.menu.weather = action.slice(3);
    app.menu.row = app.mode === 'cup' ? 2 : 3;
    refreshShowroom();
  }
}

function handleMenuKeys(presses) {
  const m = app.menu;
  for (const p of presses) {
    if (p === 'mute') audio.toggleMute();
    if (app.screen === 'title') {
      if (p === 'up') m.focus = (m.focus + TITLE_ITEMS.length - 1) % TITLE_ITEMS.length;
      if (p === 'down') m.focus = (m.focus + 1) % TITLE_ITEMS.length;
      if (p === 'confirm') return act(TITLE_ITEMS[m.focus][0]);
    } else if (app.screen === 'select') {
      // Rows: car, then the cup (Championship) or the island and its direction, then the weather.
      const rows = app.mode === 'cup' ? 3 : 4;
      if (p === 'up') m.row = (m.row + rows - 1) % rows;
      if (p === 'down') m.row = (m.row + 1) % rows;
      if (p === 'left' || p === 'right') {
        const d = p === 'left' ? -1 : 1;
        if (m.row === 0) m.carIndex = (m.carIndex + d + CAR_CLASSES.length) % CAR_CLASSES.length;
        else if (m.row === rows - 1) m.weather = WEATHERS[(WEATHERS.findIndex((w) => w.id === m.weather) + d + WEATHERS.length) % WEATHERS.length].id;
        else if (app.mode === 'cup') m.cupIndex = (m.cupIndex + d + CUPS.length) % CUPS.length;
        else if (m.row === 1) m.trackIndex = (m.trackIndex + d + TRACKS.length) % TRACKS.length;
        else m.reverse = !m.reverse;
        audio.click();
        refreshShowroom();
      }
      if (p === 'confirm') return act('start');
      if (p === 'back') return act('back');
    } else if (app.screen === 'pause') {
      if (p === 'up') m.focus = (m.focus + PAUSE_ITEMS.length - 1) % PAUSE_ITEMS.length;
      if (p === 'down') m.focus = (m.focus + 1) % PAUSE_ITEMS.length;
      if (p === 'confirm') return act(PAUSE_ITEMS[m.focus][0]);
      if (p === 'pause' || p === 'back') return act('resume');
    } else if (app.screen === 'results') {
      const n = app.resultItems.length || 1;
      if (p === 'left' || p === 'up') m.focus = (m.focus + n - 1) % n;
      if (p === 'right' || p === 'down') m.focus = (m.focus + 1) % n;
      if (p === 'confirm' && app.resultItems[m.focus]) return act(app.resultItems[m.focus][0]);
    } else if (app.screen === 'standings') {
      if (p === 'confirm') return act(app.champ.done ? 'menu' : 'next');
    }
  }
  return undefined;
}

function handleRaceKeys(presses) {
  for (const p of presses) {
    if (p === 'pause') {
      app.screen = 'pause';
      app.menu.focus = 0;
      announce('Paused.');
    } else if (p === 'camera') {
      app.cameraMode = (app.cameraMode + 1) % CAMERA_MODES.length;
      app.camera.ready = false;
    } else if (p === 'line') {
      app.showLine = !app.showLine;
      announce(app.showLine ? 'Braking line on.' : 'Braking line off.');
    } else if (p === 'mute') {
      audio.toggleMute();
    } else if (p === 'reset' && app.race.started && app.race.player && !app.race.player.finished) {
      resetPlayer();
    }
  }
}

function resetPlayer() {
  const car = app.race.player;
  const track = app.race.track;
  const s = car.loc.s;
  placeCar(car, track, s, 0);
  car.prevS = car.loc.s;
  car.stuck = 0;
  car.wrongWay = 0;
  app.camera.ready = false;
}

function handlePointer() {
  const frame = app.frame;
  if (!frame) return;
  const p = input.pointer;
  if (p.moved) {
    p.moved = false;
    const hit = hitButton(frame, p.x, p.y);
    if (hit) {
      const lists = { title: TITLE_ITEMS, pause: PAUSE_ITEMS, results: app.resultItems };
      const list = lists[app.screen];
      if (list) {
        const k = list.findIndex((item) => item[0] === hit.action);
        if (k >= 0) app.menu.focus = k;
      }
    }
    hudCanvas.style.cursor = hit ? 'pointer' : 'default';
  }
  if (input.takeClick()) {
    audio.unlock();
    const hit = hitButton(frame, p.x, p.y);
    if (hit) act(hit.action);
  }
}

// ---- simulation ----------------------------------------------------------------------------

function handleRaceEvents(race) {
  for (const e of race.events) {
    switch (e.type) {
      case 'light': audio.light(); break;
      case 'go': audio.go(); announce('Go!'); break;
      case 'perfectStart': banner('PERFECT START!', UI.gold, 1.8); audio.boost(); break;
      case 'wheelspin': banner('WHEELSPIN!', UI.red, 1.6, 40, 'Too early on the throttle'); break;
      case 'lap': {
        const best = e.time <= e.car.bestLap + 1e-6;
        const ghostKept = app.ghost !== null && finishGhostLap(app.ghost, e.time);
        banner(`LAP ${formatTime(e.time)}`, best ? UI.green : UI.text, 2.2, 38, ghostKept ? 'BEST LAP · GHOST SAVED' : best ? 'BEST LAP' : null);
        audio.lap();
        announce(`Lap ${formatTime(e.time)}.${ghostKept ? ' Your ghost will drive this lap beside you.' : ''}`);
        break;
      }
      case 'finalLap': banner('FINAL LAP', UI.gold, 2.4, 52); audio.finalLap(); announce('Final lap.'); break;
      case 'finish':
        if (e.car.isPlayer) {
          banner(e.place === 1 && race.cars.length > 1 ? 'YOU WIN!' : race.cars.length > 1 ? `${ordinal(e.place)} PLACE` : 'FINISH!', e.place === 1 ? UI.gold : UI.text, 3.4, 72);
          audio.finish(e.place);
          burstConfetti(app.fx, race.track.xs[0], race.track.zs[0], race.track.heading[0]);
          app.finishAt = app.time;
        }
        callPhotoFinish(race, e.car);
        break;
      case 'gain': if (race.started) banner(`${ordinal(e.place)}`, UI.green, 1.2, 40, 'POSITION GAINED'); break;
      case 'bump': if (e.a.isPlayer || e.b.isPlayer) audio.bump(e.power); break;
      default: break;
    }
  }
}

/** When the player and the car next to them in the finish order cross within 0.3 s, say so. */
function callPhotoFinish(race, car) {
  const order = race.finishOrder;
  const ahead = order[order.indexOf(car) - 1];
  if (!ahead || (!car.isPlayer && !ahead.isPlayer)) return;
  const gap = car.finishTime - ahead.finishTime;
  if (gap >= 0.3) return;
  const rival = car.isPlayer ? ahead : car;
  banner('PHOTO FINISH', UI.gold, 3, 46, `${gap.toFixed(3)} s ${car.isPlayer ? 'behind' : 'ahead of'} ${rival.name}`);
  announce(`Photo finish with ${rival.name}: ${gap.toFixed(3)} seconds.`);
}

function stepWorld(race, dt, steps, playerControls) {
  for (let k = 0; k < steps; k += 1) {
    const controls = playerControls ? playerControls(STEP) : IDLE;
    stepRace(race, STEP, controls);
    if (race === app.race) handleRaceEvents(race);
    const player = race === app.race && race.started && race.player && !race.player.finished ? race.player : null;
    if (player) {
      updateGrader(app.grader, race.track, app.scene.corners, app.scene.speeds, player, STEP, raceTime(race));
      if (app.ghost) recordGhost(app.ghost, player, raceTime(race) - player.lapStart);
    }
    for (const car of race.cars) emitCarEffects(app.fx, car, race.track, STEP);
    updateEffects(app.fx, STEP);
  }
}

let accumulator = 0;

function update(dt) {
  app.time += dt;
  const presses = input.takePresses();
  if (presses.length) audio.unlock();
  if (app.screen === 'race') handleRaceKeys(presses);
  else handleMenuKeys(presses);
  handlePointer();

  accumulator = Math.min(accumulator + dt, 0.25);
  const steps = Math.floor(accumulator / STEP);
  accumulator -= steps * STEP;

  const cam = app.camera;
  if (app.screen === 'title' && app.attract) {
    stepWorld(app.attract, dt, steps, null);
    app.tvTimer -= dt;
    if (app.tvTimer <= 0) {
      app.tvTimer = 6;
      app.tvCar = (app.tvCar + 1) % app.attract.cars.length;
      cam.ready = false;
    }
    followCar(cam, app.attract.cars[app.tvCar], dt, 'far');
  } else if (app.screen === 'select' && app.showroom) {
    app.orbitAngle += dt * 0.35;
    const car = app.showroom;
    orbit(cam, car.x, 0.9, car.z, 8.5, 2.2, app.orbitAngle, 46);
  } else if (app.race && (app.screen === 'race' || app.screen === 'results' || app.screen === 'standings')) {
    const race = app.race;
    stepWorld(race, dt, steps, app.screen === 'race' ? (s) => input.driving(s) : null);
    const player = race.player;
    if (player && player.scrape > 0.4 && app.time - app.lastScrape > 0.25) {
      app.lastScrape = app.time;
      audio.scrape();
    }
    if (race.track.def.biome === 'snow') emitSnowfall(app.fx, cam.eye[0], cam.eye[2], dt);
    if (race.clock < 0 && player) {
      sweepToCar(cam, race.track, player, Math.min(1, (race.clock + COUNTDOWN) / (COUNTDOWN - 0.7)));
    } else if (player && app.screen === 'results') {
      podiumShot(cam, player, app.time, dt);
    } else if (player && app.screen !== 'race') {
      followCar(cam, player, dt, 'far');
    } else if (player) {
      followCar(cam, player, dt, CAMERA_MODES[app.cameraMode]);
    }
    if (app.screen === 'race' && app.finishAt >= 0 && app.time - app.finishAt > RESULTS_DELAY) showResults();
    audio.updateCar(player, app.screen === 'race');
  } else {
    audio.updateCar(null, false);
  }
}

// ---- drawing -------------------------------------------------------------------------------

/** How hard the speed pass smears the frame for the player's car: from 100 km/h up, more in a tow. */
function speedBlur(car) {
  if (!car) return 0;
  const speed = Math.hypot(car.vx, car.vz);
  return Math.min(1, Math.max(0, (speed - 28) / 34) + car.draft * 0.2 + car.launchBoost * 0.4);
}

/** The Time Trial ghost as a car to draw (from the second lap on), or null. */
function ghostCar() {
  const player = app.race.player;
  if (!app.ghost || !player || player.finished || player.lapTimes.length === 0) return null;
  const pose = ghostPose(app.ghost, raceTime(app.race) - player.lapStart);
  return pose ? { ...pose, cls: player.cls, color: '#9fe8ff', trim: '#ffffff' } : null;
}

function render() {
  const size = renderer.resize();
  const cam = app.camera;
  updateMatrices(cam, size.width / size.height);
  const scene = app.scene;
  if (scene) {
    let cars = [];
    let race = null;
    if (app.screen === 'title' && app.attract) { cars = app.attract.cars; race = app.attract; }
    else if (app.screen === 'select' && app.showroom) cars = [app.showroom];
    else if (app.race) { cars = app.race.cars; race = app.race; }
    const lead = app.race?.player ?? cars[0] ?? null;
    const racing = app.race !== null && (app.screen === 'race' || app.screen === 'pause');
    renderer.setSpeedBlur(racing ? speedBlur(app.race.player) : 0);
    renderScene(renderer, scene, cam, cars, race, app.fx, app.time, lead, app.showLine && racing, racing ? ghostCar() : null);
  }
  const frame = beginOverlay(hudCanvas, hud);
  app.frame = frame;
  drawOverlay(frame);
}

function drawOverlay(frame) {
  switch (app.screen) {
    case 'title': drawTitle(hud, frame, app.menu, app.time); break;
    case 'select': drawSelect(hud, frame, { ...app.menu, mode: app.mode }, previewTracks, app.records); break;
    case 'race':
      if (app.race.player) drawRaceHud(hud, frame, app.scene, app.race, app.race.player, app.banners, app.time, app.grader);
      break;
    case 'pause':
      drawRaceHud(hud, frame, app.scene, app.race, app.race.player, [], app.time, app.grader);
      drawPause(hud, frame, app.menu);
      break;
    case 'results': app.resultItems = drawResults(hud, frame, app.menu, app.result); break;
    case 'standings': drawStandings(hud, frame, app.menu, app.champ); break;
    default: break;
  }
}

// ---- boot ----------------------------------------------------------------------------------

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  render();
}

/** What the screenshot staging needs from the game. */
const shotApi = {
  app, renderer, useScene, startRace, goTitle, goSelect, refreshShowroom, showResults, stepWorld, render, banner,
  STEP, previewTracks,
};

if (!renderer) {
  document.getElementById('nogl').style.display = 'flex';
} else {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app.screen === 'race') app.screen = 'pause';
  });
  if (shot) {
    stageShot(shot, shotApi, params);
  } else {
    goTitle();
    requestAnimationFrame(loop);
  }
}
window.__tidewater = app;
