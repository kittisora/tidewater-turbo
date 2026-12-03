// The screens around a race, drawn over a live 3D backdrop: the title with the game's modes and
// controls, the car, island and cup picker (side profiles, handling bars, track maps, direction,
// medal times), the pause card, the result sheet with lap times, records, medals, a photo-finish
// margin and the race's corner grades and best sectors, and the cup standings.
import { UI, button, font, ordinal, panel, placeColor, roundRect, text } from './ui.js';
import { GRADE_COLORS } from './cornerGrades.js';
import { drawCarProfile } from './carProfiles.js';
import { drawTrackMap } from './minimap.js';
import { CAR_CLASSES } from './carModels.js';
import { CUPS, TRACKS, trackById } from './trackLibrary.js';
import { formatTime } from './save.js';
import { POINTS, standings } from './championship.js';
import { PLAYER_COLOR } from './race.js';
import { medalTimes } from './medals.js';
import { WEATHERS } from './weather.js';
import { FEATURES, TAGLINE } from './about.js';

export const TITLE_ITEMS = [
  ['cup', 'CHAMPIONSHIP'],
  ['quick', 'QUICK RACE'],
  ['trial', 'TIME TRIAL'],
];

function logo(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  const grad = ctx.createLinearGradient(0, -size, 0, 0);
  grad.addColorStop(0, '#fff1b8');
  grad.addColorStop(0.55, UI.gold);
  grad.addColorStop(1, '#ff8a1f');
  ctx.font = font(size, 900, false);
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = '#06243a';
  ctx.strokeText('TIDEWATER', 0, 0);
  ctx.fillStyle = grad;
  ctx.fillText('TIDEWATER', 0, 0);
  const w = ctx.measureText('TIDEWATER').width;
  ctx.font = font(size * 0.78, 900, false);
  const grad2 = ctx.createLinearGradient(0, 0, 0, size * 0.8);
  grad2.addColorStop(0, '#b8fff6');
  grad2.addColorStop(1, UI.teal);
  ctx.strokeText('TURBO', w * 0.38, size * 0.82);
  ctx.fillStyle = grad2;
  ctx.fillText('TURBO', w * 0.38, size * 0.82);
  ctx.fillStyle = UI.gold;
  ctx.fillRect(0, size * 0.98, w * 0.34, size * 0.07);
  ctx.restore();
}

export function drawControlsCard(ctx, x, y, w) {
  panel(ctx, x, y, w, 132, UI.teal);
  text(ctx, 'CONTROLS', x + 22, y + 30, 18, UI.teal, 'left', { outline: false });
  const rows = [
    ['↑ / W', 'accelerate', '↓ / S', 'brake · reverse'],
    ['← → / A D', 'steer', 'SPACE', 'handbrake drift'],
    ['C', 'camera', 'R', 'back on track'],
    ['P / ESC', 'pause', 'L', 'braking line'],
  ];
  rows.forEach((r, k) => {
    const yy = y + 56 + k * 22;
    text(ctx, r[0], x + 22, yy, 16, UI.gold, 'left', { outline: false, weight: 800 });
    text(ctx, r[1], x + 128, yy, 16, UI.text, 'left', { outline: false, weight: 600, italic: false });
    text(ctx, r[2], x + w / 2 + 10, yy, 16, UI.gold, 'left', { outline: false, weight: 800 });
    text(ctx, r[3], x + w / 2 + 92, yy, 16, UI.text, 'left', { outline: false, weight: 600, italic: false });
  });
}

export function drawTitle(ctx, frame, state, time) {
  const g = ctx.createLinearGradient(0, 0, frame.W * 0.6, 0);
  g.addColorStop(0, 'rgba(4, 12, 24, 0.82)');
  g.addColorStop(1, 'rgba(4, 12, 24, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, frame.W * 0.6, frame.H);
  logo(ctx, 64, 150, 92);
  text(ctx, TAGLINE, 66, 262, 20, UI.text, 'left', { weight: 700 });
  // What is in the box, down the right.
  const fx = frame.W - 600, fy = frame.H - 60 - FEATURES.length * 30;
  panel(ctx, fx - 18, fy - 34, 578, FEATURES.length * 30 + 30);
  FEATURES.forEach((line, k) => {
    ctx.fillStyle = UI.gold;
    ctx.fillRect(fx, fy + k * 30 - 11, 8, 8);
    text(ctx, line, fx + 18, fy + k * 30, 14, UI.text, 'left', { outline: false, weight: 700, italic: false, maxWidth: 530 });
  });
  TITLE_ITEMS.forEach(([action, label], k) => {
    button(ctx, frame, label, 64, 300 + k * 66, 330, 52, state.focus === k, action, 26);
  });
  const blurbs = {
    cup: 'Three cups, up to eight rounds, points for every finish.',
    quick: 'One race against seven rivals on any of 16 layouts.',
    trial: 'Just you and the clock. Bronze, silver, gold.',
  };
  text(ctx, blurbs[TITLE_ITEMS[state.focus][0]], 66, 516, 18, UI.muted, 'left', { weight: 700 });
  drawControlsCard(ctx, 64, 548, 560);
  const pulse = 0.6 + Math.sin(time * 4) * 0.4;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER or click to choose', frame.W - 40, frame.H - 32, 20, UI.text, 'right');
  ctx.restore();
}

function statBar(ctx, label, value, x, y, w) {
  text(ctx, label, x, y + 11, 13, UI.muted, 'left', { outline: false, italic: false, weight: 700 });
  for (let k = 0; k < 5; k += 1) {
    ctx.fillStyle = k < value ? UI.gold : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x + 76 + k * ((w - 80) / 5), y + 1, (w - 80) / 5 - 4, 11);
  }
}

const medalCache = new Map();
function medalsFor(track, cls) {
  const key = `${track.def.id}:${cls.id}`;
  if (!medalCache.has(key)) medalCache.set(key, medalTimes(track, cls));
  return medalCache.get(key);
}

/** A row label with a focus marker. */
function rowLabel(ctx, label, x, y, focused) {
  text(ctx, `${focused ? '▸ ' : ''}${label}`, x, y, 16, focused ? UI.gold : UI.muted, 'left', { outline: false });
}

/** A card frame: highlighted when chosen, outlined when its row has the focus. */
function card(ctx, x, y, w, h, chosen, focused, accent) {
  panel(ctx, x, y, w, h, chosen ? accent : null, chosen ? 'rgba(30, 40, 60, 0.94)' : UI.panel);
  if (chosen && focused) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }
}

/** The weather choice: clear or rain, with what the rain does. */
function weatherRow(ctx, frame, state, left, y, focused) {
  rowLabel(ctx, 'WEATHER', left, y + 22, focused);
  WEATHERS.forEach((w, k) => {
    const chosen = state.weather === w.id;
    const bx = left + 130 + k * 150;
    card(ctx, bx, y, 140, 34, chosen, focused, UI.teal);
    text(ctx, w.name, bx + 70, y + 24, 17, chosen ? UI.text : UI.muted, 'center', { outline: false });
    frame.buttons.push({ x: bx, y, w: 140, h: 34, action: `wx:${w.id}` });
  });
  const current = WEATHERS.find((w) => w.id === state.weather) ?? WEATHERS[0];
  text(ctx, current.blurb, left + 470, y + 24, 16, UI.muted, 'left', { outline: false, weight: 700, italic: false });
}

/**
 * The garage and island picker: eight cars by silhouette with handling bars, then the eight
 * islands (or, for a championship, the three cups) with their maps, the direction, and for a
 * time trial the medal times of the chosen car.
 */
export function drawSelect(ctx, frame, state, tracks, records) {
  ctx.fillStyle = 'rgba(4, 10, 20, 0.6)';
  ctx.fillRect(0, 0, frame.W, frame.H);
  const titles = { cup: 'CHAMPIONSHIP', quick: 'QUICK RACE', trial: 'TIME TRIAL' };
  text(ctx, titles[state.mode], 40, 54, 40, UI.gold, 'left');
  const subs = {
    cup: 'Choose a car, a cup and the weather: 8 cars on the grid, points for every finish',
    quick: 'Choose a car, an island, a direction and the weather: 8 cars, 8 islands, 16 layouts, dry or wet',
    trial: 'Choose a car, an island and the weather, then chase the gold lap and your own ghost',
  };
  text(ctx, subs[state.mode], 42, 80, 17, UI.text, 'left', { weight: 700 });

  const n = CAR_CLASSES.length, gap = 10;
  const left = 40, cardW = (frame.W - left * 2 - gap * (n - 1)) / n;
  const cls = CAR_CLASSES[state.carIndex];
  const carY = 108;
  rowLabel(ctx, `CAR · ${cls.name.toUpperCase()} · ${cls.kind}`, left, carY, state.row === 0);
  CAR_CLASSES.forEach((c, k) => {
    const x = left + k * (cardW + gap), y = carY + 8;
    const chosen = state.carIndex === k;
    card(ctx, x, y, cardW, 168, chosen, state.row === 0, UI.gold);
    drawCarProfile(ctx, c.id, x + cardW / 2, y + 70, cardW * 0.9, chosen ? PLAYER_COLOR : '#9fb0c6');
    text(ctx, c.name.toUpperCase(), x + 8, y + 98, 15, chosen ? UI.text : '#c9d3e0', 'left', { outline: false, maxWidth: cardW - 14 });
    const bars = [['SPD', c.stats.speed], ['ACC', c.stats.accel], ['GRP', c.stats.grip], ['TGH', c.stats.toughness]];
    bars.forEach(([label, v], j) => {
      const by = y + 108 + j * 14;
      text(ctx, label, x + 8, by + 9, 10, UI.muted, 'left', { outline: false, italic: false, weight: 700 });
      for (let q = 0; q < 5; q += 1) {
        ctx.fillStyle = q < v ? UI.gold : 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(x + 36 + q * ((cardW - 46) / 5), by + 1, (cardW - 46) / 5 - 3, 8);
      }
    });
    frame.buttons.push({ x, y, w: cardW, h: 168, action: `car:${k}` });
  });
  text(ctx, cls.blurb, left, carY + 198, 15, UI.text, 'left', { weight: 700 });

  const trackY = carY + 222;
  if (state.mode === 'cup') {
    const cup = CUPS[state.cupIndex];
    rowLabel(ctx, `CUP · ${cup.name.toUpperCase()} · ${cup.rounds.length} ROUNDS`, left, trackY, state.row === 1);
    const cw = (frame.W - left * 2 - gap * 2) / 3;
    CUPS.forEach((c, k) => {
      const x = left + k * (cw + gap), y = trackY + 8;
      const chosen = state.cupIndex === k;
      card(ctx, x, y, cw, 176, chosen, state.row === 1, UI.teal);
      text(ctx, c.name.toUpperCase(), x + 14, y + 28, 20, chosen ? UI.text : '#c9d3e0', 'left', { outline: false });
      const mw = (cw - 28) / Math.min(4, c.rounds.length);
      c.rounds.slice(0, 8).forEach((id, j) => {
        const t = tracks.find((p) => p.def.id === id.replace(/-rev$/, ''));
        const row = Math.floor(j / 4), col = j % 4;
        const rows = c.rounds.length > 4 ? 2 : 1;
        const mh = rows === 2 ? 56 : 112;
        drawTrackMap(ctx, t, x + 14 + col * mw, y + 40 + row * (mh + 6), mw - 8, mh, null, chosen ? t.def.colors.accent : '#c9d3e0', 3);
      });
      text(ctx, `${c.rounds.length} rounds · ${c.rounds.length * 3} laps`, x + 14, y + 166, 13, UI.teal, 'left', { outline: false, weight: 700 });
      frame.buttons.push({ x, y, w: cw, h: 176, action: `cup:${k}` });
    });
    text(ctx, cup.blurb, left, trackY + 208, 15, UI.text, 'left', { weight: 700 });
    weatherRow(ctx, frame, state, left, trackY + 226, state.row === 2);
  } else {
    const def = TRACKS[state.trackIndex];
    rowLabel(ctx, `ISLAND · ${def.name.toUpperCase()} · ${def.island}`, left, trackY, state.row === 1);
    TRACKS.forEach((d, k) => {
      const x = left + k * (cardW + gap), y = trackY + 8;
      const chosen = state.trackIndex === k;
      card(ctx, x, y, cardW, 150, chosen, state.row === 1, UI.teal);
      drawTrackMap(ctx, tracks[k], x + 8, y + 6, cardW - 16, 82, null, chosen ? d.colors.accent : '#c9d3e0', 3);
      text(ctx, d.name.toUpperCase(), x + 8, y + 106, 13, chosen ? UI.text : '#c9d3e0', 'left', { outline: false, maxWidth: cardW - 14 });
      text(ctx, `${(tracks[k].length / 1000).toFixed(2)} km`, x + 8, y + 122, 12, UI.teal, 'left', { outline: false, weight: 700 });
      // Your lap record here if you have one, else the gold-medal lap for the chosen car.
      const rec = records.laps[d.id];
      if (rec && state.mode !== 'trial') {
        text(ctx, `BEST ${formatTime(rec.time)}`, x + 8, y + 140, 12, UI.teal, 'left', { outline: false, weight: 800, italic: false });
      } else {
        const gold = medalsFor(tracks[k], cls)[0];
        text(ctx, `GOLD ${formatTime(gold.time).slice(0, -1)}`, x + 8, y + 140, 12, UI.gold, 'left', { outline: false, weight: 800, italic: false });
      }
      frame.buttons.push({ x, y, w: cardW, h: 150, action: `track:${k}` });
    });
    text(ctx, def.blurb, left, trackY + 182, 15, UI.text, 'left', { weight: 700 });
    // Direction, and the medal times in a time trial.
    const oy = trackY + 198;
    rowLabel(ctx, 'DIRECTION', left, oy + 22, state.row === 2);
    for (const [k, label] of [[0, 'FORWARD'], [1, 'REVERSE']]) {
      const chosen = (state.reverse ? 1 : 0) === k;
      const bx = left + 130 + k * 150;
      card(ctx, bx, oy, 140, 34, chosen, state.row === 2, UI.gold);
      text(ctx, label, bx + 70, oy + 24, 17, chosen ? UI.text : UI.muted, 'center', { outline: false });
      frame.buttons.push({ x: bx, y: oy, w: 140, h: 34, action: `dir:${k}` });
    }
    if (state.mode === 'trial') {
      const times = medalsFor(tracks[state.trackIndex], cls);
      times.forEach((m, k) => {
        const mx = left + 470 + k * 170;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(mx + 12, oy + 17, 11, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, `${m.name} ${formatTime(m.time).slice(0, -1)}`, mx + 30, oy + 24, 16, UI.text, 'left', { outline: false, weight: 800 });
      });
    } else {
      text(ctx, '8 cars on the grid · 3 laps · braking line on (L)', left + 470, oy + 24, 16, UI.muted, 'left', { outline: false, weight: 700, italic: false });
    }
    weatherRow(ctx, frame, state, left, oy + 44, state.row === 3);
  }

  button(ctx, frame, 'RACE!', frame.W - 280, frame.H - 74, 240, 54, true, 'start', 30);
  button(ctx, frame, 'BACK', 40, frame.H - 74, 150, 54, false, 'back', 24);
  text(ctx, '↑ ↓ row · ← → choose · ENTER race · ESC back', frame.W / 2, frame.H - 38, 16, UI.muted, 'center', { weight: 700, italic: false });
}

export const PAUSE_ITEMS = [['resume', 'RESUME'], ['restart', 'RESTART'], ['quit', 'QUIT TO MENU']];

export function drawPause(ctx, frame, state) {
  ctx.fillStyle = 'rgba(4, 10, 20, 0.6)';
  ctx.fillRect(0, 0, frame.W, frame.H);
  text(ctx, 'PAUSED', frame.W / 2, 220, 72, UI.gold, 'center');
  PAUSE_ITEMS.forEach(([action, label], k) => {
    button(ctx, frame, label, frame.W / 2 - 160, 270 + k * 66, 320, 52, state.focus === k, action, 24);
  });
  drawControlsCard(ctx, frame.W / 2 - 280, 500, 560);
}

/**
 * The result sheet. `result` = {rows: [{car, time, bestLap}], trackName, broke: {lap, race},
 * mode, champ}; the player's row is highlighted.
 */
/** The race's report card under the place: how many corners got each grade, and the best sectors. */
function drawReport(ctx, result, x, y) {
  panel(ctx, x, y, 330, 104);
  text(ctx, 'CORNERS', x + 18, y + 26, 15, UI.muted, 'left', { outline: false });
  ['A', 'B', 'C', 'D'].forEach((grade, k) => {
    const bx = x + 18 + k * 76;
    ctx.fillStyle = GRADE_COLORS[grade];
    roundRect(ctx, bx, y + 36, 28, 26, 5);
    ctx.fill();
    text(ctx, grade, bx + 14, y + 56, 17, '#0b0f18', 'center', { outline: false, italic: false });
    text(ctx, `×${result.grades[grade]}`, bx + 34, y + 57, 19, UI.text, 'left', { outline: false });
  });
  const sectors = result.sectors.map((s, k) => `S${k + 1} ${Number.isFinite(s) ? s.toFixed(2) : '--'}`).join('   ');
  text(ctx, `BEST SECTORS   ${sectors}`, x + 18, y + 90, 15, UI.text, 'left', { outline: false, weight: 700, italic: false });
}

export function drawResults(ctx, frame, state, result) {
  // The sheet sits on the right; the left stays clear for the cool-down shot of the car.
  const shade = ctx.createLinearGradient(frame.W * 0.36, 0, frame.W * 0.52, 0);
  shade.addColorStop(0, 'rgba(4, 10, 20, 0)');
  shade.addColorStop(1, 'rgba(4, 10, 20, 0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, frame.W, frame.H);
  const playerRow = result.rows.findIndex((r) => r.car.isPlayer);
  const place = playerRow + 1;
  const w = 620, x = frame.W - w - 40, mid = x + w / 2;
  const headline = result.mode === 'trial' ? 'TIME TRIAL' : place === 1 ? 'VICTORY!' : place <= 3 ? 'PODIUM!' : 'FINISHED';
  text(ctx, headline, mid, 92, 64, place === 1 || result.mode === 'trial' ? UI.gold : UI.text, 'center');
  text(ctx, `${result.trackName} · ${result.laps} laps`, mid, 124, 20, UI.text, 'center', { weight: 700 });
  if (result.mode !== 'trial') {
    // The player's finishing place, big, over the clear side of the picture.
    text(ctx, ordinal(place), 60, 150, 112, placeColor(place), 'left');
    text(ctx, `of ${result.rows.length}`, 62, 186, 26, UI.text, 'left');
    if (result.photo) {
      const p = result.photo;
      text(ctx, 'PHOTO FINISH', 60, 236, 34, UI.gold, 'left');
      text(ctx, `${p.gap.toFixed(3)} s ${p.ahead ? 'ahead of' : 'behind'} ${p.name}`, 62, 264, 20, UI.text, 'left', { weight: 700 });
    }
  }
  if (result.grades) drawReport(ctx, result, 56, result.photo ? 290 : 220);
  const top = 146;
  panel(ctx, x, top, w, 50 + result.rows.length * 40);
  const cols = [x + 24, x + 74, x + 268, x + 410, x + 520];
  text(ctx, 'POS', cols[0], top + 30, 14, UI.muted, 'left', { outline: false });
  text(ctx, 'DRIVER', cols[1], top + 30, 14, UI.muted, 'left', { outline: false });
  text(ctx, 'CAR', cols[2], top + 30, 14, UI.muted, 'left', { outline: false });
  text(ctx, 'TIME', cols[3], top + 30, 14, UI.muted, 'left', { outline: false });
  text(ctx, 'BEST LAP', cols[4], top + 30, 14, UI.muted, 'left', { outline: false });
  const leaderTime = result.rows[0].time;
  let projected = false;
  result.rows.forEach((row, k) => {
    if (!row.finished) projected = true;
    const y = top + 44 + k * 40;
    if (row.car.isPlayer) {
      ctx.fillStyle = 'rgba(255, 194, 26, 0.2)';
      ctx.fillRect(x + 8, y, w - 16, 36);
    }
    text(ctx, ordinal(k + 1), cols[0], y + 26, 22, placeColor(k + 1), 'left', { outline: false });
    ctx.fillStyle = row.car.color;
    ctx.fillRect(cols[1], y + 8, 8, 20);
    text(ctx, row.car.isPlayer ? 'YOU' : row.car.name, cols[1] + 18, y + 26, 20, row.car.isPlayer ? UI.gold : UI.text, 'left', { outline: false });
    text(ctx, row.car.cls.name, cols[2], y + 26, 18, UI.text, 'left', { outline: false, weight: 700, italic: false });
    const t = k === 0 ? formatTime(row.time) : `+${(row.time - leaderTime).toFixed(2)}${row.finished ? '' : '*'}`;
    text(ctx, t, cols[3], y + 26, 19, UI.text, 'left', { outline: false, weight: 700, italic: false });
    text(ctx, formatTime(row.bestLap), cols[4], y + 26, 19, UI.teal, 'left', { outline: false, weight: 700, italic: false });
  });
  let y = top + 70 + result.rows.length * 40;
  if (projected) {
    text(ctx, '* still on the road: gap projected from their pace', x + w - 12, y - 2, 14, UI.muted, 'right', { outline: false, weight: 700, italic: false });
    y += 22;
  }
  if (result.broke.lap) {
    text(ctx, 'NEW LAP RECORD!', mid, y + 8, 30, UI.green, 'center');
    y += 38;
  }
  if (result.broke.race) {
    text(ctx, 'NEW RACE RECORD', mid, y + 4, 22, UI.green, 'center');
    y += 30;
  }
  if (result.mode === 'cup') text(ctx, `+${POINTS[playerRow] ?? 0} Cup points`, mid, y + 6, 24, UI.gold, 'center');
  if (result.medals) {
    const m = result.medal;
    text(ctx, m ? `${m.name} MEDAL` : 'NO MEDAL YET', mid, y + 10, 34, m ? m.color : UI.muted, 'center');
    const targets = result.medals.map((t) => `${t.name} ${formatTime(t.time)}`).join('   ');
    text(ctx, `best lap ${formatTime(result.rows[playerRow].bestLap)}  ·  ${targets}`, mid, y + 40, 16, UI.text, 'center', { outline: false, weight: 700, italic: false });
  }
  const items = result.mode === 'cup' ? [['continue', 'STANDINGS']] : [['retry', 'RACE AGAIN'], ['menu', 'MENU']];
  items.forEach(([action, label], k) => {
    const bw = 240;
    const bx = mid - (items.length * bw + (items.length - 1) * 20) / 2 + k * (bw + 20);
    button(ctx, frame, label, bx, frame.H - 92, bw, 54, state.focus === k, action, 24);
  });
  return items;
}

export function drawStandings(ctx, frame, state, champ) {
  ctx.fillStyle = 'rgba(4, 10, 20, 0.62)';
  ctx.fillRect(0, 0, frame.W, frame.H);
  const table = standings(champ);
  const done = champ.done;
  const champion = table[0];
  const cupName = champ.cup ? champ.cup.name : 'Tidewater Cup';
  text(ctx, done ? (champion.player ? 'CUP CHAMPION!' : 'CUP COMPLETE') : cupName.toUpperCase(), frame.W / 2, 96, 60, UI.gold, 'center');
  text(ctx, done ? `${champion.player ? 'You take' : `${champion.name} takes`} the ${cupName}` : `After round ${champ.round} of ${champ.rounds.length}`, frame.W / 2, 128, 22, UI.text, 'center', { weight: 700 });
  const w = 620, x = frame.W / 2 - w / 2, top = 150;
  panel(ctx, x, top, w, 30 + table.length * 44);
  table.forEach((d, k) => {
    const y = top + 16 + k * 44;
    if (d.player) {
      ctx.fillStyle = 'rgba(255, 194, 26, 0.2)';
      ctx.fillRect(x + 8, y, w - 16, 40);
    }
    text(ctx, ordinal(k + 1), x + 28, y + 29, 24, placeColor(k + 1), 'left', { outline: false });
    ctx.fillStyle = d.color;
    ctx.fillRect(x + 92, y + 10, 8, 22);
    text(ctx, d.player ? 'YOU' : d.name, x + 112, y + 29, 22, d.player ? UI.gold : UI.text, 'left', { outline: false });
    text(ctx, d.results.map((r) => ordinal(r)).join('  '), x + 330, y + 28, 16, UI.muted, 'left', { outline: false, weight: 700, italic: false });
    text(ctx, `${d.points}`, x + w - 30, y + 30, 26, UI.text, 'right', { outline: false });
  });
  if (!done) {
    const next = trackById(champ.rounds[champ.round]);
    text(ctx, `Next: ${next.name} on ${next.island}`, frame.W / 2, top + 64 + table.length * 44, 22, UI.teal, 'center');
  }
  button(ctx, frame, done ? 'MENU' : 'NEXT RACE', frame.W / 2 - 140, frame.H - 92, 280, 54, true, done ? 'menu' : 'next', 26);
}
