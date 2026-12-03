// The four island circuits of the Tidewater archipelago: each one's control points (metres, x east
// and z south), width, barriers, grip, off-track surface and its light: sky, sun, fog and palette.
// Every shape here is original to Tidewater Turbo.

export const TRACKS = [
  {
    id: 'coral',
    name: 'Coral Kite',
    island: 'Kelp Key',
    blurb: 'A kite of sweepers on a long string with a hairpin tail. Sand traps punish a wide line.',
    biome: 'beach',
    laps: 3,
    width: 16,
    runoff: 15,
    grip: 1.0,
    offroad: { name: 'sand', drag: 0.55, grip: 0.55 },
    points: [
      [60, 200], [62, 130], [66, 84], [110, 40], [165, -40], [170, -130], [110, -205], [0, -232],
      [-110, -205], [-172, -120], [-160, -30], [-100, 28], [-36, 70], [-30, 160], [-28, 250],
      [-18, 296], [16, 312], [48, 296],
    ],
    colors: {
      road: '#5d6068', roadEdge: '#f4f4f0', kerbA: '#e8453c', kerbB: '#f6f3ea', runoff: '#ead9a6',
      wallA: '#e8453c', wallB: '#f6f3ea', groundNear: '#e6d39c', groundFar: '#79b75a', groundAlt: '#5e9d47',
      water: '#1fa6c6', deepWater: '#0f6e98', rock: '#a69a86', accent: '#19c3b1',
    },
    sky: {
      zenith: '#2f7fd6', horizon: '#c4ecff', fog: '#c2e4f3', fogNear: 260, fogFar: 1500,
      sunDir: [0.45, 0.72, 0.35], sun: '#fff0d4', sunPower: 1.05, sunDisc: '#fff7e6',
      skyAmbient: '#9ec9ef', skyAmbientPower: 0.5, groundAmbient: '#c9b689', groundAmbientPower: 0.32,
      stars: 0, clouds: 0.75, headlights: 0,
    },
  },
  {
    id: 'ember',
    name: 'Ember Hook',
    island: 'Cinder Atoll',
    blurb: 'A fishhook round the volcano: two long shanks, two hairpins and a barb.',
    biome: 'volcano',
    laps: 3,
    width: 15,
    runoff: 12,
    grip: 0.98,
    offroad: { name: 'ash', drag: 0.75, grip: 0.5 },
    points: [
      [40, -10], [40, -100], [40, -195], [28, -242], [0, -258], [-28, -242], [-40, -195], [-40, -80],
      [-40, 50], [-18, 130], [40, 188], [120, 210], [200, 188], [258, 130], [280, 50], [280, -20],
      [268, -50], [240, -62], [212, -50], [200, -20], [200, 50], [188, 92], [160, 119], [120, 130],
      [80, 119], [52, 90],
    ],
    colors: {
      road: '#47434a', roadEdge: '#f2d27a', kerbA: '#f08a24', kerbB: '#f4ece0', runoff: '#2c2427',
      wallA: '#f2c230', wallB: '#26201f', groundNear: '#2f2729', groundFar: '#3d302d', groundAlt: '#4a3a33',
      water: '#1d1630', deepWater: '#120d1f', rock: '#3a3033', lava: '#ff5b16', accent: '#ff7a2f',
    },
    sky: {
      zenith: '#271a46', horizon: '#ff8d52', fog: '#b9604a', fogNear: 160, fogFar: 1100,
      sunDir: [-0.62, 0.2, 0.55], sun: '#ffb27a', sunPower: 1.1, sunDisc: '#ffcf9a',
      skyAmbient: '#7a5a9a', skyAmbientPower: 0.55, groundAmbient: '#6a3022', groundAmbientPower: 0.4,
      stars: 0.35, clouds: 0.45, headlights: 0.35,
    },
  },
  {
    id: 'pine',
    name: 'Pinewhistle Pass',
    island: 'Frostfern Isle',
    blurb: 'Three icy peaks in a crown of pines. Brake early, the snow bites back.',
    biome: 'snow',
    laps: 3,
    width: 15,
    runoff: 11,
    grip: 0.8,
    offroad: { name: 'snow', drag: 0.7, grip: 0.45 },
    points: [
      [-170, 124], [-20, 132], [180, 120], [290, 92], [332, 10], [332, -100], [310, -170], [270, -192],
      [230, -162], [172, -72], [140, -54], [108, -74], [60, -168], [20, -198], [-20, -172], [-80, -80],
      [-110, -62], [-142, -84], [-200, -178], [-240, -198], [-282, -170], [-322, -80], [-322, 40], [-292, 100],
    ],
    colors: {
      road: '#5a6170', roadEdge: '#eef6ff', kerbA: '#2f6fe0', kerbB: '#f2f7ff', runoff: '#e9f1f8',
      wallA: '#2f6fe0', wallB: '#f2f7ff', groundNear: '#e9f0f7', groundFar: '#dbe6f0', groundAlt: '#c9d8e6',
      water: '#5b86a8', deepWater: '#3c6585', rock: '#6d7480', pine: '#1f5a3e', accent: '#58b7ff',
    },
    sky: {
      zenith: '#6f9fd0', horizon: '#e6f0f8', fog: '#dde8f1', fogNear: 140, fogFar: 950,
      sunDir: [0.35, 0.55, -0.6], sun: '#fff5e8', sunPower: 0.8, sunDisc: '#ffffff',
      skyAmbient: '#c3d6ec', skyAmbientPower: 0.62, groundAmbient: '#ffffff', groundAmbientPower: 0.32,
      stars: 0, clouds: 0.9, headlights: 0,
    },
  },
  {
    id: 'lantern',
    name: 'Lanternport Loop',
    island: 'Harbour Night',
    blurb: 'Right-angle street corners between the lit quays. No room for error.',
    biome: 'harbour',
    laps: 3,
    width: 15,
    runoff: 3.5,
    grip: 1.0,
    offroad: { name: 'kerbstone', drag: 0.3, grip: 0.7 },
    points: [
      [-150, 100], [0, 100], [150, 100], [182, 92], [196, 70], [200, 0], [196, -58], [178, -76],
      [120, -80], [64, -76], [46, -58], [42, -20], [30, 6], [4, 14], [-70, 12], [-92, -6],
      [-100, -40], [-100, -110], [-112, -134], [-136, -142], [-210, -140], [-232, -128], [-240, -104],
      [-240, 60], [-232, 88],
    ],
    colors: {
      road: '#3a3d46', roadEdge: '#e9e4d4', kerbA: '#e23d4b', kerbB: '#f2efe6', runoff: '#55565e',
      wallA: '#8d8f97', wallB: '#6f717a', groundNear: '#4a4c55', groundFar: '#3a3c45', groundAlt: '#44464f',
      water: '#0d2338', deepWater: '#081626', rock: '#4c4f58', neonA: '#29e6ff', neonB: '#ff3fa8', accent: '#ffd25a',
    },
    sky: {
      zenith: '#04070f', horizon: '#1b2a4e', fog: '#121c34', fogNear: 120, fogFar: 820,
      sunDir: [0.3, 0.62, 0.45], sun: '#8aa4ff', sunPower: 0.32, sunDisc: '#c8d6ff',
      skyAmbient: '#3a4c7a', skyAmbientPower: 0.55, groundAmbient: '#2a2236', groundAmbientPower: 0.6,
      stars: 1, clouds: 0.15, headlights: 1,
    },
  },
];

export function trackById(id) {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
