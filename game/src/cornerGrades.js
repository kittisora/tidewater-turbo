// Corner grades: every corner the player takes is marked A to D from how much speed they carried
// through its apex against what their car can carry there (the braking line's corner speed), and
// what it cost or gained against that line in time. Brake too late and you hit the wall or run
// across the grass: D. Brake too early and crawl round: C. Brake on the red chevrons and turn in
// on the amber ones: A. The HUD flashes each grade and keeps a report card of the lap's corners;
// the result sheet counts them.
import { SPACING } from './track.js';

export const GRADE_COLORS = { A: '#2fe36d', B: '#19c3b1', C: '#ffc21a', D: '#ff4a3a' };
const BEFORE = 10; // samples before the apex where a corner's window opens (30 m)
const AFTER = 8; // and after it, where the grade is given (24 m)

export function createGrader() {
  return {
    corner: null, // the corner being driven through, while its window is open
    minSpeed: 0,
    spent: 0,
    ideal: 0,
    hit: false,
    offroad: false,
    last: null, // the latest grade given
    marks: [], // per corner (by number - 1): {grade, lap} of the latest time through it
    counts: { A: 0, B: 0, C: 0, D: 0 },
  };
}

function gradeOf(ratio, hit, offroad) {
  if (hit) return ['D', 'WALL'];
  if (offroad) return ['D', 'OFF TRACK'];
  if (ratio >= 0.95) return ['A', 'PERFECT'];
  if (ratio >= 0.86) return ['B', 'GOOD'];
  if (ratio >= 0.74) return ['C', 'BRAKED EARLY'];
  return ['D', 'TOO SLOW'];
}

/**
 * Follow the player's car through the corners (`corners` and `speeds` from racingLine.js for its
 * class) one step of `dt` at race time `now`. Returns the grade just given, or null.
 */
export function updateGrader(g, track, corners, speeds, car, dt, now) {
  const n = track.n;
  const i = car.loc.index;
  if (i < 0 || !corners.length) return null;
  if (!g.corner) {
    for (const c of corners) {
      const ahead = (c.apex - i + n) % n;
      if (ahead > 0 && ahead <= BEFORE) {
        g.corner = c;
        g.minSpeed = Infinity;
        g.spent = 0;
        g.hit = false;
        g.offroad = false;
        g.ideal = 0;
        for (let k = -ahead; k < AFTER; k += 1) g.ideal += SPACING / Math.max(4, speeds[(c.apex + k + n) % n]);
        break;
      }
    }
    if (!g.corner) return null;
  }
  const c = g.corner;
  g.spent += dt;
  g.minSpeed = Math.min(g.minSpeed, Math.max(0, car.forward));
  if (car.scrape > 0.4) g.hit = true; // along the barrier at speed (a knock from a rival does not count)
  if (car.offroad) g.offroad = true;
  const past = (i - c.apex + n) % n;
  if (past < AFTER || past > n / 2) {
    if (g.spent > 12) g.corner = null; // spun or stopped: forget it
    return null;
  }
  const ratio = g.minSpeed / c.speed;
  const [grade, label] = gradeOf(ratio, g.hit, g.offroad);
  const result = { corner: c, grade, label, ratio, delta: g.spent - g.ideal, at: now, lap: car.lap };
  g.counts[grade] += 1;
  g.marks[c.number - 1] = { grade, lap: car.lap };
  g.last = result;
  g.corner = null;
  return result;
}
