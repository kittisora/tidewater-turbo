// Procedural low-poly geometry: flat-shaded quads, boxes, tapered blocks, cylinders, cones and
// lumpy rocks, gathered into one interleaved buffer for the renderer. A placement (position, yaw,
// scale) can be set so the same shape code builds a palm here and another one there.
import { LIT_STRIDE } from './renderer.js';

/** The UV of a plain white texel in the atlas, for geometry with no picture on it. */
export const WHITE_UV = [0.02, 0.02];

export class MeshBuilder {
  constructor() {
    this.data = [];
    this.indices = [];
    this.count = 0;
    this.clearPlacement();
  }

  clearPlacement() {
    this.px = 0; this.py = 0; this.pz = 0;
    this.cos = 1; this.sin = 0; this.scale = 1;
    return this;
  }

  /** Every following shape is scaled, turned by `yaw` about the vertical and moved to (x, y, z). */
  place(x, y, z, yaw = 0, scale = 1) {
    this.px = x; this.py = y; this.pz = z;
    this.cos = Math.cos(yaw); this.sin = Math.sin(yaw); this.scale = scale;
    return this;
  }

  vertex(x, y, z, nx, ny, nz, color, glow, u, v) {
    const s = this.scale;
    const lx = x * s, ly = y * s, lz = z * s;
    const wx = lx * this.cos - lz * this.sin + this.px;
    const wz = lx * this.sin + lz * this.cos + this.pz;
    const rnx = nx * this.cos - nz * this.sin;
    const rnz = nx * this.sin + nz * this.cos;
    this.data.push(wx, ly + this.py, wz, rnx, ny, rnz, color[0], color[1], color[2], 1 - glow, u, v);
    return this.count++;
  }

  /** A flat quad p0 p1 p2 p3 (counter-clockwise or not: lighting is two-sided). */
  quad(p0, p1, p2, p3, color, glow = 0, uv = null) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const u0 = uv ? uv[0] : WHITE_UV[0], v0 = uv ? uv[1] : WHITE_UV[1];
    const u1 = uv ? uv[2] : WHITE_UV[0], v1 = uv ? uv[3] : WHITE_UV[1];
    const a = this.vertex(p0[0], p0[1], p0[2], nx, ny, nz, color, glow, u0, v1);
    const b = this.vertex(p1[0], p1[1], p1[2], nx, ny, nz, color, glow, u1, v1);
    const c = this.vertex(p2[0], p2[1], p2[2], nx, ny, nz, color, glow, u1, v0);
    const d = this.vertex(p3[0], p3[1], p3[2], nx, ny, nz, color, glow, u0, v0);
    this.indices.push(a, b, c, a, c, d);
  }

  tri(p0, p1, p2, color, glow = 0) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const a = this.vertex(p0[0], p0[1], p0[2], nx, ny, nz, color, glow, WHITE_UV[0], WHITE_UV[1]);
    const b = this.vertex(p1[0], p1[1], p1[2], nx, ny, nz, color, glow, WHITE_UV[0], WHITE_UV[1]);
    const c = this.vertex(p2[0], p2[1], p2[2], nx, ny, nz, color, glow, WHITE_UV[0], WHITE_UV[1]);
    this.indices.push(a, b, c);
  }

  /**
   * A six-sided block from its eight corners: bottom b0..b3 then top t0..t3, each ring going
   * (-x,-z) (+x,-z) (+x,+z) (-x,+z). `faces` may hold a colour per face to override `color`.
   */
  block(corners, color, glow = 0, faces = null) {
    const [b0, b1, b2, b3, t0, t1, t2, t3] = corners;
    const f = (k) => (faces && faces[k]) || color;
    this.quad(b0, b1, b2, b3, f('bottom'), glow);
    this.quad(t0, t1, t2, t3, f('top'), glow);
    this.quad(b0, b1, t1, t0, f('back'), glow);
    this.quad(b1, b2, t2, t1, f('right'), glow);
    this.quad(b2, b3, t3, t2, f('front'), glow);
    this.quad(b3, b0, t0, t3, f('left'), glow);
  }

  /** An axis-aligned box centred at (x, y, z) with full sizes (w, h, l) along x, y, z. */
  box(x, y, z, w, h, l, color, glow = 0, faces = null) {
    const hw = w / 2, hh = h / 2, hl = l / 2;
    this.block([
      [x - hw, y - hh, z - hl], [x + hw, y - hh, z - hl], [x + hw, y - hh, z + hl], [x - hw, y - hh, z + hl],
      [x - hw, y + hh, z - hl], [x + hw, y + hh, z - hl], [x + hw, y + hh, z + hl], [x - hw, y + hh, z + hl],
    ], color, glow, faces);
  }

  /**
   * A tapered block for car bodies and cabins: the bottom spans half-width `bw` and z from bz0 to
   * bz1 at height y0; the top spans half-width `tw` and z from tz0 to tz1 at height y1.
   */
  taper(y0, y1, bw, bz0, bz1, tw, tz0, tz1, color, glow = 0, faces = null) {
    this.block([
      [-bw, y0, bz0], [bw, y0, bz0], [bw, y0, bz1], [-bw, y0, bz1],
      [-tw, y1, tz0], [tw, y1, tz0], [tw, y1, tz1], [-tw, y1, tz1],
    ], color, glow, faces);
  }

  /** A cylinder around the vertical axis (or the x axis when `sideways`), with capped ends. */
  cylinder(x, y, z, radius, height, sides, color, glow = 0, sideways = false, topRadius = radius) {
    const ring = (r, h) => {
      const pts = [];
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const c = Math.cos(a) * r, s = Math.sin(a) * r;
        pts.push(sideways ? [x + h, y + c, z + s] : [x + c, y + h, z + s]);
      }
      return pts;
    };
    const lo = ring(radius, sideways ? -height / 2 : 0);
    const hi = ring(topRadius, sideways ? height / 2 : height);
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      this.quad(lo[i], lo[j], hi[j], hi[i], color, glow);
    }
    const c0 = sideways ? [x - height / 2, y, z] : [x, y, z];
    const c1 = sideways ? [x + height / 2, y, z] : [x, y + height, z];
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      this.tri(c0, lo[i], lo[j], color, glow);
      if (topRadius > 0) this.tri(c1, hi[j], hi[i], color, glow);
    }
  }

  cone(x, y, z, radius, height, sides, color, glow = 0) {
    const tip = [x, y + height, z];
    for (let i = 0; i < sides; i += 1) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const p0 = [x + Math.cos(a0) * radius, y, z + Math.sin(a0) * radius];
      const p1 = [x + Math.cos(a1) * radius, y, z + Math.sin(a1) * radius];
      this.tri(p0, p1, tip, color, glow);
    }
  }

  /** A faceted boulder: a ring-and-cap shape whose points are nudged by `random`. */
  rock(x, y, z, size, color, random) {
    const sides = 6;
    const mid = [];
    const top = [];
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2 + random() * 0.4;
      const r = size * (0.75 + random() * 0.45);
      mid.push([x + Math.cos(a) * r, y + size * (0.25 + random() * 0.3), z + Math.sin(a) * r]);
      const r2 = r * (0.45 + random() * 0.25);
      top.push([x + Math.cos(a) * r2, y + size * (0.8 + random() * 0.35), z + Math.sin(a) * r2]);
    }
    const peak = [x + (random() - 0.5) * size * 0.3, y + size * (1.05 + random() * 0.3), z + (random() - 0.5) * size * 0.3];
    const base = [x, y - size * 0.2, z];
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      const shade = 0.85 + random() * 0.25;
      const c = [color[0] * shade, color[1] * shade, color[2] * shade];
      this.tri(base, mid[i], mid[j], c);
      this.quad(mid[i], mid[j], top[j], top[i], c);
      this.tri(top[i], top[j], peak, c);
    }
  }

  /** A flat disc lying on the ground, for shadows and painted spots. */
  disc(x, y, z, radius, sides, color, glow = 0) {
    const centre = [x, y, z];
    for (let i = 0; i < sides; i += 1) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      this.tri(centre, [x + Math.cos(a0) * radius, y, z + Math.sin(a0) * radius], [x + Math.cos(a1) * radius, y, z + Math.sin(a1) * radius], color, glow);
    }
  }

  /** Upload to the GPU; the builder can be dropped afterwards. */
  build(renderer) {
    const vertices = new Float32Array(this.data);
    const indices = new Uint32Array(this.indices);
    return renderer.createMesh(vertices, indices);
  }
}

/** Number of floats per vertex, re-exported for code that walks builder data. */
export const STRIDE = LIT_STRIDE;
