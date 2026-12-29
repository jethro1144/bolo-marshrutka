import test from 'node:test'; import assert from 'node:assert/strict';
import { MAP_IDS, openMap } from '../src/maps.js'; import { Field, solid, shove, hitBox, hitFoe, near, turn, Space } from '../src/space.js';
for (const id of MAP_IDS) test(`${id}: every place can be reached on foot`, () => {
  const m = openMap(id), f = new Field(m.space).aim(m.start[0], m.start[1]), ok = (n, x, z) => assert.ok(f.far(x, z) < 200, `${n} ${x} ${z}: ${f.far(x, z)}`); assert.equal(m.space.block[m.space.cell(m.start[0], m.start[1])], 0, 'the start is free');
  m.spawns.forEach((s) => ok('spawn', s.x, s.z)); m.parcels.forEach(([x, z]) => { ok('parcel', x, z); assert.equal(m.space.block[m.space.cell(x, z)], 0, `parcel ${x} ${z} stands in something`); }); (m.cans || []).forEach(([x, z]) => { ok('can', x, z); assert.equal(m.space.block[m.space.cell(x, z)], 0, `can ${x} ${z}`); }); (m.holds || []).forEach((h) => ok('hold', h.x, h.z)); const b = m.space.spot(...m.bossAt); ok('boss', b.x, b.z);
  for (const s of m.spawns) assert.ok(Math.hypot(s.x - m.start[0], s.z - m.start[1]) > 12, `a spawn is too near to the start: ${s.x} ${s.z}`);
  const v = m.van.at; if (!m.van.stays) for (let a = -2.6; a <= 2.6; a += 1.3) assert.equal(m.space.block[m.space.cell(v[0] + Math.sin(v[2]) * a, v[1] + Math.cos(v[2]) * a)], 0, 'the van has room to stand');
});
test('a turned box pushes a circle out and stops a ray', () => {
  const b = solid(2, 3, 4, 1, 2, .7), p = { x: 2.1, z: 3.1 }; assert.ok(shove(b, p, .4)); assert.ok(!shove(b, { ...p }, .399), 'free after one push'); assert.ok(Number.isFinite(hitBox(b, 2, 1, -10, 0, 0, 1))); assert.equal(hitBox(b, 2, 3, -10, 0, 0, 1), Infinity, 'over the top');
});
test('head, body and past', () => { const z = { x: 0, z: 10 }; assert.equal(hitFoe(z, .36, 1, 0, 1.55, 0, 0, 0, 1).head, true); assert.equal(hitFoe(z, .36, 1, 0, 1, 0, 0, 0, 1).head, false); assert.equal(hitFoe(z, .36, 1, .6, 1, 0, 0, 0, 1), null); assert.equal(hitFoe(z, .36, 1, 0, 1, 0, 0, 0, -1), null); });
test('angles take the short way', () => { assert.ok(Math.abs(near(3, -3) - .283) < .01); assert.ok(Math.abs(turn(3, -3, .5) - 3.1416) < .01); });
test('a walk straight on stops at a wall', () => { const s = new Space([10, 10], [solid(0, 0, 4, 1, 2)]); assert.equal(s.walk(0, -4, 0, 4), false); assert.equal(s.walk(-6, -4, -6, 4), true); });
