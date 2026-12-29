// How a person moves: the same for me, for a friend's page and for the helpers of the computer.
import { speedOf } from './data.js'; import { hyp } from './space.js';
export const ROLL = .5, ROLLCD = 1.15;
// i: { x, z: where to (world, at most 1 long), run, aim, roll }
export function walk(p, i, dt, sp) {
  p.vx ??= 0; p.vz ??= 0; p.kx ??= 0; p.kz ??= 0; p.rollT = Math.max(0, (p.rollT || 0) - dt); p.rollC = Math.max(0, (p.rollC || 0) - dt); if (p.st > 1) { p.vx = p.vz = p.mv = 0; return; }
  let x = i.x, z = i.z; const l = hyp(x, z); if (l > 1) { x /= l; z /= l; } const on = l > .1; if (i.roll && !p.rollC && !p.st && !p.carry) { p.rollT = ROLL; p.rollC = ROLLCD; p.rx = on ? x / Math.min(1, l) : Math.sin(p.yaw); p.rz = on ? z / Math.min(1, l) : Math.cos(p.yaw); }
  p.roll = p.rollT > .08; p.run = !!(i.run && on && !p.st && !p.roll && !i.aim); const v = p.st ? .75 : 4.2 * speedOf(p) * (p.run ? 1.5 : i.aim ? .6 : 1) * (p.carry ? .74 : 1), a = 1 - Math.exp(-dt * 13); if (p.rollT > 0) { p.vx = p.rx * 9.4 * (.45 + p.rollT / ROLL * .75); p.vz = p.rz * 9.4 * (.45 + p.rollT / ROLL * .75); } else { p.vx += (x * v - p.vx) * a; p.vz += (z * v - p.vz) * a; }
  const x0 = p.x, z0 = p.z; p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt; const k = Math.exp(-dt * 6); p.kx *= k; p.kz *= k; sp.keep(p, .34); p.mv = dt ? Math.min(9, hyp(p.x - x0, p.z - z0) / dt) : 0;
}
