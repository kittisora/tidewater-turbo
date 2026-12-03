// The Tidewater Cup: all four islands in a row with one car. Points per finish, standings after each
// round, and the grid for the next race set in reverse order of the table so the leader starts last.
import { PLAYER_COLOR, PLAYER_TRIM, ROSTER } from './race.js';
import { CUPS } from './trackLibrary.js';

export const POINTS = [12, 9, 7, 5, 4, 3, 2, 1];

export function createChampionship(playerCar, cup = CUPS[0]) {
  const drivers = [{ name: 'You', car: playerCar, color: PLAYER_COLOR, trim: PLAYER_TRIM, player: true, points: 0, results: [] }];
  for (const r of ROSTER) drivers.push({ ...r, player: false, points: 0, results: [] });
  return { cup, round: 0, rounds: cup.rounds.slice(), drivers, done: false };
}

export function currentTrackId(champ) {
  return champ.rounds[champ.round];
}

/** Grid for the coming round: lowest points on pole, the leader at the back (ties keep roster order). */
export function championshipGrid(champ) {
  if (champ.round === 0) {
    const list = champ.drivers.slice(1);
    list.splice(3, 0, champ.drivers[0]);
    return list;
  }
  return champ.drivers.slice().sort((a, b) => a.points - b.points);
}

/** Score a finished round from its classification (list of {car}); car.name matches driver.name. */
export function scoreRound(champ, classification) {
  classification.forEach((row, k) => {
    const driver = champ.drivers.find((d) => d.name === row.car.name);
    if (!driver) return;
    driver.points += POINTS[k] ?? 0;
    driver.results.push(k + 1);
  });
  champ.round += 1;
  champ.done = champ.round >= champ.rounds.length;
}

export function standings(champ) {
  return champ.drivers.slice().sort((a, b) => b.points - a.points || a.results.reduce((s, r) => s + r, 0) - b.results.reduce((s, r) => s + r, 0));
}
