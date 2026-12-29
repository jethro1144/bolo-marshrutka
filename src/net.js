// The game of several people. The page of the host runs the rules, the pages of the guests show what it tells them.
// Fast bytes (may get lost): where everybody is. Text (sure and in order): events, cards, the course of the game.
import { CARDS, FOES, FOE_IDS, GUNS, HEROES, DIFF, coolOf } from './data.js'; import { BOT_GUN, Bot } from './bot.js'; import { MAPS, openMap } from './maps.js'; import { Sim, player } from './sim.js'; import { clamp, near } from './space.js';
export const VER = 1, FULL = 4, RATE = 1 / 13, LATE = .11, QUIET = 12; // seconds without a word: gone
const HERO = Object.keys(HEROES), GUN = Object.keys(GUNS), num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : 0;
export const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
export const cleanMan = (o) => ({ name: cleanName(o?.name) || 'სტუმარი', hero: HERO.includes(o?.hero) ? o.hero : 'gia', gun: GUN.includes(o?.gun) ? o.gun : 'artsivi' });
export const cleanSet = (o) => ({ map: Object.hasOwn(MAPS, o?.map) ? o.map : 'uban', diff: Object.hasOwn(DIFF, o?.diff) ? o.diff : 'norm', endless: !!o?.endless, bots: num(o?.bots | 0, 0, 3) });

// the clock of the other page: the quickest messages show it best
export class Clock { sync(t, now) { const d = t - now; if (this.off === undefined || Math.abs(d - this.off) > .5) this.off = d; else this.off += (d - this.off) * (d > this.off ? .25 : .015); } at(now) { return now + (this.off || 0); } }
// a way made of the last places somebody was heard from; at(): where it was a moment ago, so that nothing jumps
export class Way {
  constructor() { this.b = []; } add(t, x, z, yaw, pitch = 0) { const b = this.b, l = b[b.length - 1]; if (l && t <= l.t) return; if (l && Math.abs(x - l.x) + Math.abs(z - l.z) > 6) b.length = 0; b.push({ t, x, z, yaw, pitch }); if (b.length > 6) b.shift(); }
  at(o, t) { const b = this.b, n = b.length; if (!n) return; let i = n - 1; while (i > 0 && b[i - 1].t > t) i--; const q = b[i], p = b[i - 1]; if (!p || t >= q.t) { const l = b[n - 1], m = b[n - 2], k = m ? clamp((t - l.t) / (l.t - m.t), 0, 1.2) : 0; o.x = l.x + (m ? (l.x - m.x) * k : 0); o.z = l.z + (m ? (l.z - m.z) * k : 0); o.yaw = l.yaw; o.pitch = l.pitch; return; } const k = clamp((t - p.t) / (q.t - p.t)); o.x = p.x + (q.x - p.x) * k; o.z = p.z + (q.z - p.z) * k; o.yaw = p.yaw + near(p.yaw, q.yaw) * k; o.pitch = p.pitch + (q.pitch - p.pitch) * k; }
}

// ---- bytes
const A8 = 256 / (Math.PI * 2), a8 = (a) => Math.round(a * A8) & 255, r8 = (v) => v / A8, fl = (p) => p.st | (p.roll ? 4 : 0) | (p.run ? 8 : 0) | (p.aim ? 16 : 0) | (p.fire ? 32 : 0) | (p.use ? 64 : 0);
export const atkOf = (z) => z.at > 0 ? 1 - z.at / z.F.wind : z.act ? z.act.t < 0 ? .62 * clamp(1.2 + z.act.t) : z.act.k === 'spin' ? .5 : .9 : 0;
export function packAll(sim) {
  const P = sim.P, Z = sim.Z.slice(0, 60), d = new DataView(new ArrayBuffer(12 + P.length * 18 + Z.length * 13)); let o = 0; const u1 = (v) => { d.setUint8(o, clamp(Math.round(v), 0, 255)); o++; }, u2 = (v) => { d.setUint16(o, clamp(Math.round(v), 0, 65535)); o += 2; }, i2 = (v) => { d.setInt16(o, clamp(Math.round(v), -32768, 32767)); o += 2; };
  u1(1); d.setFloat32(o, sim.time); o += 4; u2(sim.S.t * 10); u1(sim.S.prog * 255); u2(Math.max(0, sim.S.van.t) * 10); u1(P.length); u1(Z.length);
  for (const p of P) { u1(p.id); i2(p.x * 100); i2(p.z * 100); u1(a8(p.yaw)); d.setInt8(o, clamp(Math.round(p.pitch * 80), -127, 127)); o++; u1(p.mv * 20); u1(fl(p)); u2(p.hp * 10); u2(p.max); u1(p.bleed * 8); u1(p.rev * 255); u1(p.ult * 2.55); u1(p.nades); u1(p.carry); }
  for (const z of Z) { u2(z.id); u1(z.F.i | (z.elite ? 16 : 0)); i2(z.x * 100); i2(z.z * 100); u1(a8(z.yaw)); u1(z.mv * 15); u1((z.ice > 0 ? 1 : 0) | (z.burn > 0 ? 2 : 0) | (z.slow > 0 ? 4 : 0) | (z.stun > 0 ? 8 : 0) | (z.pot > 0 ? 16 : 0) | (z.act?.k === 'spin' && z.act.t > 0 ? 32 : 0)); u1(atkOf(z) * 255); u1(Math.ceil(clamp(z.hp / z.max) * 255)); u1(Math.min(z.age, 1) * 255); } return d.buffer;
}
export function readAll(b) {
  const d = new DataView(b); let o = 1; const u1 = () => d.getUint8(o++), u2 = () => { o += 2; return d.getUint16(o - 2); }, i2 = () => { o += 2; return d.getInt16(o - 2); }; const r = { time: d.getFloat32(1), P: [], Z: [] }; o = 5; r.t = u2() / 10; r.prog = u1() / 255; r.van = u2() / 10; const n = u1(), m = u1();
  for (let i = 0; i < n; i++) { const p = { id: u1(), x: i2() / 100, z: i2() / 100, yaw: r8(u1()) }; p.pitch = d.getInt8(o++) / 80; p.mv = u1() / 20; p.f = u1(); p.hp = u2() / 10; p.max = u2(); p.bleed = u1() / 8; p.rev = u1() / 255; p.ult = u1() / 2.55; p.nades = u1(); p.carry = u1(); r.P.push(p); }
  for (let i = 0; i < m; i++) { const z = { id: u2() }, w = u1(); z.w = w & 15; z.elite = !!(w & 16); z.x = i2() / 100; z.z = i2() / 100; z.yaw = r8(u1()); z.mv = u1() / 15; z.f = u1(); z.atk = u1() / 255; z.hp = u1() / 255; z.age = u1() / 255; r.Z.push(z); } return r;
}
export function packMe(p, t) { const d = new DataView(new ArrayBuffer(13)); d.setUint8(0, 2); d.setFloat32(1, t); d.setInt16(5, p.x * 100); d.setInt16(7, p.z * 100); d.setUint8(9, a8(p.yaw)); d.setInt8(10, clamp(Math.round(p.pitch * 80), -127, 127)); d.setUint8(11, Math.min(255, p.mv * 20)); d.setUint8(12, fl(p)); return d.buffer; }
export const readMe = (b) => { const d = new DataView(b); return { t: d.getFloat32(1), x: d.getInt16(5) / 100, z: d.getInt16(7) / 100, yaw: r8(d.getUint8(9)), pitch: d.getInt8(10) / 80, mv: d.getUint8(11) / 20, f: d.getUint8(12) }; };
const flags = (p, f) => { p.roll = !!(f & 4); p.run = !!(f & 8); p.aim = !!(f & 16); p.fire = !!(f & 32); p.use = !!(f & 64); };
const CARD = (p) => ({ id: p.id, name: p.name, hero: p.hero, gun: p.gun, bot: p.bot ? 1 : 0, st: p.st, c: p.c, self: p.self, kills: p.kills, dmg: Math.round(p.dmg), heads: p.heads, revs: p.revs, downs: p.downs });
const BOTS = ['nana', 'vazha', 'zaza', 'lia', 'gia', 'daro'];

// ---- alone, or the page the others are connected to. M (the state) is the rules themselves
export class Host {
  // on: event(e), people(), go(), over()
  constructor({ me, set, on = {}, link = null, now = () => performance.now() / 1000 }) { this.isHost = true; this.now = now; this.on = on; this.link = link; this.set = cleanSet(set); this.L = [{ id: 1, ...cleanMan(me) }]; this.G = new Map(); this.out = []; this.acc = 0; this.play = false; this.id = 1; if (link) Object.assign(link.on, { join: () => {}, leave: (n) => this.left(n), text: (n, o) => this.text(n, o), data: (n, b) => { try { this.data(n, b); } catch { /* broken bytes */ } } }); }
  // the lobby
  change(o) { Object.assign(this.L[0], cleanMan({ ...this.L[0], ...o })); this.tell(); } setup(o) { this.set = cleanSet({ ...this.set, ...o }); this.tell(); }
  tell() { for (const [n, g] of this.G) this.link?.text(n, { k: 'lobby', me: g.id, L: this.L, set: this.set, play: this.play }); this.on.people?.(); }
  all(o) { if (this.link) for (const n of this.G.keys()) this.link.text(n, o); }
  left(n) { const g = this.G.get(n); if (!g) return; this.G.delete(n); this.L = this.L.filter((p) => p.id !== g.id); if (this.M && this.play) { this.M.drop(g.id); this.fill(); } this.tell(); }
  text(n, o) {
    const g = this.G.get(n); if (o.k === 'hi') { if (g) return; if (o.v !== VER) { this.link.text(n, { k: 'no', why: 'old' }); return this.link.drop(n); } if (this.L.length >= FULL) { this.link.text(n, { k: 'no', why: 'full' }); return this.link.drop(n); } const p = { id: n + 1, ...cleanMan(o) }; this.L.push(p); this.G.set(n, { id: p.id, way: new Way(), clock: new Clock() }); if (this.play && this.M && !this.M.over) { this.M.solo = false; this.M.paused = false; this.trim(); this.M.add(p); this.start(n); } this.tell(); return; }
    if (!g) return; const p = this.M?.who(g.id); if (o.k === 'me') { const q = this.L.find((x) => x.id === g.id); Object.assign(q, cleanMan({ ...q, hero: o.hero, gun: o.gun })); this.tell(); return; } if (!p || !this.play) return; const N = (v) => Number.isFinite(v);
    if (o.k === 'h' && Array.isArray(o.L)) this.M.hits(p, o.L.filter((h) => Array.isArray(h) && N(h[0]) && N(h[1]) && N(h[2]))); else if (o.k === 'v') this.M.melee(p); else if (o.k === 'q') this.M.skill(p); else if (o.k === 'e') this.M.ulti(p); else if (o.k === 'c') this.M.pick(p, o.w | 0); else if (o.k === 'n' && [o.x, o.y, o.z, o.tx, o.tz, o.f].every(N)) this.M.nade(p, o.x, num(o.y, 0, 3), o.z, o.tx, o.tz, o.f);
  }
  data(n, b) { const g = this.G.get(n), p = g && this.M?.who(g.id); if (!p || b.byteLength !== 13) return; const q = readMe(b), now = this.now(); g.seen = now; g.clock.sync(q.t, now); const w = g.way.b[g.way.b.length - 1]; if (w && q.t > w.t) { const d = Math.max(.02, q.t - w.t); p.vx = clamp((q.x - w.x) / d, -9, 9); p.vz = clamp((q.z - w.z) / d, -9, 9); } const [hx, hz] = this.M.map.half; g.way.add(q.t, clamp(q.x, -hx, hx), clamp(q.z, -hz, hz), q.yaw, q.pitch); p.mv = q.mv; flags(p, q.f); }
  // the game itself
  begin() {
    const map = this.map = openMap(this.set.map); this.play = true; this.ended = false; this.out = []; this.M = new Sim({ map, diff: this.set.diff, endless: this.set.endless, on: (e) => this.event(e) }); this.M.solo = this.G.size === 0; this.bots = []; for (const p of this.L) this.M.add({ id: p.id, name: p.name, hero: p.hero, gun: p.gun }); for (const g of this.G.values()) { g.way = new Way(); g.seen = undefined; } this.fill(); for (const n of this.G.keys()) this.start(n); this.tell(); return this;
  }
  start(n) { const g = this.G.get(n); this.link.text(n, { k: 'go', me: g.id, set: this.set, P: this.M.P.map(CARD), S: this.M.S, A: this.M.A.map((a) => ({ id: a.id, w: a.w, x: a.x, z: a.z, r: a.r, a: a.a, t: a.t, by: a.by })), at: [this.M.who(g.id).x, this.M.who(g.id).z] }); }
  fill() { while (this.bots.length < Math.min(this.set.bots, FULL - this.L.length)) { const used = this.M.P.map((p) => p.hero), h = BOTS.find((q) => !used.includes(q)) || 'gia', id = 241 + this.bots.length, p = this.M.add({ id, name: HEROES[h].name, hero: h, gun: BOT_GUN[h], bot: true }); this.bots.push(new Bot(this.M, p, { slot: this.bots.length })); } }
  trim() { while (this.bots.length && this.L.length + this.bots.length > FULL) { const b = this.bots.pop(); this.M.drop(b.p.id); } }
  event(e) { if (this.G.size) this.out.push(e); this.on.event?.(e); }
  step(dt) {
    if (!this.play) return; const M = this.M, now = this.now(); for (const [n, g] of this.G) { if (now - (g.seen ??= now) > QUIET) { this.link.drop(n); this.left(n); continue; } const p = M.who(g.id); if (p && p.st < 2) g.way.at(p, g.clock.at(now) - LATE); }
    for (let left = Math.min(dt, .3); left > 1e-4;) { const h = Math.min(left, 1 / 30); left -= h; if (!M.paused && !M.over) for (const b of this.bots) b.step(h); M.step(h); M.dealStep(h); }
    if (this.G.size && (this.acc += dt) > RATE) { this.acc = Math.min(RATE, this.acc - RATE); if (M.dirty) { M.dirty = false; this.all({ k: 'S', S: M.S, P: M.P.map(CARD) }); } if (this.out.length) { this.all({ k: 'E', L: this.out }); this.out = []; } const b = packAll(M); for (const n of this.G.keys()) this.link.data(n, b); }
    if (M.over && !this.ended) { this.ended = true; this.all({ k: 'S', S: M.S, P: M.P.map(CARD) }); this.all({ k: 'E', L: this.out }); this.out = []; this.on.over?.(); }
  }
  // back to the lobby
  back() { this.play = false; this.ended = false; this.M = null; this.tell(); }
  close() { this.all({ k: 'bye' }); this.play = false; const l = this.link; this.link = null; if (l) setTimeout(() => l.close(), 250); }
}

// ---- the page of a guest
class Mirror {
  constructor(o, send) { this.map = openMap(o.set.map); this.P = []; this.Z = []; this.A = []; this.S = o.S; this.time = 0; this.send = send; this.me = o.me; this.gone = new Map(); this.ways = new Map(); this.cards(o.P); for (const a of o.A || []) this.A.push({ ...a }); const p = this.who(o.me); if (p) [p.x, p.z] = o.at; if (p) p.yaw = this.map.start[2]; }
  who(id) { return this.P.find((p) => p.id === id); }
  cards(L) { for (const o of L) { let p = this.who(o.id); if (!p) { p = player({ id: o.id, x: this.map.start[0], z: this.map.start[1], yaw: this.map.start[2] }); this.P.push(p); } const c = { ...o, bot: !!o.bot }; if (c.gun !== p.gun) p.gun = c.gun; Object.assign(p, c); } this.P = this.P.filter((p) => L.some((o) => o.id === p.id)); }
  way(k) { let w = this.ways.get(k); if (!w) this.ways.set(k, w = new Way()); return w; }
  snap(r) {
    this.S.t = r.t; this.S.prog = r.prog; this.S.van.t = r.van; for (const q of r.P) { const p = this.who(q.id); if (!p) continue; if (q.hp < p.hp - .5) p.hurtT = this.time; p.hp = q.hp; p.max = q.max; p.bleed = q.bleed; p.rev = q.rev; p.ult = q.ult >= 99.7 ? 100 : q.ult; p.carry = q.carry; p.nades = q.nades; p.st = q.f & 3; if (q.id !== this.me) { p.mv = q.mv; flags(p, q.f); this.way('p' + q.id).add(r.time, q.x, q.z, q.yaw, q.pitch); } }
    const on = new Set(); for (const q of r.Z) { if (this.gone.has(q.id)) continue; on.add(q.id); let z = this.Z.find((y) => y.id === q.id); const type = FOE_IDS[q.w], F = FOES[type]; if (!z) { z = { id: q.id, type, F, elite: q.elite, sc: F.sc * (q.elite ? 1.18 : 1), r: F.r * (q.elite ? 1.15 : 1), max: 1, x: q.x, z: q.z, yaw: q.yaw, pitch: 0 }; this.Z.push(z); } z.miss = 0; z.mv = q.mv; z.ice = q.f & 1; z.burn = q.f & 2; z.slow = q.f & 4; z.stun = q.f & 8; z.pot = q.f & 16; z.spin = q.f & 32; z.atk = q.atk; z.hp = q.hp; z.max = 1; if (q.age < .95 || z.age === undefined) z.age = q.age >= .99 ? 5 : q.age; this.way(q.id).add(r.time, q.x, q.z, q.yaw); } for (const z of this.Z) if (!on.has(z.id) && ++z.miss > 3) z.gone = true;
    this.Z = this.Z.filter((z) => !z.gone); for (const [k, t] of this.gone) if (this.time - t > 4) this.gone.delete(k);
  }
  event(e) { if (e.k === 'die') { this.gone.set(e.id, this.time); this.Z = this.Z.filter((z) => z.id !== e.id); this.ways.delete(e.id); } else if (e.k === 'area') this.A.push({ ...e }); else if (e.k === 'aoff') this.A = this.A.filter((a) => a.id !== e.id); }
  step(dt, t) { this.time = t; for (const p of this.P) if (p.id !== this.me) this.ways.get('p' + p.id)?.at(p, t - LATE); for (const z of this.Z) { z.age += dt; this.ways.get(z.id)?.at(z, t - LATE); } for (const a of this.A) { a.t -= dt; if (a.w === 'van') { a.x += Math.sin(a.a) * 24 * dt; a.z += Math.cos(a.a) * 24 * dt; } } this.A = this.A.filter((a) => a.t > -1); const S = this.S; if (S.parcel && S.parcel.t > 0) S.parcel.t = Math.max(0, S.parcel.t - dt); S.van.t = Math.max(0, S.van.t - dt); }
  hits(p, L) { this.send({ k: 'h', L }); } melee() { this.send({ k: 'v' }); } skill(p) { p.qAt = this.time + coolOf(p) + .15; this.send({ k: 'q' }); } ulti(p) { p.ult = 0; this.send({ k: 'e' }); } pick(p, w) { p.deal = null; this.send({ k: 'c', w }); } nade(p, x, y, z, tx, tz, f) { p.nades--; this.send({ k: 'n', x, y, z, tx, tz, f }); }
}
export class Guest {
  // on: event(e), people(), go(), over(), lost(why)
  constructor({ me, link, on = {}, now = () => performance.now() / 1000 }) { this.now = now; this.link = link; this.on = on; this.L = []; this.set = cleanSet({}); this.clock = new Clock(); this.acc = 0; this.play = false; this.me = cleanMan(me); Object.assign(link.on, { leave: () => this.lose('host'), text: (n, o) => this.text(o), data: (n, b) => { try { this.data(b); } catch { /* broken bytes */ } } }); link.text(0, { k: 'hi', v: VER, ...this.me }); }
  lose(why) { if (this.off) return; this.off = true; this.play = false; this.link.close(); this.on.lost?.(why); }
  change(o) { this.me = cleanMan({ ...this.me, ...o }); this.link.text(0, { k: 'me', hero: this.me.hero, gun: this.me.gun }); }
  text(o) {
    if (o.k === 'no') this.lose(o.why); else if (o.k === 'bye') this.lose('host'); else if (o.k === 'lobby') { this.id = o.me; this.L = o.L; this.set = cleanSet(o.set); if (!o.play && this.play) { this.play = false; this.M = null; this.on.lobby?.(); } this.on.people?.(); }
    else if (o.k === 'go') { this.id = o.me; this.set = cleanSet(o.set); this.M = new Mirror(o, (m) => this.link.text(0, m)); this.map = this.M.map; this.play = true; this.ended = false; this.last = 0; this.heard = this.now(); this.clock = new Clock(); this.on.go?.(); } else if (!this.M) return;
    else if (o.k === 'S') { const pt = this.M.S.parcel, vt = this.M.S.van; this.M.S = o.S; if (pt && o.S.parcel) o.S.parcel.t = Math.min(pt.t, o.S.parcel.t); this.M.cards(o.P); if (o.S.k === 'end' && !this.ended) { this.ended = true; this.M.over = true; this.on.over?.(); } } else if (o.k === 'E') for (const e of o.L) { this.M.event(e); this.on.event?.(e); }
  }
  data(b) { if (!this.M || new DataView(b).getUint8(0) !== 1) return; const r = readAll(b); if (r.time <= (this.last || 0) && this.last - r.time < 5) return; this.last = r.time; this.heard = this.now(); this.clock.sync(r.time, this.now()); this.M.snap(r); }
  step(dt) { if (!this.play || !this.M) return; const n = this.now(); if (n - this.heard > QUIET) return this.lose('host'); this.M.step(dt, this.clock.at(n)); if ((this.acc += dt) > 1 / 16) { this.acc = 0; const p = this.M.who(this.id); if (p) this.link.data(0, packMe(p, n)); } }
  close() { this.off = true; this.link.close(); }
}
export { CARDS };
