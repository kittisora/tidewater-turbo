// The circuit drawn from above, north up: used as the race minimap with every car on it, and as the
// track picture on the island cards of the menus.

const cache = new WeakMap();

function outline(track) {
  let path = cache.get(track);
  if (path) return path;
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const size = Math.max(maxX - minX, maxZ - minZ);
  path = { minX, minZ, size, w: (maxX - minX) / size, h: (maxZ - minZ) / size, pts: [] };
  for (let i = 0; i < track.n; i += 2) path.pts.push([(track.xs[i] - minX) / size, (track.zs[i] - minZ) / size]);
  cache.set(track, path);
  return path;
}

/**
 * Draw `track` fitted in the box (x, y, w, h). `cars` (optional) are drawn as dots, the player's
 * larger with a white ring; `color` tints the road line.
 */
export function drawTrackMap(ctx, track, x, y, w, h, cars = null, color = '#f4f6fa', lineWidth = 7) {
  const p = outline(track);
  const scale = Math.min(w / p.w, h / p.h) * 0.88;
  const ox = x + (w - p.w * scale) / 2, oy = y + (h - p.h * scale) / 2;
  const map = (px, pz) => [ox + ((px - p.minX) / p.size) * scale, oy + ((pz - p.minZ) / p.size) * scale];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  p.pts.forEach(([u, v], k) => {
    const X = ox + u * scale, Y = oy + v * scale;
    if (k) ctx.lineTo(X, Y);
    else ctx.moveTo(X, Y);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.lineWidth = lineWidth + 4;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  // The start/finish line as a short checkered bar across the road.
  const [sx, sy] = map(track.xs[0], track.zs[0]);
  const nx = track.nx[0], nz = track.nz[0];
  const len = lineWidth * 1.4;
  ctx.lineCap = 'butt';
  ctx.lineWidth = lineWidth * 0.9;
  ctx.strokeStyle = '#111';
  ctx.beginPath();
  ctx.moveTo(sx - nx * len, sy - nz * len);
  ctx.lineTo(sx + nx * len, sy + nz * len);
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.setLineDash([lineWidth * 0.45, lineWidth * 0.45]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (cars) {
    const ordered = cars.slice().sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
    for (const car of ordered) {
      const [cx, cy] = map(car.x, car.z);
      const r = car.isPlayer ? lineWidth * 0.95 : lineWidth * 0.7;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = car.color;
      ctx.fill();
      ctx.lineWidth = car.isPlayer ? 3 : 1.5;
      ctx.strokeStyle = car.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.8)';
      ctx.stroke();
    }
  }
  ctx.restore();
}
