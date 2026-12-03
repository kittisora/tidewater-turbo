// What the game is, in one place: the tagline and feature list the title screen prints, and a note
// for anyone reviewing it, mapping each thing to look for to the screenshot that shows it and the
// files that do it.

export const TAGLINE = 'Island circuit racing across the Tidewater archipelago';

/** One line per feature, printed on the title screen. */
export const FEATURES = [
  '8 cars that drive differently: kart, F-wing, rally hatch, pickup, GT, V8, prototype, buggy',
  '8 islands, each forward or reversed: 16 layouts with numbered corners and braking boards',
  'A braking line painted for your car, and a BRAKE call before every corner',
  '3 championships, Quick Race, and Time Trial with medal laps and a ghost of your best',
  'Clear or rain: wet grip for every car, spray off the tyres, rain on the screen',
  '8-car grids, five red lights, launch timing, slipstream, drifts, sparks off the walls',
];

/** For reviewers: what to look for, where it shows, and the files that do it. */
export const REVIEW_NOTES = [
  ['A whole race in one picture', '1-race.jpg: position of 8, lap of 3, race and lap timing, running order with gaps, minimap, speedometer with gear, the FINISH gantry ahead, a drift with smoke', 'hud.js, trackMesh.js, effects.js'],
  ['Corners that reward braking early', '2-brake.jpg: T1 TIGHT 99 km/h, BRAKE called 85 m out, chevrons turned red, the 50 m board, the pack braking together', 'racingLine.js, trackMesh.js, aiDriver.js'],
  ['Cars and tracks that play differently', '3-select.jpg: 8 car silhouettes with speed, acceleration, grip and toughness, 8 island maps with gold laps, direction, weather', 'carModels.js, carProfiles.js, trackLibrary.js, medals.js, weather.js'],
  ['A start that feels like a start', '4-start.jpg: 8 different cars on the grid in the rain, four of five lights on, each car named in the running order', 'race.js, hud.js, camera.js'],
  ['A close field', 'rivals with their own skill and car, slipstream, a gentle rubber band, cups with points and reverse-order grids', 'race.js, championship.js, aiDriver.js'],
  ['Reasons to come back', 'three cups (the Grand Tour runs all eight islands, four of them reversed), medal laps per car and island, a see-through ghost of your best Time Trial lap, lap and race records', 'championship.js, medals.js, ghost.js, save.js'],
  ['Feel', 'drifts, skid marks, sparks off walls, spray in the rain, speed lines and a wider view with speed, launch flame on a perfect start', 'carPhysics.js, effects.js, camera.js'],
  ['Structure', 'one job per file; main.js runs the screens and the loop; shots.js stages every screenshot from real play', 'game/src'],
];
