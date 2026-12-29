// The rules: waves, zombies, bosses, tasks, falling and getting up. No picture and no keys here; it runs on the page of the host (or alone) and is tested without a page.
// Everything that must be seen or heard goes out through on(event).
import { BOSSES, CARDS, DIFF, FOES, HEROES, coolOf, deal, maxHp, mixOf, waveSize } from './data.js';
import { Field, TAU, clamp, hyp, near, shove, solid } from './space.js';

const UP = 0, DOWN = 1, DEAD = 2, ABOARD = 3, r2 = (v) => Math.round(v * 100) / 100;
export const ST = { UP, DOWN, DEAD, ABOARD }, REST = 15, CAP = 46, DOOR = 4.6;
export const player = (o) => ({ id: 0, name: '', hero: 'gia', gun: 'artsivi', bot: false, x: 0, z: 0, yaw: 0, pitch: 0, mv: 0, st: UP, hp: 100, max: 100, bleed: 0, rev: 0, self: 0, ult: 0, nades: 2, c: {}, use: false, fire: false, aim: false, roll: false, run: false, carry: 0, inv: 0, safe: 0, hurtT: -9, useT: 0, kills: 0, dmg: 0, heads: 0, revs: 0, downs: 0, ...o });

export class Sim {
  constructor({ map, diff = 'norm', endless = false, on = () => {}, rnd = Math.random }) {
    this.map = map; this.sp = map.space; this.diff = diff; this.D = DIFF[diff]; this.endless = endless; this.on = on; this.rnd = rnd; this.P = []; this.Z = []; this.A = []; this.T = []; this.L = []; this.W = []; this.time = 0; this.n = 1; this.stage = -1; this.level = 0; this.F = new Map(); this.goals = new Map(); this.turnOf = 0; this.over = false; this.dirty = true;
    this.S = { k: 'intro', t: 3.5, n: 0, left: 0, got: 0, need: 0, prog: 0, hold: -1, parcel: null, cans: [], van: map.van.stays ? { s: 'broken', t: 0 } : { s: 'away', t: 0 }, boss: 0, map: map.id, diff, endless };
  }
  // warnings on the ground are remembered, so that the helpers step out of them
  say(e) { if (e.k === 'tell') { const w = { x: e.x, z: e.z, r: e.r }; this.W.push(w); this.later(e.t, () => { this.W = this.W.filter((q) => q !== w); }); } this.on(e); }
  // people
  add(o) { const [x, z] = this.map.start, i = this.P.length, s = this.sp.spot(x + [0, 1.3, -1.3, 2.6, -2.6][i % 5], z + (i % 2) * .8), p = player({ ...o, x: s.x, z: s.z, yaw: this.map.start[2], self: this.D.self }); p.max = p.hp = maxHp(p); if (this.stage > 0) for (let k = 0; k < Math.min(4, this.level - 1); k++) this.give(p, deal(p.c, this.level, this.rnd)[0]); this.P.push(p); this.F.set(p.id, new Field(this.sp).aim(p.x, p.z)); this.dirty = true; return p; }
  drop(id) { const p = this.who(id); if (!p) return; this.loose(p); this.P = this.P.filter((q) => q !== p); this.F.delete(id); this.dirty = true; if (!this.over) this.lost(); }
  who(id) { return this.P.find((p) => p.id === id); } foe(id) { return this.Z.find((z) => z.id === id); }
  get ups() { return this.P.filter((p) => p.st === UP); } get folk() { return this.P.filter((p) => !p.bot); }
  crowd() { return this.P.reduce((a, p) => a + (p.bot ? .3 : .62), .38); } // one person alone = 1
  give(p, c) { if (!c || (p.c[c] || 0) >= CARDS[c].max) return; p.c[c] = (p.c[c] || 0) + 1; const m = maxHp(p); if (m > p.max) { p.hp += m - p.max; p.max = m; } if (c === 'nade') p.nades++; if (c === 'again') p.self++; this.dirty = true; }

  step(dt) {
    if (this.over || this.paused) return; this.time += dt; this.stageStep(dt); this.spawnStep(dt); this.fieldStep(); for (const p of this.P) this.person(p, dt); for (const z of [...this.Z]) if (!z.gone) this.move(z, dt); this.apart(); this.thrown(dt); this.areas(dt); for (let i = this.L.length; i--;) if ((this.L[i].t -= dt) <= 0) { const f = this.L.splice(i, 1)[0].f; f(); }
    this.Z = this.Z.filter((z) => !z.gone); this.lost();
  }
  later(t, f) { this.L.push({ t, f }); }

  // ---- the course of the game
  begin(k, o) { Object.assign(this.S, { k, prog: 0, hold: -1, boss: 0 }, o); this.kt = 0; this.dirty = true; this.say({ k: 'stage' }); }
  next() {
    this.stage++; const m = this.map; let k = this.endless ? ((this.stage + 1) % 5 === 0 ? 'boss' : 'wave') : m.plan[this.stage], c = this.crowd() * this.D.n;
    if (k === 'wave' || k === 'boss') this.level++; const lv = this.level; if (k === 'wave') { const n = Math.round(waveSize(lv) * c); this.spawn = { left: n, all: n, gap: clamp(1.5 - lv * .09, .35, 1.5) / Math.sqrt(c), t: .5, mix: mixOf(lv), cap: Math.min(CAP, 16 + lv * 4 + 6 * c) }; this.begin('wave', { n: lv, left: n }); }
    else if (k === 'boss') { const b = this.endless ? BOSSES[(this.stage / 5 | 0) % 3] : m.boss, at = this.sp.spot(...m.bossAt), z = this.put(b, at.x, at.z); z.max = z.hp = Math.round(z.hp * (.3 + .6 * this.crowd()) * (this.endless ? .7 * 1.085 ** Math.max(0, lv - 5) : 1)); this.spawn = { left: 1e9, all: 1e9, gap: 2.6 / Math.sqrt(c), t: 4, mix: mixOf(Math.min(lv, 3)), cap: 7 + 4 * c }; this.begin('boss', { n: lv, boss: z.id }); this.say({ k: 'cry', w: b, s: FOES[b].cry }); }
    else if (k === 'fetch') { const C = [...m.cans].sort(() => this.rnd() - .5).slice(0, 3); this.level++; this.spawn = { left: 1e9, all: 1e9, gap: 1.5 / Math.sqrt(c), t: 1, mix: mixOf(this.level), cap: 11 + 6 * c }; this.begin('fetch', { n: this.level, got: 0, need: 3, cans: C.map(([x, z], i) => ({ i: i + 1, x, z, by: 0 })) }); }
    else if (k === 'hold') { this.level++; const h = m.plan.slice(0, this.stage).filter((q) => q === 'hold').length; this.spawn = { left: 1e9, all: 1e9, gap: 1.35 / Math.sqrt(c), t: 1, mix: mixOf(this.level), cap: 11 + this.level + 6 * c }; this.begin('hold', { n: this.level, hold: h, prog: 0 }); }
    else if (k === 'evac') { this.spawn = { left: 1e9, all: 1e9, gap: .62 / Math.sqrt(c), t: .5, mix: [['walker', 5], ['runner', 7], ['bloat', .7]], cap: Math.min(CAP, 20 + 6 * c) }; this.begin('evac', { van: { s: this.map.van.stays ? 'broken' : 'come', t: this.map.van.stays ? 16 : 26 } }); }
  }
  rest() {
    this.spawn = null; for (const z of this.Z) if (!z.F.boss) this.kill(z, null, 'end'); for (const p of this.P) { if (p.st === DEAD || p.st === DOWN) this.rise(p, .6, p.st === DEAD); p.nades = Math.min(4 + (p.c.nade || 0), p.nades + 1); }
    const S = this.map.parcels, q = S[this.rnd() * S.length | 0], was = this.S.parcel; this.begin('rest', { t: REST, n: this.level, cans: [], parcel: was || { x: q[0], z: q[1], t: 1.8 } }); if (!was) this.say({ k: 'parcel', x: q[0], z: q[1] });
  }
  stageStep(dt) {
    const S = this.S, sp = this.spawn; this.kt = (this.kt || 0) + dt; if (S.parcel && S.parcel.t > 0) S.parcel.t = Math.max(0, S.parcel.t - dt); const alive = this.Z.length;
    if (S.k === 'intro') { if ((S.t -= dt) <= 0) this.next(); }
    else if (S.k === 'rest') { if (!this.P.some((p) => p.deal)) S.t -= dt; if (S.t <= 0) this.next(); }
    else if (S.k === 'wave') { const l = sp.left + alive; if (l !== S.left) { S.left = l; this.dirty = true; } if (l <= 0) this.rest(); }
    else if (S.k === 'fetch') { for (const c of S.cans) { if (c.by) { const p = this.who(c.by); if (!p || p.st !== UP) { if (p) { c.x = r2(p.x); c.z = r2(p.z); p.carry = 0; } c.by = 0; this.dirty = true; } else if (hyp(p.x - this.map.van.at[0], p.z - this.map.van.at[1]) < DOOR) { p.carry = 0; S.cans = S.cans.filter((q) => q !== c); S.got++; this.dirty = true; this.say({ k: 'fuel', p: p.id, n: S.got }); if (S.got >= S.need) return this.rest(); } } } }
    else if (S.k === 'hold') { const h = this.map.holds[S.hold], n = this.ups.filter((p) => hyp(p.x - h.x, p.z - h.z) < h.r).length; if (n) S.prog = Math.min(1, S.prog + dt / 34 * (1 + .25 * (n - 1))); if (S.prog >= 1) { this.say({ k: 'held', n: S.hold }); return this.rest(); } }
    else if (S.k === 'boss') { if (!this.foe(S.boss)) { if (this.endless) this.rest(); else { this.begin('calm', { t: 4 }); this.spawn = null; } } }
    else if (S.k === 'calm') { if ((S.t -= dt) <= 0) this.next(); }
    else if (S.k === 'evac') {
      const v = S.van; v.t -= dt; if (v.s === 'come' && v.t <= 0 || v.s === 'broken' && v.t <= 0) { v.s = 'stay'; v.t = 32; this.dirty = true; this.say({ k: 'van', s: 'stay' }); }
      else if (v.s === 'stay') { const [x, , ] = this.map.van.at, z = this.map.van.at[1], H = this.folk, inn = (p) => hyp(p.x - x, p.z - z) < DOOR; for (const p of this.P) if (p.st === UP && inn(p)) { p.useT += p.use ? dt * 2.5 : dt; if (p.useT > 1.1 && (!p.bot || H.every((h) => h.st !== UP) || v.t < 6)) { p.st = ABOARD; p.useT = 0; this.dirty = true; this.say({ k: 'aboard', p: p.id }); } } else if (p.st === UP) p.useT = 0; if (v.t <= 0 || H.every((h) => h.st === ABOARD || h.st === DEAD)) { v.s = 'go'; v.t = 3.4; this.dirty = true; for (const p of this.P) if (p.bot && p.st === UP && inn(p)) p.st = ABOARD; this.say({ k: 'van', s: 'go' }); } }
      else if (v.s === 'go' && v.t <= 0) this.finish(this.folk.some((p) => p.st === ABOARD));
    }
  }
  lost() { if (this.over || !this.P.length) return; const H = this.folk; if (!H.length) return; if (this.S.k === 'evac' && this.S.van.s === 'go') return; if (H.every((p) => p.st === DEAD) || !H.some((p) => p.st === UP || p.st === ABOARD) && !this.P.some((p) => p.st === UP || p.st === DOWN && p.self > 0 && !p.bot)) this.finish(false); }
  finish(win) { if (this.over) return; this.over = true; this.spawn = null; this.S.k = 'end'; this.S.win = win; this.S.time = Math.round(this.time); this.dirty = true; this.say({ k: 'end', win }); }

  // ---- who comes and from where
  put(type, x, z, elite = false) {
    const F = FOES[type], h = F.hp * this.D.hp * (F.boss ? 1 : 1.085 ** Math.max(0, this.level - 5)) * (elite ? 2.2 : 1), q = { id: this.n, type, F, x, z, yaw: Math.atan2(-x, -z), hp: h, max: h, pot: F.pot || 0, v: (F.v[0] + this.rnd() * (F.v[1] - F.v[0])) * (type === 'walker' ? 1 + Math.min(.5, this.level * .05) : 1), sc: F.sc * (elite ? 1.18 : 1), r: F.r * (elite ? 1.15 : 1), elite, age: 0, st: 'go', t: 0, cd: 1 + this.rnd() * 2, think: this.rnd() * .3, dx: 0, dz: 0, vx: 0, vz: 0, kx: 0, kz: 0, ice: 0, slow: 0, burn: 0, stun: 0, at: 0, tg: 0, i: 0, still: 0 };
    this.n = this.n % 60000 + 1; this.Z.push(q); return q;
  }
  spawnStep(dt) {
    const s = this.spawn; if (!s || s.left <= 0 || (s.t -= dt) > 0 || this.Z.length >= s.cap) return; s.t = s.gap * (.6 + this.rnd() * .8); const n = Math.min(s.left, this.rnd() < .2 ? 3 : 1); let w = s.mix.reduce((a, m) => a + m[1], 0) * this.rnd(), type = 'walker'; for (const [k, q] of s.mix) if ((w -= q) <= 0) { type = k; break; }
    const at = this.gate(); for (let i = 0; i < n; i++) { const p = this.sp.spot(at.x + (this.rnd() - .5) * 2, at.z + (this.rnd() - .5) * 2); this.put(type, p.x, p.z, this.rnd() < this.D.elite * (1 + this.level * .15)); s.left--; }
  }
  // a door that is not in front of somebody's nose, but not at the other end of the world either
  gate() { let best = null, b = -1; const U = this.ups.length ? this.ups : this.P; for (const s of this.map.spawns) { let d = 99; for (const p of U) d = Math.min(d, hyp(s.x - p.x, s.z - p.z)); const v = (d < 9 ? .02 : d < 32 ? 1 : .45) * (.25 + this.rnd()); if (v > b) { b = v; best = s; } } return best; }
  fieldStep() { const L = this.P; if (!L.length) return; this.turnOf = (this.turnOf + 1) % Math.max(L.length, 12); const p = L[this.turnOf]; if (p && p.st < DEAD) this.F.get(p.id)?.aim(p.x, p.z); }
  goal(x, z) { const k = Math.round(x) + ',' + Math.round(z); let f = this.goals.get(k); if (!f) { if (this.goals.size > 24) this.goals.clear(); this.goals.set(k, f = new Field(this.sp).aim(x, z)); } return f; }

  // ---- one person
  person(p, dt) {
    const S = this.S; p.safe = Math.max(0, p.safe - dt); if (p.st === UP) { p.rev = 0; if (this.time - p.hurtT > 5 && p.hp < p.max) p.hp = Math.min(p.max, p.hp + 7 * (1 + (p.c.heal || 0)) * dt); if (S.k !== 'rest' && S.k !== 'intro') p.ult = Math.min(100, p.ult + .35 * (1 + .4 * (p.c.ult || 0)) * dt); this.useStep(p, dt); }
    else if (p.st === DOWN) {
      const h = this.P.find((q) => q.st === UP && q.use && hyp(q.x - p.x, q.z - p.z) < 2.1 && this.helps(q) === p), self = !h && p.use && p.self > 0; if (h) { p.rev += dt / (h.hero === 'nana' ? 1.4 : 2.4); if (p.rev >= 1) { h.revs++; this.rise(p, .5); this.say({ k: 'helped', p: p.id, by: h.id }); } } else if (self) { p.rev += dt / 2.6; if (p.rev >= 1) { p.self--; this.rise(p, .5); } } else { p.rev = Math.max(0, p.rev - dt * .6); p.bleed -= dt; if (p.bleed <= 0) { p.st = DEAD; this.dirty = true; this.say({ k: 'dead', p: p.id }); } }
    }
  }
  // the fallen friend next to somebody
  helps(q) { let b = null, d = 2.1; for (const p of this.P) if (p.st === DOWN && p !== q) { const e = hyp(q.x - p.x, q.z - p.z); if (e < d) { d = e; b = p; } } return b; }
  useStep(p, dt) {
    const S = this.S; if (p.use && this.helps(p)) return; const q = S.parcel; // who comes near opens the parcel; a helper only when nobody else did it in time
    if (q && q.t <= 0 && hyp(p.x - q.x, p.z - q.z) < 1.9 && (!p.bot || S.k === 'rest' && S.t < 4)) { p.useT += dt; if (p.useT > .3) { p.useT = 0; this.open(p); } return; } if (S.k !== 'evac') p.useT = 0;
    if (S.k === 'fetch' && !p.carry) for (const c of S.cans) if (!c.by && hyp(p.x - c.x, p.z - c.z) < 1.9) { c.by = p.id; p.carry = c.i; this.dirty = true; this.say({ k: 'took', p: p.id }); return; }
  }
  loose(p) { for (const c of this.S.cans) if (c.by === p.id) { c.by = 0; c.x = r2(p.x); c.z = r2(p.z); } p.carry = 0; }
  open(p) { this.S.parcel = null; this.dirty = true; this.say({ k: 'open', p: p.id }); for (const q of this.P) { const c = deal(q.c, this.level, this.rnd); if (!c.length) continue; if (q.bot) { this.give(q, c[this.rnd() * c.length | 0]); continue; } q.deal = c; q.dealT = 14; this.say({ k: 'cards', p: q.id, c }); } if (this.solo && this.P.some((q) => q.deal)) this.paused = true; }
  // a card is taken; w: which of the three. Without an answer in 14 seconds the first one is taken (dealStep, also when the rules stand still)
  pick(p, w) { if (!p.deal) return; const c = p.deal[w] || p.deal[0]; p.deal = null; this.give(p, c); this.say({ k: 'card', p: p.id, c }); if (!this.P.some((q) => q.deal)) this.paused = false; }
  dealStep(dt) { if (!this.solo) for (const p of this.P) if (p.deal && (p.dealT -= dt) <= 0) this.pick(p, 0); }
  harm(p, d, from) {
    if (p.st !== UP || p.safe > 0 || p.roll) return false; d *= this.D.hit * (p.bot ? .6 : 1) * (this.endless ? 1.05 ** Math.max(0, this.level - 7) : 1); p.hp -= d; p.hurtT = this.time; this.say({ k: 'hurt', p: p.id, d: Math.round(d), x: r2(from?.x ?? p.x), z: r2(from?.z ?? p.z) }); if (p.hp <= 0) { p.hp = 0; p.st = DOWN; p.bleed = this.D.bleed; p.rev = 0; p.downs++; this.loose(p); this.dirty = true; this.say({ k: 'down', p: p.id }); } return true;
  }
  rise(p, k, move = false) { p.st = UP; p.hp = Math.max(p.hp, p.max * k); p.safe = 2; p.rev = 0; p.bleed = 0; this.dirty = true; if (move) { const q = this.ups.find((u) => u !== p) || { x: this.map.start[0], z: this.map.start[1] }, s = this.sp.spot(q.x + 1, q.z + 1); p.x = s.x; p.z = s.z; } this.say({ k: 'up', p: p.id, ...(move ? { x: r2(p.x), z: r2(p.z) } : {}) }); }

  // ---- damage to a zombie. o: head, el: fire | ice | bolt, push: metres a second, dot: from a fire or a puddle. Returns what it really took
  hurt(z, d, by, o = {}) {
    if (z.gone || z.age < .15) return 0; if (o.head && z.pot > 0) { z.pot -= d; if (z.pot <= 0) { z.pot = 0; z.stun = .8; this.say({ k: 'pot', id: z.id, x: r2(z.x), z: r2(z.z) }); } return 0; } if (z.F.boss && z.stun > 0) d *= 1.6; const was = z.hp; z.hp -= d;
    if (by) { const got = Math.min(d, Math.max(0, was)); by.dmg += got; by.ult = Math.min(100, by.ult + got * .021 / this.D.hp * (z.F.boss ? .55 : 1) * (1 + .4 * (by.c.ult || 0))); if (z.F.boss || z.type === 'bull') z.last = by.id; }
    if (o.push && !z.F.boss) { const k = z.type === 'bull' ? .35 : 1; z.kx += (o.px ?? 0) * o.push * k; z.kz += (o.pz ?? 0) * o.push * k; } if (o.el === 'fire') { z.burn = 3; z.bb = by; z.bd = 9 * (1 + .5 * ((by?.c.fire || 1) - 1)); } if (o.el === 'ice') { z.slow = 2.5; if (!z.F.boss && this.rnd() < .22 * (by?.c.ice || 1)) z.ice = 1.6; }
    if (z.hp <= 0) this.kill(z, by, o.head ? 'head' : o.el || (o.dot ? 'fire' : '')); else if (!o.dot && !z.F.boss && z.type !== 'bull' && d > 40) z.t = Math.min(z.t, 0), z.at = 0; return d;
  }
  kill(z, by, how) {
    if (z.gone) return; z.gone = true; this.say({ k: 'die', id: z.id, x: r2(z.x), z: r2(z.z), yaw: r2(z.yaw), w: z.F.i, sc: r2(z.sc), by: by?.id || 0, how, kx: r2(z.kx), kz: r2(z.kz), e: z.elite ? 1 : 0 }); if (how === 'end') return; if (by) { by.kills++; if (how === 'head') by.heads++; if (by.c.blood) by.hp = Math.min(by.max, by.hp + 3 * by.c.blood); if (by.c.boom && how !== 'boom' && this.rnd() < .16 * by.c.boom) this.bang(z.x, z.z, 3.2, 90, by, 'boom'); }
    if (z.type === 'bloat') { this.bang(z.x, z.z, 2.8, 60, by, 'goo', 14); this.area({ w: 'acid', x: z.x, z: z.z, r: 2.3, t: 5 }); } if (z.F.boss) { for (const q of [...this.Z]) if (q !== z) this.kill(q, null, 'end'); if (this.spawn) this.spawn = null; }
  }
  // an explosion: zombies get d, people get mine
  bang(x, z, r, d, by, w, mine = 0) { this.say({ k: 'bang', x: r2(x), z: r2(z), r, w }); for (const q of [...this.Z]) { const e = hyp(q.x - x, q.z - z) - q.r; if (e < r && !q.gone) { const l = hyp(q.x - x, q.z - z) || 1; this.hurt(q, d * (1 - .5 * clamp(e / r)), by, { how: w, push: 6, px: (q.x - x) / l, pz: (q.z - z) / l, el: w === 'boom' ? 'boom' : undefined }); } } if (mine) for (const p of this.P) if (hyp(p.x - x, p.z - z) < r) this.harm(p, mine, { x, z }); }
  // the current jumps from one to the next
  chain(from, n, d, by, stun = 0) { const L = [[from.x, from.z]], done = new Set(), q = { x: from.x, z: from.z }; for (let i = 0; i < n; i++) { let b = null, e = i ? 6 : 9; for (const z of this.Z) if (!z.gone && !done.has(z) && z.age > .3) { const l = hyp(z.x - q.x, z.z - q.z); if (l < e) { e = l; b = z; } } if (!b) break; done.add(b); L.push([r2(b.x), r2(b.z)]); q.x = b.x; q.z = b.z; if (stun && !b.F.boss) b.stun = Math.max(b.stun, stun); this.hurt(b, d, by, { el: 'bolt' }); } if (L.length > 1) this.say({ k: 'bolt', L }); return L.length - 1; }

  // ---- a zombie
  move(z, dt) {
    z.age += dt; if (z.age < .9) return; if (z.burn > 0) { z.burn -= dt; z.bt = (z.bt || 0) + dt; if (z.bt > .4) { z.bt = 0; this.hurt(z, z.bd * (z.F.boss ? 1.5 : 1), z.bb, { dot: 1 }); if (z.gone) return; } } if (z.slow > 0) z.slow -= dt; z.mv = 0;
    if (z.kx || z.kz) { z.x += z.kx * dt; z.z += z.kz * dt; const k = Math.exp(-dt * 7); z.kx *= k; z.kz *= k; if (Math.abs(z.kx) + Math.abs(z.kz) < .1) z.kx = z.kz = 0; this.sp.keep(z, z.r); } if (z.ice > 0) { z.ice -= dt; return; } if (z.stun > 0) { z.stun -= dt; z.act = null; z.at = 0; return; }
    if ((z.think -= dt) <= 0) this.think(z); const p = this.who(z.tg); if (!p) return; const dx = p.x - z.x, dz = p.z - z.z, d = hyp(dx, dz), F = z.F; z.cd -= dt; if (z.act) return this.act(z, dt, p, d); if (z.at > 0) { z.yaw += near(z.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6); if ((z.at -= dt) <= 0) { if (d < F.reach * (z.sc / F.sc) + .45 + .2) this.harm(p, F.dmg * (z.elite ? 1.4 : 1), z); z.t = F.boss ? .7 : .35 + this.rnd() * .4; } return; } if (z.t > 0) { z.t -= dt; if (d < F.reach) return; }
    const reach = F.reach * (z.sc / F.sc), see = d < 20 && z.los; if (F.boss && z.cd <= 0 && this.bossAct(z, p, d)) return; if (z.type === 'bull' && z.cd <= 0 && d > 4.5 && d < 15 && z.straight) { z.act = { k: 'dash', t: -.85, dx: dx / d, dz: dz / d, hit: new Set() }; this.say({ k: 'roar', id: z.id }); return; } if (z.type === 'spit' && z.cd <= 0 && d > 3.5 && d < 17 && see) { z.act = { k: 'spit', t: -.6 }; return; }
    if (d < reach) { z.at = F.wind; return; } if (z.type === 'spit' && see && d < 8 && z.cd < 2.5) return void (z.yaw += near(z.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6));
    const v = z.v * (z.slow > 0 ? .42 : 1) * (this.S.k === 'wave' && this.S.left < 4 && d > 14 ? 1.6 : 1); this.go(z, z.dx, z.dz, v, dt);
  }
  go(z, dx, dz, v, dt, k = 5) { const a = Math.min(1, dt * k), x0 = z.x, z0 = z.z; z.vx += (dx * v - z.vx) * a; z.vz += (dz * v - z.vz) * a; z.x += z.vx * dt; z.z += z.vz * dt; const hit = this.sp.keep(z, Math.min(z.r, .55)); for (const w of this.A) if (w.b && shove(w.b, z, z.r)) z.held = .3; if (hyp(z.vx, z.vz) > .2) z.yaw += near(z.yaw, Math.atan2(z.vx, z.vz)) * Math.min(1, dt * 8); z.mv = hyp(z.x - x0, z.z - z0) / dt; if (z.mv < v * .15) { if ((z.still += dt) > 5 && !z.F.boss) { const g = this.gate(); let see = false; for (const p of this.P) if (hyp(p.x - z.x, p.z - z.z) < 12) see = true; if (!see) { z.x = g.x; z.z = g.z; z.age = 0; } z.still = 0; } } else z.still = 0; return hit; }
  think(z) {
    z.think = .22 + this.rnd() * .16; const U = this.ups; if (!U.length) { z.dx = z.dz = 0; const D = this.P.filter((p) => p.st === DOWN); z.tg = 0; if (D.length) { const w = this.F.get(D[0].id)?.way(z.x, z.z); if (w && hyp(D[0].x - z.x, D[0].z - z.z) > 4) [z.dx, z.dz] = w; } return; }
    let b = U[0], e = 1e9; for (const p of U) { let d = this.F.get(p.id).far(z.x, z.z) * (p.bot ? 1.25 : 1) * (p.id === z.tg ? .8 : 1); if (p.call > this.time && hyp(p.x - z.x, p.z - z.z) < 16) d *= .05; if (d < e) { e = d; b = p; } } z.tg = b.id; const d = hyp(b.x - z.x, b.z - z.z); z.straight = d < 22 && this.sp.walk(z.x, z.z, b.x, b.z); z.los = z.straight || (z.type === 'spit' || z.F.boss) && d < 22 && this.sp.free(z.x, 1.6, z.z, b.x, 1.3, b.z);
    if (z.straight) { z.dx = (b.x - z.x) / (d || 1); z.dz = (b.z - z.z) / (d || 1); } else { const w = this.F.get(b.id).way(z.x, z.z); if (w) [z.dx, z.dz] = w; else { z.dx = (b.x - z.x) / (d || 1); z.dz = (b.z - z.z) / (d || 1); } }
  }
  // bodies do not stand in each other
  apart() { const Z = this.Z; for (let i = 0; i < Z.length; i++) { const a = Z[i]; if (a.age < .9) continue; for (let j = i + 1; j < Z.length; j++) { const b = Z[j], dx = b.x - a.x, R = a.r + b.r; if (dx > R || dx < -R) continue; const dz = b.z - a.z; if (dz > R || dz < -R) continue; const q = dx * dx + dz * dz; if (q >= R * R || b.age < .9) continue; const d = Math.sqrt(q) || .01, m = (R - d) / d * .5, wa = a.F.boss ? 0 : b.F.boss ? 2 : 1, wb = b.F.boss ? 0 : a.F.boss ? 2 : 1; a.x -= dx * m * wa; a.z -= dz * m * wa; b.x += dx * m * wb; b.z += dz * m * wb; } for (const p of this.P) { if (p.st !== UP) continue; const dx = p.x - a.x, dz = p.z - a.z, q = dx * dx + dz * dz, R = a.r + .3; if (q < R * R && q > 1e-6) { const d = Math.sqrt(q), m = (R - d) / d; if (!a.F.boss) { a.x -= dx * m; a.z -= dz * m; } } } } }

  // ---- the special blows. t < 0: he is only preparing, everybody can see it
  bossAct(z, p, d) {
    const L = z.F.boss, w = L[z.i % L.length], rage = z.hp < z.max * .5; if (w === 'slam' && d > 7.5 || w === 'spin' && d > 9) { z.i++; z.cd = .4; return false; } if ((w === 'throw' || w === 'dash') && !z.los) { z.cd = .5; z.i++; return false; } z.i++; z.cd = (rage ? 3.2 : 4.8) + this.rnd() * 1.4; const dx = (p.x - z.x) / (d || 1), dz = (p.z - z.z) / (d || 1);
    z.act = { k: w, t: { slam: -1.05, throw: -.85, call: -1, dash: -.9, spin: -.8, rain: -.7 }[w], dx, dz, hit: new Set(), n: 0, rage }; if (w === 'slam') this.say({ k: 'tell', x: r2(z.x), z: r2(z.z), r: 6.4, t: 1.05 }); if (w === 'spin') this.say({ k: 'tell', x: r2(z.x), z: r2(z.z), r: 3.4, t: .8 }); this.say({ k: 'roar', id: z.id, w }); return true;
  }
  strike(x, z, r, t, d, w, from) { this.say({ k: 'tell', x: r2(x), z: r2(z), r, t }); this.later(t, () => { this.say({ k: 'bang', x: r2(x), z: r2(z), r, w }); for (const p of this.P) if (hyp(p.x - x, p.z - z) < r + .2) this.harm(p, d, { x, z }); }); }
  act(z, dt, p, d) {
    const a = z.act, was = a.t, F = z.F; a.t += dt; if (a.t < 0) { z.yaw += near(z.yaw, Math.atan2(p.x - z.x, p.z - z.z)) * Math.min(1, dt * 5); if (a.k === 'dash') { a.dx = (p.x - z.x) / (d || 1); a.dz = (p.z - z.z) / (d || 1); } return; } const first = was < 0, done = () => { z.act = null; z.t = .4; };
    if (a.k === 'spit') { const f = clamp(d / 13, .35, 1.2), x = p.x + (p.vx || 0) * f * .5, y = 1.55; this.shoot({ w: 'spit', x: z.x, y, z: z.z, tx: x, tz: p.z + (p.vz || 0) * f * .5, f, r: 1.15, d: 13 }); z.cd = 3.2 + this.rnd() * 1.6; done(); }
    else if (a.k === 'dash') { const v = F.boss ? 15 : 12.5; z.vx = a.dx * v; z.vz = a.dz * v; const x = z.x, y = z.z; z.x += z.vx * dt; z.z += z.vz * dt; z.yaw = Math.atan2(a.dx, a.dz); z.mv = v; const hit = this.sp.keep(z, .55) && hyp(z.x - x, z.z - y) < v * dt * .5; let wall = hit; for (const w of this.A) if (w.b && shove(w.b, z, z.r)) wall = true; for (const q of this.P) if (q.st === UP && !a.hit.has(q.id) && hyp(q.x - z.x, q.z - z.z) < z.r + .75) { a.hit.add(q.id); if (this.harm(q, F.boss ? 38 : 28, z)) this.say({ k: 'knock', p: q.id, x: r2(a.dx * 7), z: r2(a.dz * 7) }); } if (wall) { z.stun = F.boss ? 3 : 2.4; z.vx = z.vz = 0; this.say({ k: 'crash', x: r2(z.x), z: r2(z.z), id: z.id }); z.cd = 5; done(); } else if (a.t > (F.boss ? 1.25 : 1.1)) { z.vx = z.vz = 0; z.cd = F.boss ? z.cd : 5 + this.rnd() * 2; done(); } }
    else if (a.k === 'slam') { this.say({ k: 'bang', x: r2(z.x), z: r2(z.z), r: 6.4, w: 'slam' }); for (const q of this.P) if (hyp(q.x - z.x, q.z - z.z) < 6.4 && this.harm(q, 30, z)) { const l = hyp(q.x - z.x, q.z - z.z) || 1; this.say({ k: 'knock', p: q.id, x: r2((q.x - z.x) / l * 8), z: r2((q.z - z.z) / l * 8) }); } done(); }
    else if (a.k === 'throw') { const U = this.ups, n = F.boss.length > 3 || a.rage ? 3 : 1; if (a.t > a.n * .45) { const q = U[a.n % Math.max(1, U.length)] || p, f = clamp(hyp(q.x - z.x, q.z - z.z) / 15, .7, 1.4); this.shoot({ w: F.i === 6 ? 'fridge' : F.i === 7 ? 'knife' : 'pc', x: z.x, y: 3, z: z.z, tx: q.x, tz: q.z, f, r: 2.3, d: 27, tell: 1 }); if (++a.n >= n) done(); } }
    else if (a.k === 'call') { const n = Math.round((a.rage ? 7 : 5) * Math.sqrt(this.crowd())), w = F.i === 8 ? 'walker' : 'runner'; for (let i = 0; i < n && this.Z.length < CAP + 4; i++) { const g = this.gate(), s = this.sp.spot(g.x + (this.rnd() - .5) * 3, g.z + (this.rnd() - .5) * 3); this.put(w, s.x, s.z); } this.say({ k: 'call', id: z.id }); done(); }
    else if (a.k === 'spin') { if (first) a.h = 0; this.go(z, (p.x - z.x) / (d || 1), (p.z - z.z) / (d || 1), 4.6, dt, 3); if ((a.h -= dt) <= 0) { a.h = .45; for (const q of this.P) if (hyp(q.x - z.x, q.z - z.z) < 3.3) this.harm(q, 15, z); } if (a.t > 2.8) done(); }
    else if (a.k === 'rain') { if (a.t > a.n * .55) { for (const q of this.ups) this.strike(q.x + (p.vx || 0) * .5, q.z + (p.vz || 0) * .5, 2.1, 1.05, 22, 'paper', z); if (++a.n >= (a.rage ? 6 : 4)) done(); } }
  }

  // ---- things that fly. They land after f seconds on tx tz; everybody's page draws the same curve
  shoot(o) { const g = 9.8, vy = (.15 - o.y + .5 * g * o.f * o.f) / o.f; this.say({ k: 'thr', w: o.w, x: r2(o.x), y: r2(o.y), z: r2(o.z), vx: r2((o.tx - o.x) / o.f), vy: r2(vy), vz: r2((o.tz - o.z) / o.f), f: r2(o.f) }); if (o.tell) this.say({ k: 'tell', x: r2(o.tx), z: r2(o.tz), r: o.r, t: r2(o.f) }); this.T.push({ ...o, t: o.f }); }
  thrown(dt) { for (const o of [...this.T]) if ((o.t -= dt) <= 0) { this.T.splice(this.T.indexOf(o), 1); if (o.w === 'nade') this.bang(o.tx, o.tz, o.r, o.d, o.by, 'nade'); else { this.say({ k: 'bang', x: r2(o.tx), z: r2(o.tz), r: o.r, w: o.w }); for (const p of this.P) if (hyp(p.x - o.tx, p.z - o.tz) < o.r) this.harm(p, o.d, { x: o.tx, z: o.tz }); if (o.w === 'spit') this.area({ w: 'acid', x: o.tx, z: o.tz, r: 1.3, t: 3 }); } } }

  // ---- places where something goes on for a while
  area(o) { const a = { id: this.n = this.n % 60000 + 1, x: 0, z: 0, r: 3, a: 0, t: 5, by: 0, tick: 0, ...o }; this.A.push(a); this.say({ k: 'area', id: a.id, w: a.w, x: r2(a.x), z: r2(a.z), r: a.r, a: r2(a.a), t: a.t, by: a.by }); return a; }
  areas(dt) {
    for (const a of [...this.A]) {
      a.t -= dt; if (a.t <= 0) { this.A.splice(this.A.indexOf(a), 1); this.say({ k: 'aoff', id: a.id }); continue; } const by = this.who(a.by); if ((a.w === 'ring' || a.w === 'storm' || a.w === 'snow' || a.w === 'guard') && by) { a.x = by.x; a.z = by.z; if (by.st !== UP) a.t = 0; } const inn = (q, r = a.r) => hyp(q.x - a.x, q.z - a.z) < r;
      if (a.w === 'van') { const v = 24 * dt; a.x += Math.sin(a.a) * v; a.z += Math.cos(a.a) * v; for (const z of [...this.Z]) if (!z.gone && inn(z, 2.2 + z.r) && !a.hit.has(z.id)) { a.hit.add(z.id); const s = ((z.x - a.x) * Math.cos(a.a) - (z.z - a.z) * Math.sin(a.a)) < 0 ? -1 : 1; this.hurt(z, z.F.boss ? 700 : 900, by, { push: 9, px: Math.sin(a.a) + Math.cos(a.a) * s * .7, pz: Math.cos(a.a) - Math.sin(a.a) * s * .7 }); } continue; }
      if ((a.tick -= dt) > 0) continue; a.tick = .25;
      if (a.w === 'heal') { for (const p of this.P) if (p.st === UP && inn(p)) p.hp = Math.min(p.max, p.hp + 3.5); } else if (a.w === 'fire' || a.w === 'ring') { for (const z of [...this.Z]) if (inn(z, a.r + z.r)) this.hurt(z, a.w === 'ring' ? 13 : 9, by, { dot: 1, el: z.burn > 1 ? undefined : 'fire' }); }
      else if (a.w === 'acid') { for (const p of this.P) if (p.st === UP && inn(p)) this.harm(p, 2.2, a); } else if (a.w === 'snow') { for (const z of this.Z) if (inn(z)) { z.slow = .6; if (!z.F.boss && this.rnd() < .055) z.ice = 1.8; this.hurt(z, 3, by, { dot: 1 }); } } else if (a.w === 'storm') { const L = this.Z.filter((z) => inn(z) && !z.gone && z.age > .5); for (let i = 0; i < 2 && L.length; i++) { const z = L.splice(this.rnd() * L.length | 0, 1)[0]; this.say({ k: 'bolt', L: [[r2(z.x), r2(z.z)]], sky: 1 }); if (!z.F.boss) z.stun = .7; this.hurt(z, 62, by, { el: 'bolt' }); } }
      else if (a.w === 'guard' && by) { by.safe = .5; by.call = this.time + .5; for (const z of this.Z) if (inn(z, 2.7) && !z.F.boss) { const l = hyp(z.x - a.x, z.z - a.z) || 1; this.hurt(z, 12, by, { push: 7, px: (z.x - a.x) / l, pz: (z.z - a.z) / l }); } }
    }
  }

  // ---- what a person does. The page of that person has already counted its bullets, so here come only the results: L = [[zombie, damage, 1 head | 2 fire | 4 ice | 8 bolt | 16 push]]
  hits(p, L) { if (p.st !== UP || !Array.isArray(L)) return; for (const [id, d, f] of L.slice(0, 40)) { const z = this.foe(id); if (!z || !(d > 0)) continue; const l = hyp(z.x - p.x, z.z - p.z) || 1; this.hurt(z, Math.min(d, 1500), p, { head: !!(f & 1), el: f & 2 ? 'fire' : f & 4 ? 'ice' : undefined, push: f & 16 ? 1.3 : 0, px: (z.x - p.x) / l, pz: (z.z - p.z) / l }); if (f & 8) this.chain(z, 3 + (p.c.bolt || 0), 45 * (p.c.bolt || 1), p); } }
  cone(p, r, half, f) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); for (const z of [...this.Z]) { const dx = z.x - p.x, dz = z.z - p.z, d = hyp(dx, dz); if (z.gone || d > r + z.r || d > .5 && (dx * s + dz * c) / d < Math.cos(half)) continue; f(z, d, dx / (d || 1), dz / (d || 1)); } }
  melee(p) { if (p.st !== UP) return; this.cone(p, 2.3, 1.05, (z, d, x, z2) => { if (!z.F.boss && z.type !== 'bull') z.stun = Math.max(z.stun, .45); this.hurt(z, 45 * 2 ** (p.c.knife || 0), p, { push: 6, px: x, pz: z2 }); }); this.say({ k: 'melee', p: p.id }); }
  nade(p, x, y, z, tx, tz, f) { if (p.st !== UP || p.nades <= 0) return; p.nades--; this.dirty = true; const k = 1 + .3 * (p.c.nade || 0); this.shoot({ w: 'nade', x, y, z, tx, tz, f: clamp(f, .3, 2), r: 4.6 * Math.sqrt(k), d: 210 * k, by: p }); }
  skill(p) {
    if (p.st !== UP || (p.qAt || 0) > this.time + .6) return false; p.qAt = this.time + coolOf(p); const s = Math.sin(p.yaw), c = Math.cos(p.yaw), id = p.id; this.say({ k: 'q', p: id, h: p.hero, x: r2(p.x), z: r2(p.z), a: r2(p.yaw) });
    if (p.hero === 'nana') this.area({ w: 'heal', x: p.x, z: p.z, r: 4.2, t: 9, by: id }); else if (p.hero === 'gia') this.cone(p, 8.5, Math.PI, (z, d, x, y) => { if (!z.F.boss) z.stun = Math.max(z.stun, 2.4); this.hurt(z, 14, p, { push: 13 * (1 - d / 14), px: x, pz: y }); }); else if (p.hero === 'daro') for (let i = 0; i < 4; i++) this.area({ w: 'fire', x: p.x + s * (2.6 + i * 2.3), z: p.z + c * (2.6 + i * 2.3), r: 1.7, t: 6.5, by: id }); else if (p.hero === 'zaza') this.chain({ x: p.x + s * 3, z: p.z + c * 3 }, 8, 75, p, 1.4);
    else if (p.hero === 'vazha') { const x = p.x + s * 1.9, z = p.z + c * 1.9; this.area({ w: 'wall', x, z, r: 2.4, a: p.yaw, t: 12, by: id, b: solid(x, z, 4.6, .5, 1.1, p.yaw) }); } else if (p.hero === 'lia') this.cone(p, 9, .62, (z, d, x, y) => { if (z.F.boss) z.slow = 4; else z.ice = 3; this.hurt(z, 35, p, { px: x, pz: y }); }); return true;
  }
  ulti(p) {
    if (p.st === DEAD || p.st === ABOARD || p.ult < 100 || p.st === DOWN && p.hero !== 'nana') return false; p.ult = 0; const id = p.id, s = Math.sin(p.yaw), c = Math.cos(p.yaw); this.dirty = true; this.say({ k: 'e', p: id, h: p.hero, x: r2(p.x), z: r2(p.z), a: r2(p.yaw) });
    if (p.hero === 'nana') { for (const q of this.P) { if (q.st === DOWN) { if (q !== p) p.revs++; this.rise(q, 1); } if (q.st === UP) { q.hp = q.max; q.safe = 3; } } } else if (p.hero === 'gia') this.area({ w: 'van', x: p.x - s * 9, z: p.z - c * 9, r: 2.2, a: p.yaw, t: 2.1, by: id, hit: new Set() }); else if (p.hero === 'daro') this.area({ w: 'ring', x: p.x, z: p.z, r: 4.6, t: 9, by: id }); else if (p.hero === 'zaza') this.area({ w: 'storm', x: p.x, z: p.z, r: 13, t: 7, by: id }); else if (p.hero === 'vazha') this.area({ w: 'guard', x: p.x, z: p.z, r: 3, t: 8, by: id }); else if (p.hero === 'lia') this.area({ w: 'snow', x: p.x, z: p.z, r: 11, t: 10, by: id }); return true;
  }
}
export { TAU, HEROES };
