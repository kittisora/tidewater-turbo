// Drawing primitives shared by the HUD and the menus: a virtual 720-unit-tall frame scaled to the
// window, translucent panels, outlined italic racing type, buttons that register where the mouse
// can click them, and small helpers for places and colours.

export const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
export const UI = {
  panel: 'rgba(8, 14, 26, 0.74)',
  panelLight: 'rgba(255, 255, 255, 0.08)',
  text: '#f4f6fa',
  muted: '#9fb0c6',
  gold: '#ffc21a',
  teal: '#19c3b1',
  red: '#ff4b4b',
  green: '#45e08a',
};

/** Fit the overlay canvas to the window and set a transform where the frame is 720 units tall. */
export function beginOverlay(canvas, ctx) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const scale = h / 720;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return { W: w / scale, H: 720, scale, ratio, buttons: [] };
}

export function font(size, weight = 900, italic = true) {
  return `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** A slanted translucent panel with a coloured accent edge on the left. */
export function panel(ctx, x, y, w, h, accent = null, fill = UI.panel) {
  ctx.save();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  if (accent) {
    ctx.fillStyle = accent;
    roundRect(ctx, x, y, 6, h, 3);
    ctx.fill();
  }
  ctx.restore();
}

/** Text with a dark outline so it reads over any scene. */
export function text(ctx, value, x, y, size, color, align = 'left', { weight = 900, italic = true, outline = true, baseline = 'alphabetic', maxWidth } = {}) {
  ctx.font = font(size, weight, italic);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.strokeText(value, x, y, maxWidth);
  }
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, maxWidth);
}

/** A clickable button: drawn, and registered in frame.buttons for the mouse. */
export function button(ctx, frame, label, x, y, w, h, selected, action, size = 26) {
  ctx.save();
  ctx.fillStyle = selected ? UI.gold : 'rgba(10, 18, 32, 0.8)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - 14, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  if (!selected) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, label, x + w / 2, y + h / 2 + size * 0.36, size, selected ? '#111' : UI.text, 'center', { outline: !selected });
  frame.buttons.push({ x, y, w, h, action });
}

/** The button under a pointer given in CSS pixels, or null. */
export function hitButton(frame, px, py) {
  const x = (px * frame.ratio) / frame.scale, y = (py * frame.ratio) / frame.scale;
  for (let k = frame.buttons.length - 1; k >= 0; k -= 1) {
    const b = frame.buttons[k];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

export function ordinal(n) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${s}`;
}

export function placeColor(place) {
  return place === 1 ? UI.gold : place === 2 ? '#d7dee8' : place === 3 ? '#e0975a' : UI.text;
}
