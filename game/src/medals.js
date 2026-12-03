// Time Trial medals: gold, silver and bronze lap times for each island and car, worked out from the
// lap the car could drive (racingLine.js's achievable speed round the lap), so a medal on the
// kart means as much as one in the prototype.
import { SPACING } from './track.js';
import { lapSpeeds } from './racingLine.js';

export const MEDALS = [
  { id: 'gold', name: 'GOLD', color: '#ffc21a', factor: 1.0 },
  { id: 'silver', name: 'SILVER', color: '#d6dde8', factor: 1.05 },
  { id: 'bronze', name: 'BRONZE', color: '#d8894a', factor: 1.12 },
];

/** The ideal lap time (s) for a class on a built track. */
export function idealLap(track, cls) {
  const u = lapSpeeds(track, cls);
  let t = 0;
  for (let i = 0; i < u.length; i += 1) t += SPACING / Math.max(4, u[i]);
  return t;
}

/** Medal target lap times for a class on a track: [{...medal, time}] gold first. */
export function medalTimes(track, cls) {
  const ideal = idealLap(track, cls);
  return MEDALS.map((m) => ({ ...m, time: Math.round(ideal * m.factor * 10) / 10 }));
}

/** The best medal a lap time earns, or null. */
export function medalFor(time, times) {
  return times.find((m) => time <= m.time) ?? null;
}
