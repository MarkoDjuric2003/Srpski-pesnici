import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pocetakPesme } from '../src/lib/pesma-dana.ts';

test('početak pesme: cele strofe do bar 4 stiha', () => {
  assert.deepEqual(pocetakPesme('а\nб\nв\nг\n\nд'), ['а', 'б', 'в', 'г']);
  assert.deepEqual(pocetakPesme('а\nб\n\nв\nг\n\nд'), ['а', 'б', '', 'в', 'г']);
});

test('početak pesme: duga strofa se seče, moto se ne broji', () => {
  assert.deepEqual(pocetakPesme('1\n2\n3\n4\n5\n6\n7\n8\n9'), ['1', '2', '3', '4']);
  assert.deepEqual(pocetakPesme('мото\n\n1\n2\n3\n4\n\n5'), ['мото', '', '1', '2', '3', '4']);
});
