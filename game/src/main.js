// Boot and the one loop. The game moves between screens (title, select, race, pause, results, cup
// standings); a race advances in fixed 1/120 s steps, the camera and effects follow, the 3D scene
// is drawn, then the HUD or menu on the overlay canvas. ?shot=NAME stages a screenshot scene.
// The racing itself: tracks, cars, the race and its rules, the cup and the records.
import { buildTrack } from './track.js';
import { TRACKS, trackById } from './trackLibrary.js';
import { CAR_CLASSES } from './carModels.js';
import { createCar, placeCar } from './carPhysics.js';
import { COUNTDOWN, PLAYER_COLOR, PLAYER_TRIM, ROSTER, classification, createRace, defaultEntrants, stepRace } from './race.js';
import { championshipGrid, createChampionship, currentTrackId, scoreRound } from './championship.js';
import { loadRecords, recordCup, submitResult, formatTime } from './save.js';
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
import { createScene, disposeScene, renderScene } from './scene.js';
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
  menu: { focus: 0, row: 0, carIndex: 0, trackIndex: 0 },
  scene: null,
  race: null,
  attract: null,
  showroom: null,
  fx: createEffects(),
  camera: createCamera(),
  cameraMode: 0,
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

function useScene(trackId) {
  if (app.scene && app.scene.def.id === trackId) return app.scene;
  disposeScene(renderer, app.scene);
  app.scene = createScene(renderer, trackById(trackId));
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
  const scene = useScene(def.id);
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
  announce('Tidewater Turbo. Choose Tidewater Cup, Quick Race or Time Trial with the arrow keys and Enter.');
}

function goSelect(mode) {
  app.mode = mode;
  app.screen = 'select';
  app.menu.row = 0;
  refreshShowroom();
  announce(`${mode === 'cup' ? 'Tidewater Cup' : mode === 'trial' ? 'Time Trial' : 'Quick Race'}: choose a car${mode === 'cup' ? '' : ' and an island'}, then press Enter.`);
}

function refreshShowroom() {
  const def = app.mode === 'cup' ? TRACKS[0] : TRACKS[app.menu.trackIndex];
  const scene = useScene(def.id);
  const car = createCar(CAR_CLASSES[app.menu.carIndex], PLAYER_COLOR, PLAYER_TRIM, 'You', true);
  placeCar(car, scene.track, -14, 0);
  app.showroom = car;
  app.attract = null;
}

/** Begin a race on `trackId` with `entrants`, camera sweeping in while the lights come on. */
function startRace(trackId, entrants, laps = 3) {
  const scene = useScene(trackId);
  clearEffects(app.fx);
  app.race = createRace(scene.track, entrants, { laps, seed: 1000 + Math.floor(app.time * 1000) % 9000 });
  app.screen = 'race';
  app.banners = [];
  app.finishAt = -1;
  app.result = null;
  app.camera.ready = false;
  audio.stopMusic();
  announce(`${scene.def.name}. ${laps} laps. Lights are coming on: hold up as the last light comes on for a perfect start.`);
}

function startSelected() {
  const carId = CAR_CLASSES[app.menu.carIndex].id;
  if (app.mode === 'cup') {
    app.champ = createChampionship(carId);
    startCupRound();
  } else if (app.mode === 'trial') {
    startRace(TRACKS[app.menu.trackIndex].id, [{ name: 'You', car: carId, color: PLAYER_COLOR, trim: PLAYER_TRIM, player: true }], 3);
  } else {
    startRace(TRACKS[app.menu.trackIndex].id, defaultEntrants(carId, 4), 3);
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
  startRace(app.scene.def.id, entrants, app.race.laps);
}

function showResults() {
  const race = app.race;
  const rows = classification(race);
  const player = race.player;
  const broke = submitResult(app.records, app.scene.def.id, player.cls.id, player.bestLap, player.finishTime);
  app.result = { rows, broke, trackName: app.scene.def.name, laps: race.laps, mode: app.mode };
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
      const rows = app.mode === 'cup' ? 1 : 2;
      if (p === 'up') m.row = (m.row + rows - 1) % rows;
      if (p === 'down') m.row = (m.row + 1) % rows;
      if (p === 'left' || p === 'right') {
        const d = p === 'left' ? -1 : 1;
        if (m.row === 0) m.carIndex = (m.carIndex + d + CAR_CLASSES.length) % CAR_CLASSES.length;
        else m.trackIndex = (m.trackIndex + d + TRACKS.length) % TRACKS.length;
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
        banner(`LAP ${formatTime(e.time)}`, best ? UI.green : UI.text, 2.2, 38, best ? 'BEST LAP' : null);
        audio.lap();
        announce(`Lap ${formatTime(e.time)}.`);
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
        break;
      case 'gain': if (race.started) banner(`${ordinal(e.place)}`, UI.green, 1.2, 40, 'POSITION GAINED'); break;
      case 'bump': if (e.a.isPlayer || e.b.isPlayer) audio.bump(e.power); break;
      default: break;
    }
  }
}

function stepWorld(race, dt, steps, playerControls) {
  for (let k = 0; k < steps; k += 1) {
    const controls = playerControls ? playerControls(STEP) : IDLE;
    stepRace(race, STEP, controls);
    if (race === app.race) handleRaceEvents(race);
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
    renderScene(renderer, scene, cam, cars, race, app.fx, app.time, lead);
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
      if (app.race.player) drawRaceHud(hud, frame, app.scene, app.race, app.race.player, app.banners, app.time);
      break;
    case 'pause':
      drawRaceHud(hud, frame, app.scene, app.race, app.race.player, [], app.time);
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
  app, renderer, useScene, startRace, goSelect, refreshShowroom, showResults, stepWorld, render, banner,
  STEP, previewTracks,
};

if (!renderer) {
  document.getElementById('nogl').style.display = 'flex';
} else {
  const shot = new URLSearchParams(window.location.search).get('shot');
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app.screen === 'race') app.screen = 'pause';
  });
  if (shot) {
    stageShot(shot, shotApi);
  } else {
    goTitle();
    requestAnimationFrame(loop);
  }
}
window.__tidewater = app;
