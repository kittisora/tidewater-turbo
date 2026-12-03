# tidewater-turbo

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kittisora/tidewater-turbo/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kittisora/tidewater-turbo/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Tidewater Turbo** is an arcade circuit racer for the browser: eight cars that drive differently,
eight islands raced either way round (16 layouts), clear or rain, three championships, and an 8-car
field that stays close enough to fight with. Everything you see and hear is made by the game's own code
at load time: a hand-written WebGL 2 renderer, low-poly cars and scenery built from code, textures
painted on canvases and a Web Audio synth for the engines and the music. No libraries, no asset files,
no network.

![A drift towards the finish gantry on Signal Quay at dusk, the field close ahead](screenshots/1-race.jpg)

- **Eight islands, sixteen layouts.** Coral Kite (a beach kite with a hairpin tail), Ember Hook (a
  fishhook round a volcano), Pinewhistle Pass (a three-peak crown through snowy pines), Lanternport
  Loop (a night street circuit), Redrock Switchback (four legs stacked up a red canyon and joined by
  hairpins), Ambergrove Esses (a ladder of esses through an autumn forest), Sunset Strand (flat out
  along the shore at dusk) and Signal Quay (a key-shaped harbour circuit under the city towers). Each
  one runs forward or reversed, and each has a landmark you can see from far down the road: a
  sandstone arch over the Redrock braking zone, a lit wheel over the Signal Quay straight, a windmill
  above the Ambergrove grid, a lighthouse, container cranes, a ski jump, a pier and the volcano.
- **Eight cars that drive differently.** Marlin GT all-rounder, Wasp F-Wing open-wheeler, Puffin Rally
  hatch, Ox Hauler pickup, Gecko Kart (tiny and twitchy, owns the hairpins), Bison V8 (monstrous on the
  straights, the tail steps out), Heron LMP prototype (brakes like a wall, breaks if you touch anything)
  and Crab Buggy (cuts across the sand where the others bog down). Each has its own grip, braking,
  slide, off-road and toughness.
- **Corners that reward braking early.** A braking line painted on the road for the car you drive
  (green flat out, amber through the corner, red where you must already be braking), numbered and
  graded corners with a BRAKE call before each one, and 150/100/50 m boards before the big stops.
  Every corner you take is marked A to D from the speed you carried through the apex (into the wall
  or across the grass is a D, crawling round is a C), shown as it happens and kept as a report card
  of the lap; each lap is cut into three sectors timed in purple, green or yellow like a pit wall.
- **A race that feels like one.** Five red lights and a launch that rewards timing, slipstream behind
  a rival, handbrake drifts with smoke and skid marks, sparks along the barriers, spray in the rain,
  a speed blur that pulls at the edges of the picture as you go faster, live positions with the gap to
  each car, and a finish line timed to the moment each nose crosses it, so photo finishes are called
  to the thousandth.
- **Something to come back for.** Three championships (Tidewater Cup, Sunset Cup and the eight-round
  Grand Tour) with points and reverse-order grids; Quick Race on any layout in any weather; Time Trial
  with bronze, silver and gold laps worked out for each car on each island, and a see-through ghost
  of your best lap to race. The browser keeps your lap and race records, and which cars have won a cup.

| Screenshot | Shows |
| --- | --- |
| `1-race.jpg` | The last corner of the race: position, lap, timing, sector splits, the lap's corner grades, the corner just taken graded A, running order, minimap, speedometer, a drift, the FINISH gantry and the harbour wheel |
| `2-brake.jpg` | Braking for T1 on Redrock Switchback under the sandstone arch: the BRAKE call, red chevrons, the pack in a slipstream |
| `3-select.jpg` | The garage and island picker: 8 cars, 8 islands, direction, weather, gold laps |
| `4-start.jpg` | Eight different cars on the grid in the rain, four lights on |

Controls: arrows or WASD to drive, Space to drift, C to change camera, L for the braking line, R to
get back on track, P or Esc to pause, M for sound. Menus work with the keyboard or the mouse.

## Run it

```sh
# Node 22.18 or later, nothing to install. Play: serve game/ and open http://localhost:8080
node serve.ts
# The make.fun hand-in: copies game/ and screenshots/ and writes dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
