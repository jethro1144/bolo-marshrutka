// My own person: walks at once on my page and counts its own bullets. The results go to the rules (alone and for the host: directly, for a guest: over the net).
import { GUNS, coolOf, magOf, reloadOf } from './data.js'; import { clamp, hitFoe, hyp, near, solid, shove } from './space.js'; import { walk } from './walk.js';
export const REACH = 22;
export class Me {
  constructor(M, id, view, on = () => {}) { this.M = M; this.id = id; this.view = view; this.on = on; const p = this.p; this.yaw = p.yaw; this.pitch = -.06; this.cool = 0; this.mag = magOf(p); this.rel = 0; this.bloom = 0; this.back = 0; this.hot = []; this.nth = 0; this.boltAt = 0; this.kc = 0; this.shots = this.met = 0; this.aim = false; this.nad = null; this.was = {}; this.touch = false; this.auto = false; }
  get p() { return this.M.who(this.id); }
  turn(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy, -1.25, 1.1); }
  get spread() { const G = GUNS[this.p.gun], a = this.view.c.aim; return (G.spr[0] + (G.spr[1] - G.spr[0]) * a) * (1 + this.bloom * .9) * (this.p.mv > 3 ? 1.25 : 1); }
  reload() { const p = this.p; if (!this.rel && this.mag < magOf(p) && !p.st) { this.rel = this.relT = reloadOf(p); this.on({ k: 'reload', t: this.rel }); } }
  // I: { x: right, z: forward, run, aim, fire, roll, melee, q, e, nade, reload, use }
  step(dt, I) {
    const p = this.p, M = this.M, w = this.was; if (!p) return; const hit = (k) => I[k] && !w[k], up = p.st === 0, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.cool -= dt; this.kc -= dt; this.bloom = Math.max(0, this.bloom - dt * 3.2); if (this.back > 0 && !(I.fire && this.mag > 0)) { const k = Math.min(this.back, dt * .22); this.back -= k; this.pitch -= k; }
    if (this.rel > 0 && (this.rel -= dt) <= 0) { this.rel = 0; this.mag = magOf(p); this.on({ k: 'loaded' }); } if (this.mag > magOf(p)) this.mag = magOf(p); this.hot = this.hot.filter((t) => t > M.time); if (this.touch && up) I = this.help(I, dt);
    this.aim = !!I.aim && up && !p.roll; const busy = I.fire || this.aim || this.nad || this.kc > .1, l = hyp(I.x, I.z), dir = { x: s * I.z - c * I.x, z: c * I.z + s * I.x, run: I.run && !busy && I.z > -.3, aim: this.aim || I.fire && up, roll: hit('roll') }; if (p.st < 2) { walk(p, dir, dt, M.map.space); this.van(p); if (dir.roll && p.rollC > 1.1) this.on({ k: 'roll' }); }
    const face = (p.run || p.roll) && l > .1 ? Math.atan2(p.vx, p.vz) : this.yaw; p.yaw += near(p.yaw, face) * (p.run || p.roll ? Math.min(1, dt * 12) : Math.min(1, dt * 30)); p.pitch = p.run ? 0 : this.pitch; p.aim = this.aim; p.use = !!I.use; p.fire = false;
    if (up) {
      const G = GUNS[p.gun]; if (hit('reload')) this.reload(); if (hit('melee') && this.kc <= 0) { this.kc = .55; p.yaw = this.yaw; M.melee(p); this.on({ k: 'swing' }); } if (hit('q')) { p.yaw = this.yaw; if ((p.qAt || 0) <= M.time) { M.skill(p); } else this.on({ k: 'wait' }); } if (hit('e')) { p.yaw = this.yaw; if (p.ult >= 100) M.ulti(p); else this.on({ k: 'wait' }); }
      if (I.nade && p.nades > 0) this.nad = this.where(); else if (this.nad) { const n = this.nad; this.nad = null; if (!I.nadeOff) { const d = hyp(n.x - p.x, n.z - p.z); M.nade(p, p.x + s * .4, 1.6, p.z + c * .4, n.x, n.z, clamp(.42 + d / 24, .5, 1.35)); this.on({ k: 'throw' }); } } if (hit('nade') && p.nades <= 0) this.on({ k: 'wait' });
      if (I.fire && !p.roll && this.kc <= .1 && !this.nad) { p.fire = true; if (this.rel) p.fire = false; else if (this.mag <= 0) { p.fire = false; this.reload(); } else if (this.cool <= 0) { p.yaw = this.yaw; p.pitch = this.pitch; this.cool = 60 / G.rpm; this.shoot(p, G); } }
    } else { this.nad = null; if (hit('e') && p.ult >= 100 && p.hero === 'nana') M.ulti(p); } this.was = { ...I };
  }
  // one does not walk through the minibus when it stands
  van(p) { const S = this.M.S, v = this.M.map.van; if (S.van.s === 'stay' || S.van.s === 'come' && S.van.t < .4) shove(this.vb ||= solid(v.at[0], v.at[1], 2.15, 6, 2.6, v.at[2]), p, .36); }
  // from the eye through the middle of the screen, but only from where I stand: what is behind me is not in the way
  eye() { const c = this.view.c, p = this.p, s = Math.sin(this.yaw), k = Math.cos(this.yaw), cp = Math.cos(this.pitch), y = Math.sin(this.pitch), v = [s * cp, y, k * cp], t = Math.max(0, (p.x - c.x) * v[0] + (1.45 - c.y) * v[1] + (p.z - c.z) * v[2]) + .25; return { o: [c.x + v[0] * t, c.y + v[1] * t, c.z + v[2] * t], v, r: [-k, 0, s], u: [-s * y, cp, -k * y] }; }
  // the first zombies on a line, in order
  line(o, d, n, max) { const L = []; for (const z of this.M.Z) { if (z.gone || z.age < .3) continue; const h = hitFoe(z, z.r, z.sc, o[0], o[1], o[2], d[0], d[1], d[2]); if (h && h.t < max) L.push({ z, ...h }); } return L.sort((a, b) => a.t - b.t).slice(0, n); }
  shoot(p, G) {
    const { M } = this, { o, v, r, u } = this.eye(), sp = this.spread, R = Math.random, all = new Map(), pts = [], C = p.c; this.mag--; this.shots++; this.nth++; this.bloom = Math.min(1.6, this.bloom + (G.auto ? .22 : .8)); const kick = G.kick * (this.view.c.aim > .5 ? .72 : 1); this.pitch = Math.min(1.1, this.pitch + kick); this.back += kick * .62; this.yaw += (R() - .5) * kick * .8; const fire = C.fire && this.nth % 6 === 0, bolt = C.bolt && M.time >= this.boltAt;
    for (let i = 0; i < (G.pel || 1); i++) {
      const q = sp * Math.sqrt(R()), a = R() * 6.283, x = Math.cos(a) * q, y = Math.sin(a) * q, d = [v[0] + r[0] * x + u[0] * y, v[1] + u[1] * y, v[2] + r[2] * x + u[2] * y], l = Math.hypot(...d); d[0] /= l; d[1] /= l; d[2] /= l; const w = M.map.space.ray(...o, ...d, 95), L = this.line(o, d, G.pierce || 1, w.t); const e = L.length && !(G.pierce && L.length < G.pierce) ? L[L.length - 1].t : w.t; pts.push({ x: o[0] + d[0] * e, y: o[1] + d[1] * e, z: o[2] + d[2] * e, w: L.length && e === L[L.length - 1].t ? 'foe' : w.what ? 'wall' : '', head: L[0]?.head, fire }); if (G.pierce) for (const h of L) if (h.t !== e) this.view.goo(o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t, 4, h.head);
      for (const h of L) { const z = h.z, far = h.t > G.far ? Math.max(.35, 1 - (h.t - G.far) / G.far * .8) : 1, end = C.end && z.hp < z.max / 3 ? 1 + .6 * C.end : 1, dmg = G.dmg * far * (h.head ? 2 + .4 * (C.head || 0) : 1) * (1 + .12 * (C.dmg || 0)) * (1 + Math.min(.4, .04 * this.hot.length) * (C.hot || 0)) * end, k = z.id * 2 + (h.head ? 1 : 0), m = all.get(k) || { z, d: 0, head: h.head }; m.d += dmg; all.set(k, m); }
    }
    const L = []; let first = true; for (const m of all.values()) { let f = (m.head ? 1 : 0) | (fire ? 2 : 0) | (m.head && C.ice ? 4 : 0) | (G.push ? 16 : 0); if (bolt && first) { f |= 8; this.boltAt = M.time + 6; } first = false; L.push([m.z.id, Math.round(m.d * 10) / 10, f]); const pot = m.head && m.z.pot > 0; if (pot) this.on({ k: 'clang' }); else this.view.struck(m.z, m.d, m.head); this.on({ k: 'hit', head: m.head && !pot, pot }); } if (L.length) this.met++; this.view.shot(p, pts, true); this.on({ k: 'shot' }); if (L.length) M.hits(p, L);
  }
  // where a grenade would land
  where() { const { o, v } = this.eye(), p = this.p, w = this.M.map.space.ray(...o, ...v, 60), z = this.line(o, v, 1, w.t)[0]; let t = z ? z.t : w.t, x = o[0] + v[0] * t, y = o[2] + v[2] * t; if (!z && w.what && w.what !== 'ground') { x -= v[0] * .5; y -= v[2] * .5; } const d = hyp(x - p.x, y - p.z), k = d > REACH ? REACH / d : 1; return { x: p.x + (x - p.x) * k, z: p.z + (y - p.z) * k }; }
  // for fingers: the sight is drawn a little to a zombie near it, and the gun shoots by itself when one is in it
  help(I, dt) {
    const { o } = this.eye(), G = GUNS[this.p.gun], R = G.far * 1.5; let b = null, e = .16; for (const z of this.M.Z) { if (z.gone || z.age < .8) continue; const dx = z.x - o[0], dz = z.z - o[2], d = hyp(dx, dz); if (d > R || d < .4) continue; const ty = (z.pot > 0 ? .95 : 1.2) * z.sc, ax = near(this.yaw, Math.atan2(dx, dz)), ay = Math.atan2(ty - o[1], d) - this.pitch, w = z.r / d, a = Math.hypot(Math.max(0, Math.abs(ax) - w * .5), Math.max(0, Math.abs(ay) - .5 * z.sc / d)); if (a < e && this.M.map.space.free(o[0], o[1], o[2], z.x, ty, z.z)) { e = a; b = { ax, ay, w, d, a }; } }
    if (!b) return I; const k = Math.min(1, dt * (I.aim ? 5.5 : 3.6)); this.yaw += clamp(b.ax, -.12, .12) * k; if (Math.abs(b.ay) > .3 / b.d) this.pitch += clamp(b.ay, -.1, .1) * k; return this.auto && b.a < Math.max(.012, this.spread * .7) && !I.run ? { ...I, fire: true } : I;
  }
  // events of the rules that concern me
  event(e) { if (e.k === 'die' && e.by === this.id) this.hot.push(this.M.time + 5); if (e.k === 'knock' && e.p === this.id) { const p = this.p; p.kx = e.x; p.kz = e.z; } if (e.k === 'up' && e.p === this.id) { this.mag = magOf(this.p); this.rel = 0; if (e.x !== undefined) { this.p.x = e.x; this.p.z = e.z; } } }
}
export { coolOf };
