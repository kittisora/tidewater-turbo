// Sector timing, like a pit-wall timing screen: every lap is cut into three sectors at a third and
// two thirds of its distance, every car's splits are kept, and each of the player's splits is
// coloured against them: purple for the fastest anyone has gone through that sector, green for a
// personal best, yellow for slower.

export const SECTORS = 3;
export const SPLIT_COLORS = { overall: '#c46cff', personal: '#2fe36d', slower: '#ffc21a' };

/** Give every car of a fresh race its timing state. */
export function initTiming(race) {
  race.bestSectors = new Array(SECTORS).fill(Infinity);
  for (const car of race.cars) {
    car.timing = {
      index: -1, // sectors completed since the start line, counting the one in progress
      mark: 0, // race time the current sector began (lap 1's first sector includes the grid)
      splits: new Array(SECTORS).fill(null),
      last: new Array(SECTORS).fill(null),
      colors: new Array(SECTORS).fill(null),
      best: new Array(SECTORS).fill(Infinity),
      latest: -1, // the sector last finished, and its time against the old personal best
      delta: null,
    };
  }
}

/** The sector a car is driving through now (0 to 2), or SECTORS once it has taken the flag. */
export function currentSector(car) {
  if (car.finished) return SECTORS;
  return Math.max(0, car.timing.index) % SECTORS;
}

/**
 * Close any sector a car has just finished at race time `now`; push a 'sector' event for the
 * player's: {sector, time, rating ('overall' | 'personal' | 'slower'), delta to the old best}.
 */
export function updateTiming(race, now, events) {
  const third = race.track.length / SECTORS;
  const last = race.laps * SECTORS;
  for (const car of race.cars) {
    const t = car.timing;
    const index = Math.min(last, Math.floor(car.distance / third));
    if (index <= t.index) continue;
    if (t.index < 0) {
      // Crossing the start line from the grid: lap 1's first sector is under way.
      t.index = index;
      continue;
    }
    t.index = index;
    const sector = (index - 1) % SECTORS;
    // The final sector ends at the exact moment the car crossed the line.
    const end = index === last && car.finished ? car.finishTime : now;
    const time = end - t.mark;
    t.mark = end;
    const previous = t.best[sector];
    let rating = 'slower';
    if (time < race.bestSectors[sector]) {
      race.bestSectors[sector] = time;
      rating = 'overall';
    } else if (time < previous) {
      rating = 'personal';
    }
    t.best[sector] = Math.min(previous, time);
    if (sector === 0) t.splits.fill(null);
    t.splits[sector] = time;
    t.colors[sector] = rating;
    if (sector === SECTORS - 1) t.last = t.splits.slice();
    t.latest = sector;
    t.delta = Number.isFinite(previous) ? time - previous : null;
    if (car.isPlayer) events.push({ type: 'sector', car, sector, time, rating, delta: t.delta });
  }
}
