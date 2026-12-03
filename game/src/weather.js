// Weather for a race: clear or rain, on any of the sixteen layouts. Rain changes the circuit
// itself, so everything that reads the circuit feels it at once: every car's tyres find 14% less
// grip (carPhysics), the rivals brake earlier (aiDriver), the braking line's red zones and the
// medal laps move back (racingLine), the sky closes in grey and the tarmac goes dark. On top of
// that, spray comes off every tyre (effects) and rain streaks across the screen (hud).

export const WEATHERS = [
  { id: 'clear', name: 'CLEAR', blurb: 'Dry tarmac and full grip.' },
  { id: 'rain', name: 'RAIN', blurb: 'Wet tarmac: 14% less grip, longer braking, spray off every tyre.' },
];

const RAIN_GRIP = 0.86;
const OVERCAST = '#5d6672';

function mixHex(a, b, t) {
  const pa = Number.parseInt(a.slice(1), 16), pb = Number.parseInt(b.slice(1), 16);
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const ca = (pa >> shift) & 255, cb = (pb >> shift) & 255;
    out |= Math.round(ca + (cb - ca) * t) << shift;
  }
  return `#${out.toString(16).padStart(6, '0')}`;
}

/** A circuit definition as it is in this weather (the same object when clear). */
export function withWeather(def, weather = 'clear') {
  if (weather !== 'rain') return def;
  const s = def.sky;
  return {
    ...def,
    weather: 'rain',
    grip: def.grip * RAIN_GRIP,
    colors: { ...def.colors, road: mixHex(def.colors.road, '#1c1f26', 0.45), runoff: mixHex(def.colors.runoff, '#3a3f48', 0.25) },
    sky: {
      ...s,
      zenith: mixHex(s.zenith, OVERCAST, 0.75),
      horizon: mixHex(s.horizon, '#9aa3ad', 0.7),
      fog: mixHex(s.fog, '#8a939e', 0.7),
      fogNear: s.fogNear * 0.45,
      fogFar: s.fogFar * 0.5,
      sunPower: s.sunPower * 0.5,
      skyAmbientPower: s.skyAmbientPower * 1.1,
      clouds: 1,
      stars: 0,
      headlights: Math.max(s.headlights, 0.7),
    },
  };
}

/** True when it is raining on this circuit. */
export function isWet(def) {
  return def.weather === 'rain';
}
