import test from 'node:test';
import assert from 'node:assert/strict';
import { SIRINA, VISINA, rasporedi } from '../src/lib/nebo-raspored.ts';

const epohe = [4, 8, 14, 38, 25, 42, 16].map((n, i) => ({
  id: `epoha${i}`,
  zvezde: Array.from({ length: n }, (_, k) => ({ id: `pesnik-${i}-${k}`, r: 2 + ((k * 7) % 9) })),
}));

test('nebo: raspored je isti pri svakoj izgradnji', () => {
  assert.deepEqual([...rasporedi(epohe)], [...rasporedi(epohe)]);
});

test('nebo: sve zvezde su na nebu, van naslova i dovoljno razmaknute za klik', () => {
  const t = [...rasporedi(epohe).values()];
  assert.equal(t.length, 147);
  for (const p of t) {
    assert.ok(p.x > 30 && p.x < SIRINA - 30 && p.y > 90 && p.y < VISINA - 60, JSON.stringify(p));
    assert.ok(p.x > 590 || p.y > 230, 'zvezda na naslovu');
  }
  for (let i = 0; i < t.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(t[i].x - t[j].x, t[i].y - t[j].y) >= 36);
});
