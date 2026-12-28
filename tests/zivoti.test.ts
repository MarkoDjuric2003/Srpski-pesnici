import { test } from 'node:test';
import assert from 'node:assert/strict';
import { godineZivota, najbliziSavremenici, podeliStrane, uSlobodneRedove } from '../src/lib/zivoti.ts';

const z = (id: string, e: string, od: number, doG: number) => ({ id, e, od, do: doG });
const svi = [z('a', 'rom', 1810, 1880), z('b', 'rom', 1820, 1890), z('c', 'mod', 1870, 1930), z('d', 'bar', 1589, 1638)];

test('strane: svako je na tačno jednoj, epoha se ne deli', () => {
  const { gore, dole } = podeliStrane(svi);
  assert.deepEqual([...gore, ...dole].map((p) => p.id).sort(), ['a', 'b', 'c', 'd']);
  assert.equal(gore.includes(svi[0]!), gore.includes(svi[1]!));
  assert.notEqual(gore.includes(svi[0]!), gore.includes(svi[2]!));
});

test('strane: jedna epoha se deli naizmenično', () => {
  const { gore, dole } = podeliStrane(svi.slice(0, 2));
  assert.deepEqual([gore.length, dole.length], [1, 1]);
});

test('godine života: seku se na izabrani period', () => {
  const g = godineZivota(svi, 1600, 1620);
  assert.equal(Math.min(...g), 1600);
  assert.equal(Math.max(...g), 1620);
});

test('savremenici: samo oni koji su živeli u isto vreme, najduže zajedno prvi', () => {
  assert.deepEqual(najbliziSavremenici(svi[0]!, svi).map((p) => p.id), ['b', 'c']);
});

test('redovi: bez preklapanja i kad stavke nisu poređane po položaju', () => {
  const { red } = uSlobodneRedove([{ x: 50, w: 30 }, { x: 0, w: 40 }, { x: 60, w: 10 }]);
  assert.deepEqual(red, [0, 0, 1]);
});
