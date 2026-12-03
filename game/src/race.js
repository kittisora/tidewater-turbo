// One race: the grid behind the line, five red lights then lights out, a launch that rewards
// timing, laps counted from distance driven (so reversing never pays), sector splits (timing.js),
// live positions, slipstream behind a rival, a rubber band that keeps the field close, and a
// finish order with lap times and the margin at the line.
import { collideCars, createCar, placeCar, stepCar } from './carPhysics.js';
import { createDriver, driveAI } from './aiDriver.js';
import { carClassById } from './carModels.js';
import { createRandom } from './random.js';
import { clamp } from './math3d.js';
import { initTiming, updateTiming } from './timing.js';

/** Seconds from the first light to lights out. */
export const COUNTDOWN = 4.6;
const LIGHT_TIMES = [-4.0, -3.2, -2.4, -1.6, -0.8];
const GRID_FIRST = 9;
const GRID_ROW = 8;
const GRID_SIDE = 3.4;

/**
 * The rival drivers. `skill` scales how hard each one takes corners, so the quickest cars do not
 * simply win: Tavi wrings the slow pickup, Ines throws the fragile prototype at the walls.
 */
export const ROSTER = [
  { name: 'Juno Vale', color: '#e8403a', trim: '#ffffff', car: 'marlin', skill: 0.945 },
  { name: 'Rook Okafor', color: '#3b7bff', trim: '#ffe14d', car: 'wasp', skill: 0.93 },
  { name: 'Mira Sato', color: '#a35cff', trim: '#ffffff', car: 'puffin', skill: 0.955 },
  { name: 'Tavi Brandt', color: '#2fbf71', trim: '#10301f', car: 'ox', skill: 0.975 },
  { name: 'Ines Coral', color: '#ff7ab8', trim: '#ffffff', car: 'heron', skill: 0.92 },
  { name: 'Sol Varga', color: '#ff8a1f', trim: '#141414', car: 'bison', skill: 0.95 },
  { name: 'Pip Okoro', color: '#20c4e8', trim: '#ffffff', car: 'gecko', skill: 0.94 },
];
export const PLAYER_COLOR = '#ffc21a';
export const PLAYER_TRIM = '#141414';

/**
 * Build a race. `entrants` lists {name, car, color, trim, player} in grid order (pole first).
 * Options: laps, seed, attract (every car driven by the AI).
 */
export function createRace(track, entrants, { laps = 3, seed = 1, attract = false } = {}) {
  const random = createRandom(seed);
  const cars = [];
  const drivers = [];
  entrants.forEach((e, slot) => {
    const car = createCar(carClassById(e.car), e.color, e.trim, e.name, !!e.player && !attract);
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -GRID_SIDE : GRID_SIDE;
    placeCar(car, track, -(GRID_FIRST + row * GRID_ROW + (slot % 2) * 3), side);
    car.distance = car.loc.s - track.length;
    car.prevS = car.loc.s;
    car.slot = slot;
    car.place = slot + 1;
    car.lap = 1;
    cars.push(car);
    const jitter = (random() - 0.5) * 0.02;
    const skill = e.player ? 0.97 : (e.skill ?? 0.93) + jitter;
    drivers.push(createDriver(car, track, skill, random));
  });
  const race = {
    track,
    laps,
    attract,
    random,
    cars,
    drivers,
    player: cars.find((c) => c.isPlayer) ?? null,
    clock: -COUNTDOWN,
    lights: 0,
    started: false,
    finishOrder: [],
    order: cars.slice(),
    events: [],
    playerDoneAt: -1,
    playerLaunch: 'none',
    throttleSince: null,
  };
  initTiming(race);
  return race;
}

/** The race clock in seconds since lights out (negative during the countdown). */
export function raceTime(race) {
  return Math.max(0, race.clock);
}

const heldInput = { steer: 0, throttle: 0, brake: 1, handbrake: false };

/** Advance the race by dt with the player's controls; returns this step's events. */
export function stepRace(race, dt, playerInput) {
  const { track, cars } = race;
  const events = race.events;
  events.length = 0;
  const wasCounting = race.clock < 0;
  race.clock += dt;

  if (wasCounting) {
    const lit = LIGHT_TIMES.filter((t) => race.clock >= t).length;
    if (lit > race.lights) events.push({ type: 'light', count: lit });
    race.lights = lit;
    if (race.player) {
      const pressed = playerInput.throttle > 0.5;
      if (pressed && race.throttleSince === null) race.throttleSince = race.clock;
      if (!pressed) race.throttleSince = null;
      race.player.rpm += ((pressed ? 0.9 : 0.22) - race.player.rpm) * Math.min(1, dt * 8);
    }
    if (race.clock >= 0) {
      race.lights = 0;
      race.started = true;
      events.push({ type: 'go' });
      launchCars(race, events);
    } else {
      for (const car of cars) {
        // Held on the brakes: brake lights on, engine revving, but the car stays on its grid box
        // (the brake pedal alone would otherwise back it away, as it reverses at a standstill).
        const { x, z, heading } = car;
        stepCar(car, heldInput, track, dt);
        car.x = x;
        car.z = z;
        car.heading = heading;
        car.vx = car.vz = car.forward = car.lateral = car.yawRate = 0;
        if (car.isPlayer) car.rpm = Math.max(car.rpm, playerInput.throttle > 0.5 ? 0.85 : 0.22);
      }
      return events;
    }
  }

  const leaderDistance = race.order[0] ? race.order[0].distance : 0;
  const reference = race.player && !race.player.finished ? race.player.distance : leaderDistance;
  for (let k = 0; k < cars.length; k += 1) {
    const car = cars[k];
    const driver = race.drivers[k];
    let input;
    if (car.isPlayer && !car.finished) {
      input = playerInput;
    } else {
      // Rubber band: rivals far ahead of the player ease off a touch, those far behind push.
      const gap = car.distance - reference;
      const pace = car.finished ? 0.8 : race.attract ? 1 : clamp(1 - gap * 0.0007, 0.94, 1.05);
      car.powerMul = car.finished || race.attract ? 1 : clamp(1 - gap * 0.0004, 0.97, 1.04);
      input = driveAI(driver, track, cars, pace, dt);
    }
    stepCar(car, input, track, dt);
  }
  collideCars(cars, events);
  updateSlipstream(cars, dt);
  updateProgress(race, events, dt);
  updateTiming(race, raceTime(race), events);
  return events;
}

function launchCars(race, events) {
  for (const car of race.cars) {
    if (car.isPlayer) {
      const since = race.throttleSince;
      if (since === null) race.playerLaunch = 'normal';
      else if (since >= -0.75) {
        race.playerLaunch = 'perfect';
        car.launchBoost = 1;
        events.push({ type: 'perfectStart' });
      } else {
        race.playerLaunch = 'spin';
        car.wheelspin = 0.9;
        events.push({ type: 'wheelspin' });
      }
    } else {
      const roll = race.random();
      if (roll < 0.3) car.launchBoost = 0.8;
      else if (roll > 0.85) car.wheelspin = 0.5;
    }
  }
}

/** A car tucked in behind another at speed gets a tow. */
function updateSlipstream(cars, dt) {
  for (const a of cars) {
    let tow = 0;
    const speed = a.forward;
    if (speed > 22) {
      const fx = Math.cos(a.heading), fz = Math.sin(a.heading);
      for (const b of cars) {
        if (b === a) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const along = dx * fx + dz * fz;
        if (along < 4 || along > 30) continue;
        const side = Math.abs(dx * -fz + dz * fx);
        if (side > 2.6) continue;
        tow = Math.max(tow, 1 - (along - 4) / 26);
      }
    }
    a.draft += (tow - a.draft) * Math.min(1, dt * (tow > a.draft ? 2.5 : 4));
  }
}

function updateProgress(race, events, dt) {
  const { track, cars, laps } = race;
  const L = track.length;
  const now = raceTime(race);
  for (const car of cars) {
    let ds = car.loc.s - car.prevS;
    if (ds > L / 2) ds -= L;
    if (ds < -L / 2) ds += L;
    car.prevS = car.loc.s;
    car.distance += ds;

    // Facing against the lap at speed for a while is "wrong way".
    const i = car.loc.index;
    const dot = Math.cos(car.heading) * track.tx[i] + Math.sin(car.heading) * track.tz[i];
    car.wrongWay = dot < -0.4 && Math.abs(car.forward) > 3 ? car.wrongWay + dt : Math.max(0, car.wrongWay - dt * 2);
    car.stuck = Math.hypot(car.vx, car.vz) < 1.5 && race.started ? car.stuck + dt : 0;

    if (car.finished) continue;
    const lap = Math.floor(car.distance / L) + 1;
    if (lap > car.maxLap) {
      if (car.maxLap >= 1) {
        const time = now - car.lapStart;
        car.lapTimes.push(time);
        car.lastLap = time;
        car.lapStart = now;
        if (time < car.bestLap) car.bestLap = time;
        if (car.isPlayer) events.push({ type: 'lap', car, time, lap });
      }
      car.maxLap = lap;
      if (lap > laps) {
        car.finished = true;
        // The moment the nose crossed the line, not the end of the step: photo finishes are exact.
        const over = car.distance - laps * L;
        car.finishTime = now - Math.min(dt, over / Math.max(1, Math.hypot(car.vx, car.vz)));
        race.finishOrder.push(car);
        events.push({ type: 'finish', car, place: race.finishOrder.length });
        if (car.isPlayer) race.playerDoneAt = race.clock;
      } else if (lap === laps && car.isPlayer && laps > 1) {
        events.push({ type: 'finalLap', car });
      }
    }
    car.lap = Math.min(Math.max(lap, 1), laps);
  }

  race.order.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  race.order.forEach((car, k) => {
    if (car.isPlayer && car.place && car.place !== k + 1 && race.started && !car.finished) {
      events.push({ type: k + 1 < car.place ? 'gain' : 'lose', place: k + 1 });
    }
    car.place = k + 1;
  });
}

/** Seconds behind the car ahead in the order, estimated from the distance gap. */
export function gapAhead(race, car) {
  const k = race.order.indexOf(car);
  if (k <= 0) return 0;
  const ahead = race.order[k - 1];
  if (car.finished && ahead.finished) return car.finishTime - ahead.finishTime;
  const pace = Math.max(18, Math.hypot(car.vx, car.vz));
  return Math.max(0, (ahead.distance - car.distance) / pace);
}

/**
 * The classification: finished cars by time, then the rest projected to the line at their
 * average pace so far.
 */
export function classification(race) {
  const L = race.track.length;
  const now = raceTime(race);
  return race.order.map((car) => {
    let time = car.finishTime;
    if (!car.finished) {
      const pace = Math.max(10, (car.distance + L * 0.02) / Math.max(1, now));
      time = now + Math.max(0, race.laps * L - car.distance) / pace;
    }
    return { car, time, bestLap: car.bestLap, finished: car.finished };
  }).sort((a, b) => a.time - b.time);
}

/** Make the default grid: five rivals and the player starting from `playerSlot`. */
export function defaultEntrants(playerCar, playerSlot) {
  const list = ROSTER.map((r) => ({ ...r }));
  list.splice(clamp(playerSlot, 0, list.length), 0, { name: 'You', car: playerCar, color: PLAYER_COLOR, trim: PLAYER_TRIM, player: true });
  return list;
}
