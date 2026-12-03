// The eight island circuits of the Tidewater archipelago: each one's control points (metres, x east
// and z south), width, barriers, grip, off-track surface and its light: sky, sun, fog and palette.
// Each can be raced either way round (REVERSED), so 16 layouts. Every shape here is original to
// Tidewater Turbo.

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
  {
    id: 'mesa',
    name: 'Redrock Switchback',
    island: 'Ochre Mesa',
    blurb: 'Four legs stacked up the canyon and joined by hairpins. Every hairpin is a braking test.',
    biome: 'desert',
    laps: 3,
    width: 15,
    runoff: 13,
    grip: 0.96,
    offroad: { name: 'dust', drag: 0.6, grip: 0.5 },
    points: [
      [-120, 200], [0, 200], [120, 200], [190, 190], [218, 150], [200, 110], [150, 98], [40, 100],
      [-60, 95], [-110, 70], [-118, 30], [-84, 6], [40, 0], [140, -10], [190, -40], [196, -82],
      [160, -106], [40, -110], [-100, -120], [-200, -110], [-252, -60], [-262, 40], [-250, 130],
      [-220, 184], [-172, 200],
    ],
    colors: {
      road: '#5b5350', roadEdge: '#f6efe0', kerbA: '#d9452b', kerbB: '#f6efe0', runoff: '#d8a46c',
      wallA: '#2f6fe0', wallB: '#f6efe0', groundNear: '#dca56c', groundFar: '#b9653d', groundAlt: '#c98450',
      water: '#3c8fb0', deepWater: '#276a88', rock: '#a9532f', cactus: '#4f7a3a', accent: '#ff9a3c',
    },
    sky: {
      zenith: '#3d7fc4', horizon: '#f6d7a8', fog: '#e8c79a', fogNear: 280, fogFar: 1600,
      sunDir: [-0.35, 0.78, 0.4], sun: '#fff1d6', sunPower: 1.15, sunDisc: '#fff8e8',
      skyAmbient: '#a9c4e0', skyAmbientPower: 0.45, groundAmbient: '#d79a62', groundAmbientPower: 0.4,
      stars: 0, clouds: 0.3, headlights: 0,
    },
  },
  {
    id: 'amber',
    name: 'Ambergrove Esses',
    island: 'Maplehold',
    blurb: 'An autumn forest road: a ladder of esses up the east side, then a long fast fall home.',
    biome: 'forest',
    laps: 3,
    width: 15,
    runoff: 10,
    grip: 0.95,
    offroad: { name: 'leaves', drag: 0.62, grip: 0.55 },
    points: [
      [-100, 220], [40, 220], [160, 214], [236, 180], [262, 110], [244, 50], [262, -10], [244, -70],
      [258, -130], [230, -196], [150, -228], [62, -200], [22, -140], [-40, -118], [-110, -158],
      [-190, -150], [-240, -82], [-222, 0], [-164, 40], [-200, 100], [-232, 168], [-180, 214],
    ],
    colors: {
      road: '#4f5157', roadEdge: '#f2eee2', kerbA: '#d8462a', kerbB: '#f4efe2', runoff: '#7f9a4a',
      wallA: '#e0a020', wallB: '#2b2d33', groundNear: '#8aa64c', groundFar: '#6c7f3a', groundAlt: '#a0863e',
      water: '#3f7f9a', deepWater: '#2b5f78', rock: '#7d776c', accent: '#ff8c2a',
    },
    sky: {
      zenith: '#4f7fc0', horizon: '#ffd9a0', fog: '#f0cfa0', fogNear: 200, fogFar: 1250,
      sunDir: [0.62, 0.32, -0.5], sun: '#ffd8a0', sunPower: 1.1, sunDisc: '#fff0cc',
      skyAmbient: '#a9b9d8', skyAmbientPower: 0.5, groundAmbient: '#c08a4a', groundAmbientPower: 0.38,
      stars: 0, clouds: 0.6, headlights: 0,
    },
  },
  {
    id: 'strand',
    name: 'Sunset Strand',
    island: 'Kelp Key South',
    blurb: 'Flat out along the shore at dusk. One chicane, one hairpin, and a slipstream fight between.',
    biome: 'beach',
    laps: 3,
    width: 16,
    runoff: 15,
    grip: 1.0,
    offroad: { name: 'sand', drag: 0.55, grip: 0.55 },
    points: [
      [-120, 0], [60, 0], [200, 0], [254, -22], [280, -80], [270, -160], [220, -210], [140, -220],
      [60, -190], [20, -216], [-40, -190], [-120, -210], [-220, -200], [-280, -150], [-290, -70],
      [-262, -22], [-216, -2],
    ],
    colors: {
      road: '#57545e', roadEdge: '#fff1e0', kerbA: '#ff4f6a', kerbB: '#fff3ea', runoff: '#efcf9c',
      wallA: '#ff4f6a', wallB: '#fff3ea', groundNear: '#efcf9c', groundFar: '#86a85a', groundAlt: '#6f9a4c',
      water: '#3a7fb8', deepWater: '#284e8a', rock: '#9a8070', accent: '#ff7aa0',
    },
    sky: {
      zenith: '#3a2f78', horizon: '#ff9a62', fog: '#f0a07a', fogNear: 220, fogFar: 1400,
      sunDir: [0.8, 0.12, 0.2], sun: '#ffb080', sunPower: 1.05, sunDisc: '#ffd8a8',
      skyAmbient: '#8a78b8', skyAmbientPower: 0.55, groundAmbient: '#d08a6a', groundAmbientPower: 0.4,
      stars: 0.2, clouds: 0.7, headlights: 0.4,
    },
  },
  {
    id: 'quay',
    name: 'Signal Quay',
    island: 'Harbour Dusk',
    blurb: 'A key-shaped street circuit: a looping bow at the docks and square teeth through town.',
    biome: 'harbour',
    laps: 3,
    width: 15,
    runoff: 3.5,
    grip: 1.0,
    offroad: { name: 'kerbstone', drag: 0.3, grip: 0.7 },
    points: [
      [-140, 60], [-60, 60], [60, 60], [160, 60], [220, 30], [242, -30], [212, -90], [150, -112],
      [90, -92], [60, -42], [36, -20], [-40, -20], [-62, -40], [-62, -80], [-90, -102], [-120, -80],
      [-122, -40], [-144, -20], [-220, -20], [-260, 0], [-262, 40], [-236, 58],
    ],
    colors: {
      road: '#3d3f48', roadEdge: '#efe8d8', kerbA: '#ff7a1a', kerbB: '#f2efe6', runoff: '#5a5b63',
      wallA: '#8d8f97', wallB: '#6f717a', groundNear: '#4d4f58', groundFar: '#3c3e47', groundAlt: '#464851',
      water: '#1d2d52', deepWater: '#121c3a', rock: '#4c4f58', neonA: '#ff8a2a', neonB: '#b05cff', accent: '#ff8a2a',
    },
    sky: {
      zenith: '#1a1440', horizon: '#ff7a4a', fog: '#5a3a5a', fogNear: 150, fogFar: 950,
      sunDir: [-0.7, 0.1, 0.4], sun: '#ff9a6a', sunPower: 0.7, sunDisc: '#ffc090',
      skyAmbient: '#6a5a9a', skyAmbientPower: 0.55, groundAmbient: '#3a2a46', groundAmbientPower: 0.55,
      stars: 0.5, clouds: 0.35, headlights: 0.75,
    },
  },
];

/** The same circuit driven the other way round: same start line, the points in reverse order. */
export function reversed(def) {
  return {
    ...def,
    id: `${def.id}-rev`,
    baseId: def.id,
    name: `${def.name} Reverse`,
    reversed: true,
    points: [def.points[0], ...def.points.slice(1).reverse()],
  };
}

/** A circuit by id; an id ending in -rev is that circuit reversed. */
export function trackById(id) {
  const reverse = id.endsWith('-rev');
  const base = TRACKS.find((t) => t.id === (reverse ? id.slice(0, -4) : id)) ?? TRACKS[0];
  return reverse ? reversed(base) : base;
}

/** The championships: four rounds each, or all eight islands in the Grand Tour. */
export const CUPS = [
  { id: 'tidewater', name: 'Tidewater Cup', blurb: 'The four home islands: beach, volcano, snow and the night harbour.', rounds: ['coral', 'ember', 'pine', 'lantern'] },
  { id: 'sunset', name: 'Sunset Cup', blurb: 'Dusk on the strand, the canyon, the autumn forest and the docks.', rounds: ['strand', 'mesa', 'amber', 'quay'] },
  { id: 'grand', name: 'Grand Tour', blurb: 'All eight islands back to back, the last four the wrong way round.', rounds: ['coral', 'mesa', 'ember', 'amber', 'pine-rev', 'strand-rev', 'lantern-rev', 'quay-rev'] },
];
