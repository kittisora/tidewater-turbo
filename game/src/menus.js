// The screens around a race, drawn over a live 3D backdrop: the title with the game's modes and
// controls, the car and island picker (side profiles, handling bars, track maps and records), the
// pause card, the result sheet with lap times and records, and the Tidewater Cup table.
import { UI, button, font, ordinal, panel, placeColor, text } from './ui.js';
import { drawCarProfile } from './carProfiles.js';
import { drawTrackMap } from './minimap.js';
import { CAR_CLASSES } from './carModels.js';
import { TRACKS } from './trackLibrary.js';
import { formatTime } from './save.js';
import { POINTS, standings } from './championship.js';
import { PLAYER_COLOR } from './race.js';

export const TITLE_ITEMS = [
  ['cup', 'TIDEWATER CUP'],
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
    ['P / ESC', 'pause', 'M', 'sound on / off'],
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
  text(ctx, 'Island circuit racing across the Tidewater archipelago', 66, 262, 20, UI.text, 'left', { weight: 700 });
  TITLE_ITEMS.forEach(([action, label], k) => {
    button(ctx, frame, label, 64, 300 + k * 66, 330, 52, state.focus === k, action, 26);
  });
  const blurbs = {
    cup: 'Four islands, one car, points for every finish.',
    quick: 'One race against five rivals on the island you pick.',
    trial: 'Just you and the clock. Chase a lap record.',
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

/** Car cards (and island cards unless it is the Cup), the start button and the hint line. */
export function drawSelect(ctx, frame, state, tracks, records) {
  ctx.fillStyle = 'rgba(4, 10, 20, 0.55)';
  ctx.fillRect(0, 0, frame.W, frame.H);
  const titles = { cup: 'TIDEWATER CUP', quick: 'QUICK RACE', trial: 'TIME TRIAL' };
  text(ctx, titles[state.mode], 48, 62, 44, UI.gold, 'left');
  text(ctx, state.mode === 'cup' ? 'Choose your car for all four rounds' : 'Choose a car and an island', 50, 92, 18, UI.text, 'left', { weight: 700 });

  const cardW = Math.min(282, (frame.W - 96 - 3 * 16) / 4);
  const left = (frame.W - (cardW * 4 + 48)) / 2;
  const carY = 116;
  text(ctx, 'CAR', left, carY - 4, 16, state.row === 0 ? UI.gold : UI.muted, 'left', { outline: false });
  CAR_CLASSES.forEach((cls, k) => {
    const x = left + k * (cardW + 16), y = carY + 4;
    const selected = state.carIndex === k;
    panel(ctx, x, y, cardW, 232, selected ? UI.gold : null, selected ? 'rgba(30, 40, 60, 0.92)' : UI.panel);
    if (selected && state.row === 0) {
      ctx.strokeStyle = UI.gold;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, cardW - 3, 229);
    }
    drawCarProfile(ctx, cls.id, x + cardW / 2, y + 96, cardW * 0.78, selected ? PLAYER_COLOR : '#8fa0b8');
    text(ctx, cls.name.toUpperCase(), x + 16, y + 128, 22, selected ? UI.text : '#c9d3e0', 'left', { outline: false });
    text(ctx, cls.kind, x + 16, y + 148, 14, UI.teal, 'left', { outline: false, weight: 700 });
    statBar(ctx, 'SPEED', cls.stats.speed, x + 16, y + 158, cardW - 32);
    statBar(ctx, 'ACCEL', cls.stats.accel, x + 16, y + 175, cardW - 32);
    statBar(ctx, 'GRIP', cls.stats.grip, x + 16, y + 192, cardW - 32);
    statBar(ctx, 'TOUGH', cls.stats.toughness, x + 16, y + 209, cardW - 32);
    frame.buttons.push({ x, y, w: cardW, h: 232, action: `car:${k}` });
  });
  text(ctx, CAR_CLASSES[state.carIndex].blurb, left, carY + 258, 16, UI.text, 'left', { weight: 700 });

  if (state.mode !== 'cup') {
    const trackY = carY + 282;
    text(ctx, 'ISLAND', left, trackY - 4, 16, state.row === 1 ? UI.gold : UI.muted, 'left', { outline: false });
    TRACKS.forEach((def, k) => {
      const x = left + k * (cardW + 16), y = trackY + 4;
      const selected = state.trackIndex === k;
      panel(ctx, x, y, cardW, 196, selected ? UI.teal : null, selected ? 'rgba(30, 40, 60, 0.92)' : UI.panel);
      if (selected && state.row === 1) {
        ctx.strokeStyle = UI.teal;
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, y + 1.5, cardW - 3, 193);
      }
      drawTrackMap(ctx, tracks[k], x + 12, y + 8, cardW - 24, 112, null, selected ? def.colors.accent : '#c9d3e0', 5);
      text(ctx, def.name.toUpperCase(), x + 16, y + 142, 20, selected ? UI.text : '#c9d3e0', 'left', { outline: false, maxWidth: cardW - 30 });
      text(ctx, `${def.island} · ${(tracks[k].length / 1000).toFixed(2)} km`, x + 16, y + 162, 14, UI.teal, 'left', { outline: false, weight: 700 });
      const rec = records.laps[def.id];
      text(ctx, rec ? `Best lap ${formatTime(rec.time)}` : 'No lap record yet', x + 16, y + 182, 14, UI.muted, 'left', { outline: false, weight: 700, italic: false });
      frame.buttons.push({ x, y, w: cardW, h: 196, action: `track:${k}` });
    });
    text(ctx, TRACKS[state.trackIndex].blurb, left, trackY + 222, 16, UI.text, 'left', { weight: 700 });
  }

  button(ctx, frame, 'RACE!', frame.W - 290, frame.H - 82, 240, 56, true, 'start', 30);
  button(ctx, frame, 'BACK', 48, frame.H - 82, 160, 56, false, 'back', 24);
  text(ctx, '↑ ↓ row · ← → choose · ENTER race · ESC back', frame.W / 2, frame.H - 44, 16, UI.muted, 'center', { weight: 700, italic: false });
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
  }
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
  text(ctx, done ? (champion.player ? 'CUP CHAMPION!' : 'CUP COMPLETE') : 'TIDEWATER CUP', frame.W / 2, 96, 60, UI.gold, 'center');
  text(ctx, done ? `${champion.player ? 'You take' : `${champion.name} takes`} the Tidewater Cup` : `After round ${champ.round} of ${champ.rounds.length}`, frame.W / 2, 128, 22, UI.text, 'center', { weight: 700 });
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
    const next = TRACKS.find((t) => t.id === champ.rounds[champ.round]);
    text(ctx, `Next: ${next.name} on ${next.island}`, frame.W / 2, top + 64 + table.length * 44, 22, UI.teal, 'center');
  }
  button(ctx, frame, done ? 'MENU' : 'NEXT RACE', frame.W / 2 - 140, frame.H - 92, 280, 54, true, done ? 'menu' : 'next', 26);
}
