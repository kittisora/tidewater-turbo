// Records kept in this browser: best lap and best race time per circuit (with the car that set
// them) and the cars that have won the Tidewater Cup.

const KEY = 'tidewater-turbo.records.v1';

function blank() {
  return { laps: {}, races: {}, cups: {} };
}

export function loadRecords() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return blank();
    const data = JSON.parse(raw);
    return { ...blank(), ...data };
  } catch {
    return blank();
  }
}

function store(records) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    // Storage may be off (private window): records then last for this visit.
  }
}

/** Offer a lap and a race time; returns which records were broken. */
export function submitResult(records, trackId, carId, bestLap, raceTime) {
  const broke = { lap: false, race: false };
  const lap = records.laps[trackId];
  if (Number.isFinite(bestLap) && (!lap || bestLap < lap.time)) {
    records.laps[trackId] = { time: bestLap, car: carId };
    broke.lap = true;
  }
  const race = records.races[trackId];
  if (Number.isFinite(raceTime) && raceTime > 0 && (!race || raceTime < race.time)) {
    records.races[trackId] = { time: raceTime, car: carId };
    broke.race = true;
  }
  if (broke.lap || broke.race) store(records);
  return broke;
}

export function recordCup(records, carId) {
  records.cups[carId] = (records.cups[carId] ?? 0) + 1;
  store(records);
}

/** m:ss.cc */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}
