import { test } from 'node:test';
import assert from 'node:assert/strict';
import { godinaTekst, zivotTekst, mestoTekst, kratkaImena, imenaNaLiniji } from '../src/lib/pesnici.ts';
import { slug } from '../src/lib/pismo.ts';

test('slug: latinica bez dijakritika', () => {
  assert.equal(slug('Милан Ракић'), 'milan-rakic');
  assert.equal(slug('Ђура Јакшић'), 'djura-jaksic');
  assert.equal(slug('Петар II Петровић Његош'), 'petar-ii-petrovic-njegos');
  assert.equal(slug('Стеван М. Луковић'), 'stevan-m-lukovic');
  assert.equal(slug('Искрена песма'), 'iskrena-pesma');
  assert.equal(slug('Santa Maria della Salute'), 'santa-maria-della-salute');
  assert.equal(slug('Сиво, суморно небо'), 'sivo-sumorno-nebo');
});

test('godine i život', () => {
  assert.equal(godinaTekst({ godina: 1876, priblizno: false }), '1876');
  assert.equal(godinaTekst({ godina: 1680, priblizno: true, tekst: 'око 1680' }), 'око 1680');
  assert.equal(godinaTekst({ godina: 1871, priblizno: true }), 'око 1871');
  assert.equal(zivotTekst({ godina: 1876, priblizno: false }, { godina: 1938, priblizno: false }), '1876–1938');
  assert.equal(
    zivotTekst({ godina: 1680, priblizno: true, tekst: 'око 1680' }, { godina: 1749, priblizno: true, tekst: 'после 1749' }),
    'око 1680 – после 1749',
  );
});

test('mesto', () => {
  assert.equal(mestoTekst({ naziv: 'Заблаће', odrednica: 'код Чачка' }), 'Заблаће (код Чачка)');
  assert.equal(mestoTekst({ naziv: 'Нови Сад' }, true), 'Нови Сад (?)');
  assert.equal(mestoTekst(null), 'место непознато');
});

test('kratka imena za liniju (kao na mokapu, sa inicijalom kad se ponavlja)', () => {
  const m = kratkaImena([
    { id: 'a', ime: 'Јован Јовановић Змај' },
    { id: 'b', ime: 'Јован Илић' },
    { id: 'c', ime: 'Драгутин Илић' },
    { id: 'd', ime: 'Владислав Петковић Дис' },
  ]);
  assert.equal(m.get('a'), 'Змај');
  assert.equal(m.get('b'), 'Ј. Илић');
  assert.equal(m.get('c'), 'Д. Илић');
  assert.equal(m.get('d'), 'Дис');
});

test('imena na liniji: jasna i jedinstvena', () => {
  const m = imenaNaLiniji([
    { id: 'rastko-petrovic', ime: 'Растко Петровић' },
    { id: 'vladislav-petkovic-dis', ime: 'Владислав Петковић Дис' },
  ]);
  assert.equal(m.get('rastko-petrovic'), 'Растко Петровић');
  assert.equal(m.get('vladislav-petkovic-dis'), 'Дис');
});
