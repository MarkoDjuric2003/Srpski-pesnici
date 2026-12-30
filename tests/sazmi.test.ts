import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sazmiPodatke, raspakujPodatke, sazmiDane, raspakujDan, sazmiKljuceve, raspakujKljuceve, sazmiZivot, raspakujZivot, type Kandidat } from '../src/lib/sazmi.ts';
import type { KPesma, KPodaci } from '../src/lib/tipovi.ts';

const pesma = (k: string, o: Partial<KPesma> = {}): KPesma => ({
  k, p: k.split('/')[0], n: `Наслов ${k}`, g: null, e: 'moderna', r: 'lirska', v: 'misaona', sv: [], t: ['ljubav'], ra: ['setno'], ok: false, bt: false, m: [], ...o,
});

test('podaci su isti posle sažimanja i raspakivanja', () => {
  const d = {
    epohe: [], rodovi: [], vrste: [], teme: [], raspolozenja: [], mesta: [], pesnici: [],
    pesme: [
      pesma('a-b/x', { g: 1903, sv: ['ljubavna', 'misaona'], ok: true }),
      pesma('a-b/y-z', { bt: true, m: ['sava', 'dunav'] }),
      pesma('c/x', { ok: true, bt: true, t: ['ljubav', 'smrt'], ra: [] }),
    ],
  } as KPodaci;
  assert.deepEqual(raspakujPodatke(JSON.parse(JSON.stringify(sazmiPodatke(d)))), d);
});

test('pesma dana se sastavlja iz stihova', () => {
  const lista: Kandidat[] = [
    { k: 'a/x', n: 'Х', p: 'А', g: '1–2', e: 'модерна', b: '#fff', s: ['исти', 'исти', '', 'други'], o: ['в', 'т', 'р'] },
    { k: 'a/y', n: 'У', p: 'А', g: '1–2', e: 'модерна', b: '#fff', s: ['један'], o: ['в', 'т2', 'р'] },
  ];
  const stihovi = { 'a/x': ['исти', 'исти', 'други', 'трећи'], 'a/y': ['један'] };
  const s = JSON.parse(JSON.stringify(sazmiDane(lista, stihovi)));
  lista.forEach((x, i) => assert.deepEqual(raspakujDan(s, i, x.k, stihovi), x));
});

test('ključevi su isti posle sažimanja', () => {
  const k = ['a/x', 'a/y-z', 'b/x'];
  assert.deepEqual(raspakujKljuceve(sazmiKljuceve(k)), k);
});

test('život pesnika je isti posle sažimanja', () => {
  const epohe = [{ id: 'realizam' }, { id: 'moderna' }];
  const veza = (id: string) => `/pesnici/${id}/`;
  const o = { id: 'a', ime: 'Милан Ракић', k: 'Ракић', od: 1876, do: 1938, z: '1876–1938', e: 'moderna', href: '/pesnici/a/' };
  for (const p of [o, { ...o, k: 'М. Ракић' }, { ...o, z: 'око 1876 – 1938' }, { ...o, k: 'М.', z: 'непознато – 1938', e: 'realizam' }]) {
    assert.deepEqual(raspakujZivot(JSON.parse(JSON.stringify(sazmiZivot(p, epohe))), epohe, veza), p);
  }
});
