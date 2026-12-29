// Numbers of the space: things one cannot walk through, rays, the way around corners.
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
export const near = (a, b) => { a = (b - a) % TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; }; // the short way from one angle to another
export const turn = (a, b, k) => a + near(a, b) * k, hyp = (x, z) => Math.sqrt(x * x + z * z);
export const seeded = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// a box on the ground: middle x z, width w, depth d, height h, turned by a. y: the bottom, when it hangs. thin: bullets and eyes go through (a net, glass)
export const solid = (x, z, w, d, h, a = 0, o = {}) => ({ x, z, w, d, h, a, hw: w / 2, hd: d / 2, c: Math.cos(a), s: Math.sin(a), y: 0, ...o });
const loc = (b, x, z) => { x -= b.x; z -= b.z; return [x * b.c - z * b.s, x * b.s + z * b.c]; };
// moves a circle out of a box; true when it touched
export function shove(b, p, r) {
  const dx = p.x - b.x, dz = p.z - b.z, x = dx * b.c - dz * b.s, z = dx * b.s + dz * b.c, qx = clamp(x, -b.hw, b.hw), qz = clamp(z, -b.hd, b.hd); let ux = x - qx, uz = z - qz, d2 = ux * ux + uz * uz, nx, nz; if (d2 >= r * r) return false;
  if (d2 > 1e-9) { const d = Math.sqrt(d2), k = r / d; nx = qx + ux * k; nz = qz + uz * k; } else { const l = [b.hw - x, b.hw + x, b.hd - z, b.hd + z], i = l.indexOf(Math.min(...l)); nx = i === 0 ? b.hw + r : i === 1 ? -b.hw - r : x; nz = i === 2 ? b.hd + r : i === 3 ? -b.hd - r : z; }
  p.x = b.x + nx * b.c + nz * b.s; p.z = b.z - nx * b.s + nz * b.c; return true;
}
// how far along a ray a box begins; Infinity: never
export function hitBox(b, ox, oy, oz, dx, dy, dz) {
  const x = ox - b.x, z = oz - b.z, lx = x * b.c - z * b.s, lz = x * b.s + z * b.c, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c; let a = 0, e = Infinity, t, u;
  if (vx < 1e-9 && vx > -1e-9) { if (lx < -b.hw || lx > b.hw) return Infinity; } else { t = (-b.hw - lx) / vx; u = (b.hw - lx) / vx; if (t > u) { const q = t; t = u; u = q; } if (t > a) a = t; if (u < e) e = u; if (a > e) return Infinity; }
  if (vz < 1e-9 && vz > -1e-9) { if (lz < -b.hd || lz > b.hd) return Infinity; } else { t = (-b.hd - lz) / vz; u = (b.hd - lz) / vz; if (t > u) { const q = t; t = u; u = q; } if (t > a) a = t; if (u < e) e = u; if (a > e) return Infinity; }
  if (dy < 1e-9 && dy > -1e-9) { if (oy < b.y || oy > b.y + b.h) return Infinity; } else { t = (b.y - oy) / dy; u = (b.y + b.h - oy) / dy; if (t > u) { const q = t; t = u; u = q; } if (t > a) a = t; if (u < e) e = u; if (a > e) return Infinity; }
  return a;
}

export const CELL = .6;
export class Space {
  // half: the ground goes from -half[0] to half[0] and from -half[1] to half[1]
  constructor(half, solids) {
    this.half = half; this.solids = solids; this.walls = solids.filter((b) => !b.thin); const W = this.W = Math.ceil(half[0] * 2 / CELL), H = this.H = Math.ceil(half[1] * 2 / CELL); this.block = new Uint8Array(W * H); this.B = Array.from({ length: Math.ceil(half[0] / 2) * Math.ceil(half[1] / 2) }, () => []); this.bw = Math.ceil(half[0] / 2);
    for (const b of solids) { if (b.y > 1.8) continue; const R = hyp(b.hw, b.hd) + 1, i0 = this.bx(b.x - R), i1 = this.bx(b.x + R), j0 = this.bz(b.z - R), j1 = this.bz(b.z + R); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.B[j * this.bw + i].push(b); }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = { x: this.x(i), z: this.z(j) }; if (this.at(p.x, p.z).some((b) => shove(b, { ...p }, .3)) || Math.abs(p.x) > half[0] - .3 || Math.abs(p.z) > half[1] - .3) this.block[j * W + i] = 1; }
  }
  bx(x) { return clamp((x + this.half[0]) / 4 | 0, 0, this.bw - 1); } bz(z) { return clamp((z + this.half[1]) / 4 | 0, 0, this.B.length / this.bw - 1); } at(x, z) { return this.B[this.bz(z) * this.bw + this.bx(x)]; }
  x(i) { return (i + .5) * CELL - this.half[0]; } z(j) { return (j + .5) * CELL - this.half[1]; } i(x) { return clamp((x + this.half[0]) / CELL | 0, 0, this.W - 1); } j(z) { return clamp((z + this.half[1]) / CELL | 0, 0, this.H - 1); } cell(x, z) { return this.j(z) * this.W + this.i(x); }
  // keeps a circle out of everything and on the ground; true when something was in the way
  keep(p, r) { let t = false; for (let n = 0; n < 2; n++) for (const b of this.at(p.x, p.z)) if (shove(b, p, r)) t = true; const [a, c] = this.half, x = clamp(p.x, r - a, a - r), z = clamp(p.z, r - c, c - r); if (x !== p.x || z !== p.z) { p.x = x; p.z = z; t = true; } return t; }
  // the first wall or the ground on a ray
  ray(ox, oy, oz, dx, dy, dz, max = 200) { let t = max, what = null; if (dy < -1e-6) { const g = -oy / dy; if (g < t) { t = g; what = 'ground'; } } for (const b of this.walls) { const q = hitBox(b, ox, oy, oz, dx, dy, dz); if (q < t) { t = q; what = b; } } return { t, what }; }
  // can a bullet fly from one point to the other
  free(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az; for (const b of this.walls) if (hitBox(b, ax, ay, az, dx, dy, dz) < 1) return false; return true; }
  // can one walk straight there
  walk(ax, az, bx, bz) { const d = hyp(bx - ax, bz - az), n = Math.ceil(d / (CELL * .7)); for (let k = 1; k < n; k++) if (this.block[this.cell(lerp(ax, bx, k / n), lerp(az, bz, k / n))]) return false; return true; }
  // the nearest free place
  spot(x, z) { let i = this.i(x), j = this.j(z); if (!this.block[j * this.W + i]) return { x, z }; for (let r = 1; r < 30; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < this.W && v < this.H && !this.block[v * this.W + u]) return { x: this.x(u), z: this.z(v) }; } return { x, z }; }
}

// How far every cell is from one place: everybody who goes there only walks downhill.
const SX = [1, -1, 0, 0, 1, 1, -1, -1], SZ = [0, 0, 1, -1, 1, -1, 1, -1];
export class Field {
  constructor(sp) { this.sp = sp; this.d = new Uint16Array(sp.W * sp.H); this.Q = Array.from({ length: 16 }, () => []); this.c = -1; }
  aim(x, z) {
    const sp = this.sp, { W, H, block } = sp, s = sp.spot(x, z), c = sp.cell(s.x, s.z); if (c === this.c) return this; this.c = c; const d = this.d.fill(65535), Q = this.Q; for (const q of Q) q.length = 0; d[c] = 0; Q[0].push(c); let left = 1;
    for (let t = 0; left > 0; t++) { const q = Q[t & 15]; left -= q.length; for (let n = 0; n < q.length; n++) { const k = q[n]; if (d[k] !== t) continue; const i = k % W, j = k / W | 0; for (let s = 0; s < 8; s++) { const a = SX[s], b = SZ[s], w = s < 4 ? 10 : 14, u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= H) continue; const m = v * W + u; if (block[m] || (a && b && (block[j * W + u] || block[v * W + i]))) continue; const e = t + w; if (e < d[m]) { d[m] = e; Q[e & 15].push(m); left++; } } } q.length = 0; } return this;
  }
  far(x, z) { return this.d[this.sp.cell(x, z)] / 10 * CELL; }
  // the direction downhill from here
  way(x, z) {
    const sp = this.sp, { W, H } = sp, i = sp.i(x), j = sp.j(z), D = this.d; let best = D[j * W + i], bi = i, bj = j; for (let v = Math.max(0, j - 1); v <= Math.min(H - 1, j + 1); v++) for (let u = Math.max(0, i - 1); u <= Math.min(W - 1, i + 1); u++) { const e = D[v * W + u]; if (e < best && !(u !== i && v !== j && (D[j * W + u] === 65535 || D[v * W + i] === 65535))) { best = e; bi = u; bj = v; } }
    if (bi === i && bj === j) return null; const dx = sp.x(bi) - x, dz = sp.z(bj) - z, l = hyp(dx, dz) || 1; return [dx / l, dz / l];
  }
}

// a bullet against people-shaped things: body as a post, head as a ball. Returns { t, head } or null
export function hitFoe(z, r, sc, ox, oy, oz, dx, dy, dz) {
  const h = dx * dx + dz * dz; if (h < 1e-6) return null; const ex = z.x - ox, ez = z.z - oz, t = (ex * dx + ez * dz) / h; if (t < 0) return null; const px = ex - dx * t, pz = ez - dz * t, q = px * px + pz * pz, R = r * 1.08; if (q > R * R) return null; const T = Math.max(0, t - Math.sqrt((R * R - q) / h) * .6), y = oy + dy * t, top = 1.78 * sc; if (y > top || y < 0) return null; const hr = .27 * sc; if (y > 1.32 * sc) return q < hr * hr ? { t: T, head: true } : null; return { t: T, head: false };
}
