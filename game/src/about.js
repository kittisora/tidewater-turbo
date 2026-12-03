// What the game is, in one place: the tagline and feature list the title screen prints, and a note
// for anyone reviewing it, mapping each thing to look for to the screenshot that shows it and the
// files that do it.

export const TAGLINE = 'Island circuit racing across the Tidewater archipelago';

/** One line per feature, printed on the title screen. */
export const FEATURES = [
  '8 cars that drive differently: kart, F-wing, rally hatch, pickup, GT, V8, prototype, buggy',
  '8 islands with a landmark each, raced either way: 16 layouts with numbered corners',
  'A braking line for your car, a BRAKE call, and every corner graded A to D as you take it',
  'Sector splits in purple, green and yellow; photo finishes called to the thousandth',
  '3 championships, Quick Race, and Time Trial with medal laps and a ghost of your best',
  'Clear or rain, 8-car grids, five red lights, slipstream, drifts and a speed blur',
];

/** For reviewers: what to look for, where it shows, and the files that do it. */
export const REVIEW_NOTES = [
  ['A whole race in one picture', '1-race.jpg: the last corner of the race on Signal Quay: position of 8, lap 3 of 3, race, lap, best and last times, three sector splits coloured like a pit wall, a report card of the lap\'s 12 corners, the corner just taken graded A, the running order with gaps, minimap, speedometer with gear, a drift with smoke, the FINISH gantry and the lit harbour wheel ahead', 'hud.js, timing.js, cornerGrades.js, landmarks.js'],
  ['Corners that reward braking early', '2-brake.jpg: T1 TIGHT 99 km/h with BRAKE called 85 m out under the Redrock arch, chevrons turned red, the pack braking together; every corner is then graded A to D from apex speed against the line (the wall or the grass is a D, crawling round a C) and the grades are counted on the result sheet', 'racingLine.js, cornerGrades.js, trackMesh.js, aiDriver.js'],
  ['Cars and tracks that play differently', '3-select.jpg: 8 car silhouettes with speed, acceleration, grip and toughness, 8 island maps with gold laps, direction, weather', 'carModels.js, carProfiles.js, trackLibrary.js, medals.js, weather.js'],
  ['A start that feels like a start', '4-start.jpg: 8 different cars on the grid in the rain under the Ambergrove windmill, four of five lights on, each car named in the running order', 'race.js, hud.js, camera.js'],
  ['A close field', 'rivals with their own skill and car, slipstream, a gentle rubber band, finish times taken when each nose crosses the line so a photo finish is called to the thousandth', 'race.js, timing.js, championship.js, aiDriver.js'],
  ['Memorable places', 'a landmark per island: a sandstone arch, a harbour wheel, a windmill, a lighthouse, container cranes, a ski jump, a pier and a volcano', 'landmarks.js, scenery.js'],
  ['Reasons to come back', 'three cups (the Grand Tour runs all eight islands, four of them reversed), medal laps per car and island, a ghost of your best Time Trial lap, sector bests, lap and race records', 'championship.js, medals.js, ghost.js, save.js'],
  ['Feel', 'a radial speed blur that grows with speed and in a tow, drifts, skid marks, sparks off walls, spray in the rain, launch flame on a perfect start', 'renderer.js, shaders.js, carPhysics.js, effects.js'],
  ['Structure', 'one job per file; main.js runs the screens and the loop; shots.js stages every screenshot from real play', 'game/src'],
];
