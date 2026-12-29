// Shapes made of triangles, with the light painted into their colours once, while loading. In the game the card only has to put them on the screen.
import * as THREE from 'three'; import { clamp, hitBox, hyp } from './space.js';
export const rgb = (h) => { if (Array.isArray(h)) return h; const n = parseInt(h.length === 4 ? h.slice(1).replace(/./g, '$&$&') : h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const mix = (a, b, k) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }, dim = (a, k) => rgb(a).map((v) => v * k);
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.T = [{ x: 0, y: 0, z: 0, c: 1, s: 0 }]; }
  // everything drawn inside f stands at x y z and is turned by a
  at(x, y, z, a, f) { const t = this.t, c = Math.cos(a), s = Math.sin(a); this.T.push({ x: t.x + x * t.c + z * t.s, y: t.y + y, z: t.z - x * t.s + z * t.c, c: t.c * c - t.s * s, s: t.s * c + t.c * s }); f(this); this.T.pop(); return this; }
  get t() { return this.T[this.T.length - 1]; }
  v(x, y, z, nx, ny, nz, c, e, u = 0, w = 0) { const t = this.t; this.p.push(t.x + x * t.c + z * t.s, t.y + y, t.z - x * t.s + z * t.c); this.n.push(nx * t.c + nz * t.s, ny, -nx * t.s + nz * t.c); this.c.push(c[0], c[1], c[2], e); this.u.push(u, w); return this.p.length / 3 - 1; }
  // four corners against the clock, seen from outside. sub: cut into pieces of this size, so that light can change over the surface. uv: [u0, v0, u1, v1]
  quad(a, b, c, d, col, { e = 0, sub = 0, uv = null, low = null } = {}) {
    col = rgb(col); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const N = sub ? clamp(Math.ceil(Math.hypot(ux, uy, uz) / sub), 1, 24) : 1, M = sub ? clamp(Math.ceil(Math.hypot(vx, vy, vz) / sub), 1, 24) : 1, k = this.p.length / 3; low = low && rgb(low);
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const s = i / N, t = j / M, q = (m) => (a[m] * (1 - s) + b[m] * s) * (1 - t) + (d[m] * (1 - s) + c[m] * s) * t; this.v(q(0), q(1), q(2), nx, ny, nz, low ? mix(low, col, t) : col, e, uv ? uv[0] + (uv[2] - uv[0]) * s : 0, uv ? uv[1] + (uv[3] - uv[1]) * t : 0); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = k + j * (N + 1) + i; this.i.push(q, q + 1, q + N + 2, q, q + N + 2, q + N + 1); } return this;
  }
  // a box; y is its bottom. top: colour of the lid, t: how much narrower the lid is, no: sides that nobody sees (l r f b t u)
  box(x, y, z, w, h, d, col, { top = null, t = 1, tz = t, e = 0, sub = 0, no = 'u', a = 0, low = null } = {}) {
    return this.at(x, y, z, a, () => { const X = w / 2, Z = d / 2, x1 = X * t, z1 = Z * tz, o = { e, sub, low }; if (!no.includes('f')) this.quad([-X, 0, Z], [X, 0, Z], [x1, h, z1], [-x1, h, z1], col, o); if (!no.includes('b')) this.quad([X, 0, -Z], [-X, 0, -Z], [-x1, h, -z1], [x1, h, -z1], col, o); if (!no.includes('r')) this.quad([X, 0, Z], [X, 0, -Z], [x1, h, -z1], [x1, h, z1], col, o); if (!no.includes('l')) this.quad([-X, 0, -Z], [-X, 0, Z], [-x1, h, z1], [-x1, h, -z1], col, o); if (!no.includes('t')) this.quad([-x1, h, z1], [x1, h, z1], [x1, h, -z1], [-x1, h, -z1], top || col, { e, sub }); if (!no.includes('u')) this.quad([-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z], col, { e, sub }); });
  }
  // a post. ax: 'y' stands, 'x' or 'z' lies
  cyl(x, y, z, r, h, col, { n = 8, r2 = r, ax = 'y', e = 0, cap = true } = {}) {
    col = rgb(col); const f = (px, py, pz) => ax === 'y' ? [px, py, pz] : ax === 'x' ? [py, px, pz] : [px, pz, py], F = ax === 'y' ? 1 : -1, k = this.p.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), N = f(c, 0, s); this.v(...f(c * r, 0, s * r).map((v, m) => v + [x, y, z][m]), ...N, col, e); this.v(...f(c * r2, h, s * r2).map((v, m) => v + [x, y, z][m]), ...N, col, e); }
    for (let i = 0; i < n; i++) { const q = k + i * 2; if (F > 0) this.i.push(q, q + 1, q + 3, q, q + 3, q + 2); else this.i.push(q, q + 3, q + 1, q, q + 2, q + 3); } if (cap) for (const [H, R, sg] of [[h, r2, 1], [0, r, -1]]) { const N = f(0, sg, 0), m = this.v(...f(0, H, 0).map((v, j) => v + [x, y, z][j]), ...N, col, e); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; this.v(...f(Math.cos(a) * R, H, Math.sin(a) * R).map((v, j) => v + [x, y, z][j]), ...N, col, e); } for (let i = 0; i < n; i++) if (sg * F > 0) this.i.push(m, m + i + 2, m + i + 1); else this.i.push(m, m + i + 1, m + i + 2); } return this;
  }
  // a lumpy ball: crowns of trees, sacks, melons
  ball(x, y, z, r, col, { ry = r, n = 6, m = 4, jag = 0, seed = 1, e = 0, low = null } = {}) { col = rgb(col); const L = low ? rgb(low) : dim(col, .62), k = this.p.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const b = j / m * Math.PI, a = i / n * Math.PI * 2, w = 1 + jag * Math.sin((i % n) * 12.9 + j * 7.7 + seed * 3.1), s = Math.sin(b), nx = Math.cos(a) * s, ny = -Math.cos(b), nz = Math.sin(a) * s; this.v(x + nx * r * w, y + ny * ry * w, z + nz * r * w, nx, ny, nz, mix(L, col, j / m), e); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = k + j * (n + 1) + i; this.i.push(q, q + n + 1, q + n + 2, q, q + n + 2, q + 1); } return this; }
  // the light goes into the colours. e = 1: shines by itself
  bake(lit) { const { p, n, c } = this; for (let i = 0, k = 0; i < p.length; i += 3, k += 4) { const e = c[k + 3]; if (e >= 1) continue; const l = lit(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]); for (let m = 0; m < 3; m++) c[k + m] *= l[m] * (1 - e) + e; } return this; }
  done(uv = false) { const g = new THREE.BufferGeometry(), c = new Uint8Array(this.c.length); for (let i = 0; i < c.length; i++) c[i] = clamp(this.c[i] / 1.0) * 255; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n.map((v) => v * 127)), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g; }
}

// The light of a place: sky from above, ground from below, one sun or moon with shadows, and the lamps
export const MOOD = {
  dusk: { sun: [-.78, .40, .48], sunc: [1.02, .58, .30], up: [.50, .47, .66], down: [.34, .27, .30], fog: [.70, .47, .43], far: 118, top: [.17, .20, .40], mid: [.62, .40, .47], low: [1.0, .66, .38], hill: [.27, .23, .36], lamp: 1, star: .25 },
  night: { sun: [.45, .74, -.5], sunc: [.20, .25, .38], up: [.21, .25, .40], down: [.12, .12, .17], fog: [.085, .105, .19], far: 88, top: [.02, .03, .09], mid: [.06, .08, .18], low: [.20, .17, .26], hill: [.04, .05, .11], lamp: 1.9, star: 1 },
  inside: { sun: [.2, 1, .1], sunc: [0, 0, 0], up: [.42, .45, .52], down: [.52, .54, .60], fog: [.075, .10, .15], far: 100, top: [.02, .03, .08], mid: [.06, .08, .17], low: [.24, .18, .25], hill: [.05, .06, .12], lamp: 1.35, star: .8 },
};
export function lightOf(map, lamps) {
  const M = MOOD[map.sky], l = Math.hypot(...M.sun), S = M.sun.map((v) => v / l), W = map.solids.filter((b) => !b.thin && b.h > .6 && b.k !== 'lamp'), roof = !!map.roof;
  for (const o of map.props) if (o.k === 'tree') W.push({ x: o.x, z: o.z, hw: 1.3, hd: 1.3, y: 2.6, h: 2.3, c: 1, s: 0 });
  const shade = (x, y, z) => { for (const b of W) if (hitBox(b, x, y, z, S[0], S[1], S[2]) < 60) return 0; return 1; }, sunny = M.sunc[0] > 0;
  return (x, y, z, nx, ny, nz) => {
    const h = ny * .5 + .5, o = ny > .6 && y < .3 ? 1 : .72 + .28 * clamp(y / 1.6), L = [0, 1, 2].map((m) => (M.down[m] + (M.up[m] - M.down[m]) * h) * o), d = nx * S[0] + ny * S[1] + nz * S[2]; if (sunny && d > 0) { const s = d * shade(x + nx * .06, Math.max(y, .02) + ny * .06, z + nz * .06); for (let m = 0; m < 3; m++) L[m] += M.sunc[m] * s; }
    for (const q of lamps) { const dx = q.x - x, dy = q.y - y, dz = q.z - z, r = Math.sqrt(dx * dx + dy * dy + dz * dz); if (r > q.r) continue; const k = 1 - r / q.r, w = (roof ? .45 + .55 * clamp((nx * dx + ny * dy + nz * dz) / (r || 1)) : clamp(.25 + .75 * (nx * dx + ny * dy + nz * dz) / (r || 1))) * k * k * q.p; L[0] += q.c[0] * w; L[1] += q.c[1] * w; L[2] += q.c[2] * w; } for (let m = 0; m < 3; m++) if (L[m] > .85) L[m] = .85 + (1 - Math.exp(-(L[m] - .85) * 1.6)) * .55; return L;
  };
}
export { hyp };
