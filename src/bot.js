// The helpers of the computer. They stay near a person, shoot, use their skills, lift the fallen. acc: how often a bullet meets, dmg: how much of its force counts
import { GUNS, magOf, reloadOf } from './data.js'; import { DOOR, ST } from './sim.js'; import { clamp, hyp, near } from './space.js'; import { walk } from './walk.js';
export const BOT_GUN = { nana: 'bziki', gia: 'artsivi', daro: 'cheka', zaza: 'artsivi', vazha: 'guguna', lia: 'bziki' };
export class Bot {
  constructor(sim, p, o = {}) { this.sim = sim; this.p = p; this.acc = .5; this.dmg = .55; this.eye = .35; this.follow = true; Object.assign(this, o); this.cool = 0; this.mag = magOf(p); this.rel = 0; this.t = 0; this.slot = o.slot || 0; this.i = { x: 0, z: 0 }; this.n9 = 6; }
  // going to a place around corners
  to(x, z, stop, f) { const p = this.p, d = hyp(x - p.x, z - p.z), i = this.i; if (d < stop) { i.x = i.z = 0; return true; } if (d < 14 && this.sim.sp.walk(p.x, p.z, x, z)) { i.x = (x - p.x) / d; i.z = (z - p.z) / d; } else { const w = (f || this.sim.goal(x, z)).way(p.x, p.z); if (w) [i.x, i.z] = w; } i.run = d > stop + 5; return false; }
  step(dt) {
    const { sim, p, i } = this, R = sim.rnd, S = sim.S; p.fire = false; if (p.st > 1) return; if (p.st === 1) { p.use = p.self > 0; i.x = i.z = 0; walk(p, i, dt, sim.sp); return; }
    this.t -= dt; this.cool -= dt; this.n9 -= dt; if (this.rel > 0 && (this.rel -= dt) <= 0) { this.rel = 0; this.mag = magOf(p); }
    if (this.t <= 0) { this.t = this.eye * (.8 + R() * .5); this.look(); this.plan(); this.skills(); }
    const z = this.tg && !this.tg.gone ? this.tg : null; i.aim = !!z && !i.run; if (p.rollC === 0 && this.flee) i.roll = true; walk(p, i, dt, sim.sp); i.roll = false; p.aim = i.aim;
    if (z) { const dx = z.x - p.x, dz = z.z - p.z, d = hyp(dx, dz), G = GUNS[p.gun]; p.yaw += near(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 11); p.pitch = Math.atan2(1.1 * z.sc - 1.45, d) * .8; const on = Math.abs(near(p.yaw, Math.atan2(dx, dz))) < .2; if (on && !p.roll && !this.rel && d < 34) { p.fire = true; if (this.cool <= 0) { this.cool = 60 / G.rpm * (this.dmg < 1 ? 1.25 : 1); if (--this.mag <= 0) { this.rel = reloadOf(p); p.fire = false; } this.shot(z, d, G); } } else if (d < 2.2 && !(this.kc > sim.time)) { this.kc = sim.time + .8; sim.melee(p); } }
    else if (i.x || i.z) { p.yaw += near(p.yaw, Math.atan2(i.x, i.z)) * Math.min(1, dt * 7); p.pitch = 0; }
  }
  shot(z, d, G) { const { sim, p } = this, R = sim.rnd, far = d > G.far ? .5 : 1, n = G.pel || 1; let dmg = 0, head = false; for (let k = 0; k < n; k++) if (R() < this.acc * clamp(1.35 - d / (G.far * 1.6), .25, 1.1)) dmg += G.dmg; if (!dmg) return; head = R() < (this.headAcc ?? .08) && !z.F.boss; const m = 1 + .12 * (p.c.dmg || 0); if (p.c.end && z.hp < z.max / 3) dmg *= 1 + .6 * p.c.end; let f = head ? 1 : 0; if (p.c.fire && R() < .16 * p.c.fire) f |= 2; if (p.c.ice && head) f |= 4; if (p.c.bolt && sim.time > (this.bt || 0)) { this.bt = sim.time + 6; f |= 8; } if (G.push) f |= 16; sim.hits(p, [[z.id, dmg * m * this.dmg * far * (head ? 2 + .4 * (p.c.head || 0) : 1), f]]); }
  look() { const { sim, p } = this; let b = null, e = 34; for (const z of sim.Z) { if (z.gone || z.age < .6) continue; let d = hyp(z.x - p.x, z.z - p.z) * (z.type === 'spit' || z.type === 'bloat' ? .8 : z.F.boss ? 1.5 : 1) * (z === this.tg ? .8 : 1); if (d < e && sim.sp.free(p.x, 1.45, p.z, z.x, 1.2 * z.sc, z.z)) { e = d; b = z; } } this.tg = b; }
  plan() {
    const { sim, p, i } = this, S = sim.S; p.use = false; i.run = false; this.flee = false; const bad = [...sim.W, ...sim.A.filter((a) => a.w === 'acid')].find((w) => hyp(p.x - w.x, p.z - w.z) < w.r + .5); if (bad) { const l = hyp(p.x - bad.x, p.z - bad.z) || 1; i.x = (p.x - bad.x) / l || 1; i.z = (p.z - bad.z) / l; i.run = true; this.flee = bad.r > 2; return; }
    let close = null, cd = 3.4; for (const z of sim.Z) { const d = hyp(z.x - p.x, z.z - p.z) - z.r; if (d < cd && z.age > .8) { cd = d; close = z; } } const D = sim.P.filter((q) => q !== p && q.st === ST.DOWN).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0];
    if (D && hyp(D.x - p.x, D.z - p.z) < 40 && !sim.P.some((q) => q !== p && q !== D && q.st === 0 && q.use && hyp(q.x - D.x, q.z - D.z) < 2)) { if (this.to(D.x, D.z, 1.4, sim.F.get(D.id))) p.use = true; else i.run = true; return; }
    if (close && cd < 1.6 && !(S.k === 'evac' && S.van.s === 'stay')) { const l = hyp(p.x - close.x, p.z - close.z) || 1; let x = (p.x - close.x) / l, z = (p.z - close.z) / l; if (!sim.sp.walk(p.x, p.z, p.x + x * 2, p.z + z * 2)) [x, z] = this.slot % 2 ? [z, -x] : [-z, x]; i.x = x; i.z = z; i.run = !!close.F.boss; return; }
    if (S.k === 'evac') { const [x, , ] = sim.map.van.at, z = sim.map.van.at[1]; const a = this.slot * 1.6 + .5; this.to(x + Math.sin(a) * 2.6, z + Math.cos(a) * 3.6, 1.2); return; }
    if (S.k === 'hold') { const h = sim.map.holds[S.hold], a = this.slot * 2.1; this.to(h.x + Math.sin(a) * 3, h.z + Math.cos(a) * 3, 1); return; }
    if (this.boss) return this.boss(); const L = sim.P.find((q) => !q.bot && q.st < 2) || sim.P.find((q) => q !== p && q.st < 2); if (!L || !this.follow) { if (close) return; i.x = i.z = 0; return; }
    // beside the person: not behind, where the eye of the player is, and not in front of the gun
    const s = Math.sin(L.yaw), c = Math.cos(L.yaw), dx = p.x - L.x, dz = p.z - L.z, d = hyp(dx, dz), fw = dx * s + dz * c, si = dz * s - dx * c, far = d > 6.5, bad2 = d < 1.7 || Math.abs(si) < 1.3 && fw > -4.5; if (!far && !bad2 && sim.sp.walk(p.x, p.z, L.x, L.z)) { i.x = i.z = 0; return; } const k = far ? (this.slot % 2 ? 1 : -1) : si < 0 ? -1 : 1, w = 2.7 + (this.slot > 1 ? 1.6 : 0), g = { x: L.x - c * k * w + s * .6, z: L.z + s * k * w + c * .6 }, q = sim.sp.spot(g.x, g.z); this.to(q.x, q.z, .8);
  }
  skills() {
    const { sim, p } = this, R = sim.rnd; if (sim.S.k === 'rest' || p.st) return; const n = (r) => sim.Z.reduce((a, z) => a + (z.age > .8 && hyp(z.x - p.x, z.z - p.z) < r ? 1 : 0), 0), hurt = sim.P.filter((q) => q.st === 0 && q.hp < q.max * .55 && hyp(q.x - p.x, q.z - p.z) < 5).length, B = sim.Z.some((z) => z.F.boss && hyp(z.x - p.x, z.z - p.z) < 12);
    if ((p.qAt || 0) <= sim.time && (p.hero === 'nana' ? hurt : n(p.hero === 'gia' ? 5 : 8) > 3)) sim.skill(p); if (p.ult >= 100 && (p.hero === 'nana' ? sim.P.some((q) => q.st === 1) || hurt > 1 : n(11) > 7 || B)) sim.ulti(p);
    if (p.nades > 0 && this.n9 <= 0 && this.tg) { const z = this.tg, d = hyp(z.x - p.x, z.z - p.z); if (d > 6 && d < 17 && sim.Z.filter((q) => hyp(q.x - z.x, q.z - z.z) < 3.5).length > 3) { this.n9 = 9 + R() * 8; sim.nade(p, p.x, 1.5, p.z, z.x, z.z, .7 + d / 26); } }
  }
}
