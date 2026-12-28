import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  izParametara,
  uParametre,
  filtrirajPesme,
  filtrirajPesnike,
  trazi,
  stihoviZaPretragu,
  slicnePesme,
  prazniFilteri,
} from '../src/lib/filteri.ts';
import { normalizuj } from '../src/lib/pismo.ts';
import type { KPesma, KPesnik } from '../src/lib/tipovi.ts';

const pesnik = (id: string, od: number, doG: number, e: string, e2: string | null = null): KPesnik => ({
  id, ime: id, kratko: id, ini: 'XX', od, do: doG, odP: false, doP: false, odT: String(od), doT: String(doG),
  e, e2, mr: null, ms: null, mrN: false, msN: false,
});
const pesma = (k: string, o: Partial<KPesma> = {}): KPesma => ({
  k, p: k.split('/')[0], n: k, g: null, e: 'romantizam', r: 'lirska', v: 'ljubavna', sv: [], t: ['ljubav'], ra: ['setno'],
  ok: false, bt: false, m: [], s1: '', ...o,
});

const PESNICI = [pesnik('branko', 1824, 1853, 'romantizam'), pesnik('rakic', 1876, 1938, 'moderna'), pesnik('laza', 1841, 1910, 'romantizam', 'moderna')];
const MAPA = new Map(PESNICI.map((p) => [p.id, p]));
const PESME = [
  pesma('branko/molitva', { v: 'religiozna', t: ['bog-i-vera'], ra: ['svecano'] }),
  pesma('rakic/simonida', { e: 'moderna', v: 'misaona', sv: ['rodoljubiva'], t: ['umetnost-i-lepota'], ra: ['setno'] }),
  pesma('laza/santa', { e: 'moderna', g: 1909, t: ['ljubav', 'bog-i-vera'], ra: ['svecano', 'misticno'] }),
];

test('URL parametri: čitanje i pisanje', () => {
  const f = izParametara('?q=sivo&epoha=romantizam,moderna&tema=ljubav&od=1900&do=1840&pesnik=../x');
  assert.equal(f.q, 'sivo');
  assert.deepEqual(f.epoha, ['romantizam', 'moderna']);
  assert.deepEqual(f.pesnik, [], 'nedozvoljene vrednosti se odbacuju');
  assert.equal(f.od, 1840, 'od i do se zamenjuju ako su obrnuti');
  assert.equal(f.do, 1900);
  assert.equal(uParametre(f), '?q=sivo&epoha=romantizam,moderna&tema=ljubav&od=1840&do=1900');
  assert.equal(uParametre(prazniFilteri()), '');
});

test('filteri pesama: „ili“ unutar grupe, „и“ između grupa', () => {
  const f = { ...prazniFilteri(), tema: ['bog-i-vera', 'umetnost-i-lepota'] };
  assert.deepEqual(filtrirajPesme(PESME, MAPA, f).map((s) => s.k), ['branko/molitva', 'rakic/simonida', 'laza/santa']);
  f.rasp = ['svecano'];
  assert.deepEqual(filtrirajPesme(PESME, MAPA, f).map((s) => s.k), ['branko/molitva', 'laza/santa']);
  f.epoha = ['moderna'];
  assert.deepEqual(filtrirajPesme(PESME, MAPA, f).map((s) => s.k), ['laza/santa']);
  assert.deepEqual(filtrirajPesme(PESME, MAPA, { ...prazniFilteri(), vrsta: ['rodoljubiva'] }).map((s) => s.k), ['rakic/simonida'], 'sporedna vrsta se računa');
});

test('ukinuti filter roda: stari link „?rod=…“ se zanemaruje', () => {
  const f = izParametara('?rod=lirska&tema=ljubav');
  assert.equal(uParametre(f), '?tema=ljubav');
  assert.deepEqual(filtrirajPesme(PESME, MAPA, f).map((s) => s.k), ['laza/santa']);
});

test('spojene teme i raspoloženja: stari linkovi vode na nove oznake, bez ponavljanja', () => {
  const f = izParametara('?tema=porodica-i-dom,zavicaj-i-tudjina,mladost-i-drustvo&rasp=tuzno,pesimisticno');
  assert.equal(uParametre(f), '?tema=dom-i-zavicaj,mladost-i-veselje&rasp=tuzno');
});

test('filteri pesnika: druga epoha i raspon', () => {
  const f = { epoha: ['moderna'], tema: [], rasp: [], od: null, do: null };
  assert.deepEqual(filtrirajPesnike(PESNICI, PESME, f).map((p) => p.id), ['rakic', 'laza']);
  assert.deepEqual(filtrirajPesnike(PESNICI, PESME, { ...f, epoha: [], od: 1850, do: 1860 }).map((p) => p.id), ['branko', 'laza']);
  assert.deepEqual(filtrirajPesnike(PESNICI, PESME, { ...f, epoha: [], tema: ['umetnost-i-lepota'] }).map((p) => p.id), ['rakic']);
});

test('pretraga: oba pisma, bez dijakritika, stih', () => {
  const tekst = 'Сиво, суморно небо, ни сунца ни звезда,\nОко мене пустош';
  const { norm } = stihoviZaPretragu(tekst);
  const docs = [
    { k: 'vojislav/sivo', naslov: normalizuj('Сиво, суморно небо'), pesnik: normalizuj('Војислав Илић'), stihovi: norm },
    { k: 'rakic/iskrena', naslov: normalizuj('Искрена песма'), pesnik: normalizuj('Милан Ракић'), stihovi: [normalizuj('О склопи усне, не говори, ћути')] },
  ];
  assert.deepEqual(trazi(docs, 'суморно').map((p) => p.k), ['vojislav/sivo']);
  assert.deepEqual(trazi(docs, 'sumorno').map((p) => p.k), ['vojislav/sivo']);
  assert.deepEqual(trazi(docs, 'Rakić').map((p) => p.k), ['rakic/iskrena']);
  assert.deepEqual(trazi(docs, 'rakic').map((p) => p.k), ['rakic/iskrena']);
  const p = trazi(docs, 'ćuti');
  assert.equal(p[0].k, 'rakic/iskrena');
  assert.equal(p[0].stih, 0);
  const s = trazi(docs, 'oko mene');
  assert.equal(s[0].stih, 1);
  assert.deepEqual(trazi(docs, '   '), []);
});

test('slične pesme: zajedničke teme i raspoloženje, bez istog pesnika', () => {
  const sl = slicnePesme(PESME[0], PESME);
  assert.deepEqual(sl.map((s) => s.k), ['laza/santa']);
});
