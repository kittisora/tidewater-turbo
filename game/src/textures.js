// Pictures drawn at load time on 2D canvases and uploaded as textures: the asphalt (grain, rubbered
// racing line and white edge lines) and one atlas holding the checkered line, the gantry banners,
// fictional trackside boards, chevrons, braking markers, lit windows and grandstand crowds.
import { createRandom } from './random.js';

export const ATLAS_SIZE = 1024;

/** Atlas regions in pixels: [x, y, w, h]. */
const REGIONS = {
  white: [0, 0, 64, 64],
  checker: [64, 0, 256, 64],
  title: [0, 128, 512, 128],
  finish: [512, 128, 512, 128],
  board0: [0, 256, 256, 64],
  board1: [256, 256, 256, 64],
  board2: [512, 256, 256, 64],
  board3: [768, 256, 256, 64],
  chevron: [0, 320, 256, 64],
  m150: [256, 320, 128, 64],
  m100: [384, 320, 128, 64],
  m50: [512, 320, 128, 64],
  windows: [0, 384, 256, 256],
  windowsDark: [256, 384, 256, 256],
  crowd: [512, 384, 256, 128],
  neonA: [512, 512, 256, 64],
  neonB: [768, 512, 256, 64],
  neonC: [768, 384, 256, 64],
  neonD: [768, 448, 256, 64],
};

/** The UV rectangle [u0, v0, u1, v1] of an atlas region, inset half a pixel. */
export function atlasUV(name) {
  const [x, y, w, h] = REGIONS[name];
  const s = ATLAS_SIZE;
  return [(x + 0.5) / s, (y + 0.5) / s, (x + w - 0.5) / s, (y + h - 0.5) / s];
}

const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

function label(ctx, text, x, y, w, h, fg, bg, size, italic = true) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.font = `${italic ? 'italic ' : ''}900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 2, w - 12);
}

export function createAtlasCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  const random = createRandom(99);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  // Checkered line: 16 x 4 squares.
  let [x, y, w, h] = REGIONS.checker;
  for (let i = 0; i < 16; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#f4f4f4' : '#141414';
      ctx.fillRect(x + i * (w / 16), y + j * (h / 4), w / 16, h / 4);
    }
  }

  // Gantry banners.
  [x, y, w, h] = REGIONS.title;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#0b5e73');
  grad.addColorStop(1, '#19c3b1');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ffc21a';
  ctx.fillRect(x, y + h - 14, w, 14);
  ctx.font = `italic 900 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TIDEWATER TURBO', x + w / 2, y + h / 2 - 4, w - 30);

  [x, y, w, h] = REGIONS.finish;
  ctx.fillStyle = '#121212';
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < 32; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#f4f4f4' : '#121212';
      ctx.fillRect(x + i * 16, y + j * 16, 16, 16);
      ctx.fillRect(x + i * 16, y + h - 32 + j * 16, 16, 16);
    }
  }
  ctx.font = `italic 900 70px ${FONT}`;
  ctx.fillStyle = '#ffc21a';
  ctx.fillText('FINISH', x + w / 2, y + h / 2 + 2);

  // Fictional trackside boards.
  const boards = [
    ['KELPCO', '#ffffff', '#0b7fa3'],
    ['SALTWIND TYRES', '#141414', '#ffc21a'],
    ['EMBER OIL', '#ffffff', '#d8401f'],
    ['FROSTFERN COLA', '#0f2f5a', '#e9f3ff'],
  ];
  boards.forEach(([text, fg, bg], k) => {
    const [bx, by, bw, bh] = REGIONS[`board${k}`];
    label(ctx, text, bx, by, bw, bh, fg, bg, 34);
  });

  // Chevrons pointing toward +u.
  [x, y, w, h] = REGIONS.chevron;
  ctx.fillStyle = '#d42a2a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ffffff';
  for (let k = 0; k < 4; k += 1) {
    const cx = x + 22 + k * 60;
    ctx.beginPath();
    ctx.moveTo(cx, y + 8);
    ctx.lineTo(cx + 26, y + 8);
    ctx.lineTo(cx + 50, y + h / 2);
    ctx.lineTo(cx + 26, y + h - 8);
    ctx.lineTo(cx, y + h - 8);
    ctx.lineTo(cx + 24, y + h / 2);
    ctx.closePath();
    ctx.fill();
  }

  for (const [name, text] of [['m150', '150'], ['m100', '100'], ['m50', '50']]) {
    const [mx, my, mw, mh] = REGIONS[name];
    label(ctx, text, mx, my, mw, mh, '#141414', '#ffffff', 46, false);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 6;
    ctx.strokeRect(mx + 4, my + 4, mw - 8, mh - 8);
  }

  // Building windows: lit (warm) and unlit, two versions.
  for (const [name, litShare] of [['windows', 0.55], ['windowsDark', 0.18]]) {
    const [wx, wy, ww, wh] = REGIONS[name];
    ctx.fillStyle = '#2b2f3a';
    ctx.fillRect(wx, wy, ww, wh);
    for (let i = 0; i < 8; i += 1) {
      for (let j = 0; j < 8; j += 1) {
        const lit = random() < litShare;
        ctx.fillStyle = lit ? (random() < 0.7 ? '#ffd98a' : '#9fe3ff') : '#11141b';
        ctx.fillRect(wx + i * 32 + 6, wy + j * 32 + 8, 20, 18);
      }
    }
  }

  // Crowd: rows of colourful heads.
  [x, y, w, h] = REGIONS.crowd;
  ctx.fillStyle = '#34383f';
  ctx.fillRect(x, y, w, h);
  const shirts = ['#ffc21a', '#e8403a', '#3b7bff', '#ffffff', '#2fbf71', '#ff7ab8', '#19c3b1'];
  for (let j = 0; j < 8; j += 1) {
    for (let i = 0; i < 24; i += 1) {
      const cx = x + 6 + i * 10.5 + (j % 2) * 5, cy = y + 10 + j * 15;
      ctx.fillStyle = shirts[Math.floor(random() * shirts.length)];
      ctx.fillRect(cx - 4, cy, 8, 8);
      ctx.fillStyle = random() < 0.5 ? '#f1c7a0' : '#8a5a3c';
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Neon signs for the harbour: bright words on black.
  const neon = [['neonA', 'NOODLES', '#29e6ff'], ['neonB', 'HOTEL TIDE', '#ff3fa8'], ['neonC', 'LANTERN BAR', '#ffd25a'], ['neonD', 'DOCK 7', '#7dff6a']];
  for (const [name, text, color] of neon) {
    const [nx, ny, nw, nh] = REGIONS[name];
    ctx.fillStyle = '#05060a';
    ctx.fillRect(nx, ny, nw, nh);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    label(ctx, text, nx + 4, ny + 4, nw - 8, nh - 8, color, '#05060a', 34);
    ctx.shadowBlur = 0;
  }
  return canvas;
}

/**
 * Asphalt: u runs across the road (0 = left edge, 1 = right edge), v along it. White edge lines,
 * fine grain and a darker rubbered band down the middle.
 */
export function createAsphaltCanvas(baseHex, edgeHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const random = createRandom(7);
  const img = ctx.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (random() - 0.5) * 26;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const band = ctx.createLinearGradient(0, 0, 256, 0);
  band.addColorStop(0, 'rgba(0,0,0,0)');
  band.addColorStop(0.35, 'rgba(0,0,0,0.12)');
  band.addColorStop(0.5, 'rgba(0,0,0,0.2)');
  band.addColorStop(0.65, 'rgba(0,0,0,0.12)');
  band.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 40; k += 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.05 + random() * 0.08})`;
    ctx.fillRect(random() * 256, random() * 256, 2 + random() * 30, 1 + random() * 3);
  }
  ctx.fillStyle = edgeHex;
  ctx.fillRect(5, 0, 7, 256);
  ctx.fillRect(244, 0, 7, 256);
  return canvas;
}
