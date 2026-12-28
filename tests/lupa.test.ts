import { test } from 'node:test';
import assert from 'node:assert/strict';
import { napraviSkalu, promeniIzbor } from '../src/lib/lupa.ts';

const barokIRomantizam = [1589, 1592, 1606, 1675, 1680, 1791, 1810, 1824, 1846];

test('skala: prazno vreme postaje kratak prekid', () => {
  const s = napraviSkalu(barokIRomantizam);
  assert.equal(s.delovi.length, 3);
  assert.deepEqual(s.prekidi.map((p) => p.godina), [69, 111]);
  assert.ok(s.prekidi.every((p) => p.x1 - p.x0 <= 0.0601));
});

test('skala: godina → položaj → godina', () => {
  const s = napraviSkalu(barokIRomantizam);
  for (const g of barokIRomantizam) assert.equal(s.uGodinu(s.uX(g)), g);
  assert.equal(s.uX(s.min), 0);
  assert.equal(s.uX(s.max), 1);
});

test('skala: položaj stalno raste, i kroz prekid', () => {
  const s = napraviSkalu(barokIRomantizam);
  for (let g = s.min; g < s.max; g++) assert.ok(s.uX(g + 1) > s.uX(g), String(g));
});

test('skala: jedan pesnik i prazan spisak ne prave grešku', () => {
  const s = napraviSkalu([1806]);
  assert.ok(s.uX(1806) > 0.4 && s.uX(1806) < 0.6);
  assert.ok(napraviSkalu([]).max > 0);
});

test('izbor epoha: dodavanje, sklanjanje, sve', () => {
  const r = ['barok', 'romantizam', 'moderna'];
  assert.deepEqual(promeniIzbor([], 'romantizam', r), ['romantizam']);
  assert.deepEqual(promeniIzbor(['romantizam'], 'barok', r), ['barok', 'romantizam']);
  assert.deepEqual(promeniIzbor(['romantizam'], 'romantizam', r), []);
  assert.deepEqual(promeniIzbor(['barok', 'romantizam'], 'moderna', r), []);
});
