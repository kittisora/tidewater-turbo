// The race HUD, kept to the screen's edges so the road stays clear: position and lap top left with
// the timing under them, then the three sector splits and the lap's corner report card, the
// running order down the left, the minimap top right, the speedometer bottom right, start lights
// top centre (then the next-corner cue: its number, grade, speed and a BRAKE call, with the grade
// of the corner just taken under it), banners (final lap, perfect start, a pass) that fade, and
// rain on the screen when the track is wet.
import { UI, font, ordinal, panel, placeColor, roundRect, text } from './ui.js';
import { drawTrackMap } from './minimap.js';
import { gapAhead, raceTime } from './race.js';
import { formatTime } from './save.js';
import { kmh } from './carPhysics.js';
import { cornerCue } from './racingLine.js';
import { SECTORS, SPLIT_COLORS, currentSector } from './timing.js';
import { GRADE_COLORS } from './cornerGrades.js';

const INK = '#0b0f18';
const GRADE_SHOWN = 2.6; // seconds a corner's grade stays up

function drawPositionAndLap(ctx, race, car) {
  panel(ctx, 18, 16, 330, 112, UI.gold);
  text(ctx, 'POS', 36, 42, 16, UI.muted, 'left', { outline: false });
  text(ctx, ordinal(car.place), 34, 108, 64, placeColor(car.place));
  ctx.font = font(64);
  const w = ctx.measureText(ordinal(car.place)).width;
  text(ctx, `/${race.cars.length}`, 38 + w, 106, 28, UI.muted);
  text(ctx, 'LAP', 214, 42, 16, UI.muted, 'left', { outline: false });
  text(ctx, `${car.lap}`, 212, 108, 64, UI.text);
  ctx.font = font(64);
  const lw = ctx.measureText(`${car.lap}`).width;
  text(ctx, `/${race.laps}`, 216 + lw, 106, 28, UI.muted);

  panel(ctx, 18, 134, 330, 74);
  const now = raceTime(race);
  const current = car.finished ? car.lastLap : now - car.lapStart;
  text(ctx, 'TIME', 34, 160, 15, UI.muted, 'left', { outline: false });
  text(ctx, formatTime(now), 92, 161, 22, UI.text, 'left', { outline: false });
  text(ctx, 'LAP', 214, 160, 15, UI.muted, 'left', { outline: false });
  text(ctx, formatTime(current).slice(0, -1), 254, 161, 20, UI.text, 'left', { outline: false });
  text(ctx, 'BEST', 34, 193, 15, UI.muted, 'left', { outline: false });
  text(ctx, formatTime(car.bestLap), 92, 194, 20, UI.teal, 'left', { outline: false });
  text(ctx, 'LAST', 214, 193, 15, UI.muted, 'left', { outline: false });
  text(ctx, car.lastLap ? formatTime(car.lastLap).slice(0, -1) : '--', 254, 194, 20, UI.text, 'left', { outline: false });
}

/**
 * Under the lap times: the three sector boxes (done this lap in purple, green or yellow; the one
 * being driven counting up; the rest showing last lap's split), then a chip per corner with this
 * lap's grade, last lap's faded, and the next corner outlined.
 */
function drawSplits(ctx, race, car, scene, grader) {
  const y = 214;
  panel(ctx, 18, y, 330, 78);
  const t = car.timing;
  const live = currentSector(car);
  for (let k = 0; k < SECTORS; k += 1) {
    const bx = 26 + k * 106, by = y + 8, w = 100, h = 30;
    let value = '--', fill = 'rgba(255, 255, 255, 0.05)', color = UI.muted;
    if (k < live && t.splits[k] !== null) {
      value = t.splits[k].toFixed(2);
      fill = SPLIT_COLORS[t.colors[k]];
      color = INK;
    } else if (k === live && race.started) {
      value = (raceTime(race) - t.mark).toFixed(1);
      fill = 'rgba(255, 255, 255, 0.14)';
      color = UI.text;
    } else if (t.last[k] !== null) {
      value = t.last[k].toFixed(2);
    }
    ctx.fillStyle = fill;
    roundRect(ctx, bx, by, w, h, 6);
    ctx.fill();
    text(ctx, `S${k + 1}`, bx + 8, by + 20, 13, color === INK ? INK : UI.muted, 'left', { outline: false, weight: 800 });
    text(ctx, value, bx + w - 8, by + 22, 19, color, 'right', { outline: false });
  }

  const corners = scene.corners ?? [];
  if (!corners.length || !grader) return;
  const pitch = Math.min(30, 314 / corners.length);
  const size = Math.min(24, pitch - 3);
  const next = race.started && !car.finished ? cornerCue(scene.track, corners, car, scene.speeds) : null;
  corners.forEach((c, k) => {
    const bx = 26 + k * pitch, by = y + 46;
    const mark = grader.marks[k];
    const fresh = mark && mark.lap === car.lap;
    ctx.save();
    if (mark) {
      ctx.globalAlpha = fresh ? 1 : 0.32;
      ctx.fillStyle = GRADE_COLORS[mark.grade];
      roundRect(ctx, bx, by, size, 24, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
      text(ctx, mark.grade, bx + size / 2, by + 18, 15, fresh ? INK : UI.text, 'center', { outline: false, italic: false });
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      roundRect(ctx, bx, by, size, 24, 5);
      ctx.fill();
      text(ctx, `${c.number}`, bx + size / 2, by + 17, 12, UI.muted, 'center', { outline: false, italic: false, weight: 800 });
    }
    if (next && next.corner === c) {
      ctx.strokeStyle = UI.text;
      ctx.lineWidth = 2;
      roundRect(ctx, bx - 1, by - 1, size + 2, 26, 6);
      ctx.stroke();
    }
    ctx.restore();
  });
}

/** The corner just taken, under the cue: its grade letter, what went right or wrong, time to the line. */
function drawGradeBadge(ctx, frame, race, grader) {
  const last = grader?.last;
  if (!last) return;
  const age = raceTime(race) - last.at;
  if (age < 0 || age > GRADE_SHOWN) return;
  const w = 292, h = 52;
  const x = frame.W / 2 - w / 2, y = 96;
  const color = GRADE_COLORS[last.grade];
  ctx.save();
  ctx.globalAlpha = Math.min(1, (GRADE_SHOWN - age) * 3);
  panel(ctx, x, y, w, h, color);
  const pop = 1 + Math.max(0, 0.18 - age) * 2;
  text(ctx, last.grade, x + 38, y + 43, 44 * pop, color, 'center');
  text(ctx, `T${last.corner.number}  ${last.label}`, x + 70, y + 23, 19, UI.text, 'left', { weight: 800 });
  const delta = last.delta;
  const sign = delta > 0.005 ? '+' : delta < -0.005 ? '−' : '±';
  text(ctx, `apex ${Math.round(last.ratio * 100)}% · ${sign}${Math.abs(delta).toFixed(2)} s on the line`, x + 70, y + 43, 14,
    delta <= 0.03 ? UI.green : UI.muted, 'left', { outline: false, weight: 700, italic: false });
  ctx.restore();
}

function drawRunningOrder(ctx, race) {
  const rows = race.order;
  const top = 300;
  panel(ctx, 18, top, 252, 12 + rows.length * 30);
  rows.forEach((car, k) => {
    const y = top + 8 + k * 30;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255, 194, 26, 0.22)';
      ctx.fillRect(22, y, 244, 28);
    }
    text(ctx, `${k + 1}`, 40, y + 21, 18, placeColor(k + 1), 'center', { outline: false });
    ctx.fillStyle = car.color;
    ctx.fillRect(56, y + 6, 6, 16);
    text(ctx, car.isPlayer ? 'YOU' : car.name.split(' ')[0].toUpperCase(), 72, y + 21, 17, car.isPlayer ? UI.gold : UI.text, 'left', { outline: false });
    // On the grid the column names each car; once racing it shows the gap to the car ahead.
    const gap = !race.started ? car.cls.name.split(' ')[0].toUpperCase()
      : k === 0 ? (car.finished ? 'FIN' : 'LEAD') : `+${gapAhead(race, car).toFixed(1)}`;
    text(ctx, gap, 256, y + 21, 15, UI.muted, 'right', { outline: false, italic: false, weight: 700 });
  });
}

function drawMinimap(ctx, frame, scene, race) {
  const size = 236;
  const x = frame.W - size - 18, y = 16;
  panel(ctx, x, y, size, size);
  drawTrackMap(ctx, scene.track, x + 8, y + 8, size - 16, size - 16, race.cars, '#e8edf5', 6);
  text(ctx, scene.def.name.toUpperCase(), x + size - 12, y + size - 10, 14, UI.muted, 'right', { outline: false });
  if (scene.def.weather === 'rain') text(ctx, 'RAIN · WET', x + 12, y + 24, 14, UI.teal, 'left', { outline: false });
}

function drawSpeedometer(ctx, frame, car) {
  const cx = frame.W - 128, cy = frame.H - 104, r = 92;
  ctx.save();
  ctx.fillStyle = UI.panel;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
  ctx.fill();
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.lineCap = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + sweep);
  ctx.stroke();
  const speed = kmh(car);
  const t = Math.min(1, speed / 260);
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, UI.teal);
  grad.addColorStop(0.7, UI.gold);
  grad.addColorStop(1, UI.red);
  ctx.strokeStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + sweep * t);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  for (let k = 0; k <= 13; k += 1) {
    const a = start + (sweep * k) / 13;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22));
    ctx.lineTo(cx + Math.cos(a) * (r - (k % 2 ? 16 : 28)), cy + Math.sin(a) * (r - (k % 2 ? 16 : 28)));
    ctx.stroke();
  }
  // Rev bar under the number.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(cx - 50, cy + 42, 100, 7);
  ctx.fillStyle = car.rpm > 0.9 ? UI.red : UI.gold;
  ctx.fillRect(cx - 50, cy + 42, 100 * Math.min(1, car.rpm), 7);
  ctx.restore();
  text(ctx, `${speed}`, cx, cy + 20, 58, UI.text, 'center');
  text(ctx, 'KM/H', cx, cy + 38, 14, UI.muted, 'center', { outline: false });
  text(ctx, `${car.gear}`, cx, cy - 34, 22, UI.gold, 'center');
  if (car.draft > 0.35) text(ctx, 'SLIPSTREAM', cx, cy + 80, 18, UI.teal, 'center');
  else if (car.drifting && car.skidding > 0.3) text(ctx, 'DRIFT', cx, cy + 80, 18, UI.gold, 'center');
}

/** The five start lights in a pod at the top centre, plus GO once they go out. */
export function drawStartLights(ctx, frame, race) {
  if (race.clock >= 1.2) return;
  const w = 340, h = 86;
  const x = frame.W / 2 - w / 2, y = 24;
  panel(ctx, x, y, w, h, null, 'rgba(10, 10, 14, 0.85)');
  for (let k = 0; k < 5; k += 1) {
    const cx = x + 42 + k * 64, cy = y + h / 2;
    const on = race.clock < 0 && k < race.lights;
    const go = race.clock >= 0;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = go ? '#2fe36d' : on ? '#ff2a2a' : '#2a2c31';
    if (on || go) {
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 24;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (race.clock >= 0) {
    const pop = 1 + Math.max(0, 0.4 - race.clock) * 1.2;
    text(ctx, 'GO!', frame.W / 2, 230, 110 * pop, UI.green, 'center');
  } else if (race.lights === 0) {
    text(ctx, 'GET READY', frame.W / 2, 150, 34, UI.text, 'center');
  } else {
    text(ctx, 'Hold ↑ as the last light comes on for a perfect start', frame.W / 2, 140, 20, UI.text, 'center', { weight: 700 });
  }
}

/**
 * The next corner, top centre in the sky: "T4 HAIRPIN 78 km/h" with the distance to it, and a red
 * BRAKE call once the car must already be braking to make that speed.
 */
function drawCornerCue(ctx, frame, scene, race, car, time) {
  if (race.clock < 1.2 || car.finished || !scene.corners) return;
  const cue = cornerCue(scene.track, scene.corners, car, scene.speeds);
  if (!cue) return;
  const w = 420, h = 66;
  const x = frame.W / 2 - w / 2, y = 22;
  const urgent = cue.brake;
  panel(ctx, x, y, w, h, urgent ? UI.red : UI.gold, urgent ? 'rgba(70, 8, 10, 0.82)' : UI.panel);
  text(ctx, `T${cue.corner.number}`, x + 22, y + 48, 40, urgent ? UI.red : UI.gold, 'left');
  text(ctx, cue.corner.grade, x + 100, y + 30, 20, UI.text, 'left', { weight: 800 });
  text(ctx, `${Math.round(cue.corner.speed * 3.6)} km/h · ${Math.round(cue.ahead / 5) * 5} m`, x + 100, y + 54, 18, UI.muted, 'left', { outline: false, weight: 700, italic: false });
  if (urgent) {
    const flash = 0.65 + 0.35 * Math.abs(Math.sin(time * 9));
    ctx.save();
    ctx.globalAlpha = flash;
    text(ctx, 'BRAKE', x + w - 20, y + 48, 38, UI.red, 'right');
    ctx.restore();
  } else {
    // A bar that empties toward the braking point.
    const fill = Math.max(0, Math.min(1, cue.distanceToBrake / 160));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x + w - 128, y + 28, 108, 10);
    ctx.fillStyle = UI.green;
    ctx.fillRect(x + w - 128, y + 28, 108 * fill, 10);
    text(ctx, 'BRAKE IN', x + w - 20, y + 56, 14, UI.muted, 'right', { outline: false, weight: 700, italic: false });
  }
}

/** Streaks at the screen edges that grow with speed and in a slipstream. */
function drawSpeedLines(ctx, frame, car, time) {
  const speed = Math.hypot(car.vx, car.vz);
  const strength = Math.max(0, (speed - 38) / 30) + car.draft * 0.6 + car.launchBoost * 0.8;
  if (strength <= 0.02) return;
  ctx.save();
  const cx = frame.W / 2, cy = frame.H * 0.46;
  const count = 46;
  for (let k = 0; k < count; k += 1) {
    const seed = Math.sin(k * 91.7 + Math.floor(time * 24 + k) * 13.1) * 43758.5;
    const r = seed - Math.floor(seed);
    if (r > Math.min(1, strength) * 0.8) continue;
    const a = (k / count) * Math.PI * 2 + r * 0.2;
    const inner = 0.62 + r * 0.25;
    const outer = inner + 0.12 + strength * 0.12;
    const ex = Math.cos(a) * frame.W * 0.55, ey = Math.sin(a) * frame.H * 0.6;
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.35, strength * 0.25)})`;
    ctx.lineWidth = 2 + r * 2;
    ctx.beginPath();
    ctx.moveTo(cx + ex * inner, cy + ey * inner);
    ctx.lineTo(cx + ex * outer, cy + ey * outer);
    ctx.stroke();
  }
  ctx.restore();
}

/** Rain across the screen: thin streaks that slant further back the faster the car goes. */
function drawRain(ctx, frame, car, time) {
  const speed = Math.hypot(car.vx, car.vz);
  const slant = 0.18 + Math.min(speed, 70) * 0.009;
  ctx.save();
  ctx.strokeStyle = 'rgba(210, 225, 240, 0.32)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let k = 0; k < 140; k += 1) {
    const seed = Math.sin(k * 127.1 + Math.floor(time * 30) * 311.7) * 43758.5453;
    const r = seed - Math.floor(seed);
    const r2 = (r * 7.31) % 1;
    const x = r * (frame.W + 200) - 100, y = r2 * frame.H;
    const len = 18 + r2 * 26;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * slant, y + len);
  }
  ctx.stroke();
  ctx.restore();
}

/** Banners: each {text, color, until, size}; drawn stacked under the top centre. */
function drawBanners(ctx, frame, banners, time) {
  let y = 196;
  for (const b of banners) {
    const left = b.until - time;
    if (left <= 0) continue;
    const alpha = Math.min(1, left * 2.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    text(ctx, b.text, frame.W / 2, y, b.size ?? 44, b.color ?? UI.text, 'center');
    if (b.sub) text(ctx, b.sub, frame.W / 2, y + 30, 20, UI.text, 'center', { weight: 700 });
    ctx.restore();
    y += b.sub ? 86 : 58;
  }
}

/** The whole race HUD for the player's car; `grader` holds its corner grades (cornerGrades.js). */
export function drawRaceHud(ctx, frame, scene, race, car, banners, time, grader = null) {
  if (scene.def.weather === 'rain') drawRain(ctx, frame, car, time);
  drawSpeedLines(ctx, frame, car, time);
  drawPositionAndLap(ctx, race, car);
  drawSplits(ctx, race, car, scene, grader);
  drawRunningOrder(ctx, race);
  drawMinimap(ctx, frame, scene, race);
  drawSpeedometer(ctx, frame, car);
  drawStartLights(ctx, frame, race);
  drawCornerCue(ctx, frame, scene, race, car, time);
  drawGradeBadge(ctx, frame, race, grader);
  drawBanners(ctx, frame, banners, time);
  if (car.wrongWay > 1.2 && !car.finished) text(ctx, 'WRONG WAY', frame.W / 2, frame.H * 0.42, 56, UI.red, 'center');
  if (car.stuck > 3 && race.started && !car.finished) text(ctx, 'Press R to get back on track', frame.W / 2, frame.H * 0.42 + 44, 24, UI.text, 'center');
  text(ctx, 'C camera · L braking line · R reset · P pause · M sound', 22, frame.H - 18, 14, 'rgba(230, 236, 245, 0.6)', 'left', { outline: true, weight: 700, italic: false });
}
