// Side-on silhouettes of the four cars for the menus, drawn from the same proportions as the 3D
// bodies: the low wedge, the winged open-wheeler, the tall hatch with its light pods and the
// pickup with its bed. Units are metres, x forward and y up.

const SHAPES = {
  marlin: {
    body: [[-2.22, 0.3], [2.25, 0.3], [2.22, 0.62], [0.8, 0.82], [0.18, 1.25], [-1.0, 1.28], [-1.45, 0.88], [-2.16, 0.86]],
    glass: [[0.72, 0.84], [0.16, 1.2], [-0.95, 1.22], [-1.32, 0.88]],
    extras: [[[-2.26, 1.18], [-1.82, 1.18], [-1.82, 1.27], [-2.26, 1.27]], [[-2.05, 0.86], [-1.98, 0.86], [-1.98, 1.18], [-2.05, 1.18]]],
    wheels: [[1.45, 0.36, 0.36], [-1.45, 0.36, 0.36]],
  },
  wasp: {
    body: [[-1.95, 0.22], [2.45, 0.24], [2.35, 0.52], [1.0, 0.7], [0.55, 0.74], [0.35, 1.12], [-0.05, 1.12], [-0.5, 1.18], [-1.95, 1.18], [-1.95, 0.7]],
    glass: [[0.35, 0.9], [0.32, 1.08], [0.05, 1.08], [0.05, 0.9]],
    extras: [[[-2.44, 0.98], [-1.96, 0.98], [-1.96, 1.26], [-2.44, 1.26]], [[2.08, 0.12], [2.56, 0.12], [2.56, 0.22], [2.08, 0.22]]],
    wheels: [[1.6, 0.36, 0.36], [-1.45, 0.43, 0.43]],
  },
  puffin: {
    body: [[-1.88, 0.38], [1.95, 0.38], [1.92, 0.86], [0.8, 1.0], [-0.02, 1.66], [-1.8, 1.7], [-1.88, 1.0]],
    glass: [[0.72, 1.0], [0.0, 1.58], [-1.7, 1.6], [-1.76, 1.02]],
    extras: [[[-0.4, 1.74], [0.3, 1.74], [0.3, 1.96], [-0.4, 1.96]], [[-2.05, 1.58], [-1.7, 1.58], [-1.7, 1.66], [-2.05, 1.66]]],
    wheels: [[1.25, 0.38, 0.38], [-1.25, 0.38, 0.38]],
  },
  ox: {
    body: [[-2.5, 0.55], [2.6, 0.55], [2.6, 1.52], [1.05, 1.54], [0.72, 2.06], [-0.36, 2.06], [-0.45, 1.56], [-2.5, 1.58]],
    glass: [[0.95, 1.56], [0.68, 1.96], [-0.3, 1.96], [-0.36, 1.56]],
    extras: [[[-0.1, 2.06], [0.7, 2.06], [0.7, 2.18], [-0.1, 2.18]], [[2.6, 1.1], [2.72, 1.1], [2.72, 1.46], [2.6, 1.46]]],
    wheels: [[1.62, 0.5, 0.5], [-1.55, 0.5, 0.5]],
  },
};

function poly(ctx, pts, ox, oy, s) {
  ctx.beginPath();
  pts.forEach(([x, y], k) => (k ? ctx.lineTo(ox + x * s, oy - y * s) : ctx.moveTo(ox + x * s, oy - y * s)));
  ctx.closePath();
}

/** Draw a car's side profile with its ground line at (x, y), `width` units long, facing right. */
export function drawCarProfile(ctx, classId, x, y, width, color) {
  const shape = SHAPES[classId] ?? SHAPES.marlin;
  const s = width / 5.4;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, width * 0.48, width * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, width * 0.012);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  for (const extra of shape.extras) {
    poly(ctx, extra, x, y, s);
    ctx.fillStyle = '#2a2d33';
    ctx.fill();
    ctx.stroke();
  }
  poly(ctx, shape.body, x, y, s);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  poly(ctx, shape.glass, x, y, s);
  ctx.fillStyle = '#1a2533';
  ctx.fill();
  for (const [wx, wy, r] of shape.wheels) {
    ctx.beginPath();
    ctx.arc(x + wx * s, y - wy * s, r * s, 0, Math.PI * 2);
    ctx.fillStyle = '#17171b';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + wx * s, y - wy * s, r * s * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#c9ccd2';
    ctx.fill();
  }
  ctx.restore();
}
