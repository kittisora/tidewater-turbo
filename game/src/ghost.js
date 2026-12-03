// The Time Trial ghost: your best lap so far on this layout with this car, recorded twenty times a
// second and replayed as a see-through car beside you from the next lap on, so you can see exactly
// which corner you are gaining or losing in. It lasts the session and survives Race Again.

const RATE = 20;

export function createGhost() {
  return { best: null, bestTime: Infinity, lap: [] };
}

/** Record the car `t` seconds into its current lap (call every step; it samples at RATE). */
export function recordGhost(ghost, car, t) {
  if (t < 0) return;
  const k = Math.floor(t * RATE);
  while (ghost.lap.length / 3 <= k) ghost.lap.push(car.x, car.z, car.heading);
}

/** A lap has just been completed in `time` seconds: keep it if it is the best (returns true), start the next. */
export function finishGhostLap(ghost, time) {
  const kept = time < ghost.bestTime && ghost.lap.length > RATE * 3;
  if (kept) {
    ghost.best = ghost.lap;
    ghost.bestTime = time;
  }
  ghost.lap = [];
  return kept;
}

/** Where the ghost is `t` seconds into its lap: {x, z, heading}, or null with no ghost or after its line. */
export function ghostPose(ghost, t) {
  if (!ghost.best || t < 0) return null;
  const f = t * RATE;
  const k = Math.floor(f);
  if ((k + 1) * 3 >= ghost.best.length) return null;
  const a = k * 3, u = f - k, g = ghost.best;
  const turn = Math.atan2(Math.sin(g[a + 5] - g[a + 2]), Math.cos(g[a + 5] - g[a + 2]));
  return { x: g[a] + (g[a + 3] - g[a]) * u, z: g[a + 1] + (g[a + 4] - g[a + 1]) * u, heading: g[a + 2] + turn * u };
}
