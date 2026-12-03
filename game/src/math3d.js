// Column-major 4x4 matrices and the few vector helpers the renderer and camera need. Every
// function writes into an `out` array it is given, so a frame allocates nothing.

export function mat4() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function identity(out) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

const scratch = new Float32Array(16);

/** out = a * b (apply b first, then a). Safe when out aliases a or b. */
export function multiply(out, a, b) {
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      scratch[c * 4 + r] =
        a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  out.set(scratch);
  return out;
}

export function perspective(out, fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

/** A view matrix looking from eye to target; also fills basis {right, up, forward} for the sky. */
export function lookAt(out, eye, target, up, basis) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  if (basis) {
    basis.right[0] = xx; basis.right[1] = xy; basis.right[2] = xz;
    basis.up[0] = yx; basis.up[1] = yy; basis.up[2] = yz;
    basis.forward[0] = -zx; basis.forward[1] = -zy; basis.forward[2] = -zz;
  }
  return out;
}

/**
 * A car's model matrix: heading (forward = (cos h, 0, sin h)), then a small pitch (nose down when
 * positive) and roll (lean toward +x local when positive), then the position.
 */
export function carMatrix(out, x, y, z, heading, pitch, roll) {
  const fx = Math.cos(heading);
  const fz = Math.sin(heading);
  // Local axes before lean: X = (fz, 0, -fx), Y = up, Z = forward.
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // Lean: rotate local Y and Z about local X by pitch, then local X and Y about local Z by roll.
  const zx = fx * cp, zy = -sp, zz = fz * cp;
  const yx0 = fx * sp, yy0 = cp, yz0 = fz * sp;
  const xx0 = fz, xy0 = 0, xz0 = -fx;
  const xx = xx0 * cr + yx0 * sr, xy = xy0 * cr + yy0 * sr, xz = xz0 * cr + yz0 * sr;
  const yx = yx0 * cr - xx0 * sr, yy = yy0 * cr - xy0 * sr, yz = yz0 * cr - xz0 * sr;
  out[0] = xx; out[1] = xy; out[2] = xz; out[3] = 0;
  out[4] = yx; out[5] = yy; out[6] = yz; out[7] = 0;
  out[8] = zx; out[9] = zy; out[10] = zz; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** The signed smallest difference b - a between two angles, in (-PI, PI]. */
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Frame-rate independent smoothing factor for a rate in 1/s. */
export function damp(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}

/** '#rrggbb' to [r, g, b] in 0..1. */
export function hexColor(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function mixColor(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function scaleColor(c, k) {
  return [c[0] * k, c[1] * k, c[2] * k];
}
