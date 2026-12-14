import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uLatinicu, normalizuj, inicijali, imaCirilice } from '../src/lib/pismo.ts';

test('osnovna slova', () => {
  assert.equal(uLatinicu('Милан Ракић'), 'Milan Rakić');
  assert.equal(uLatinicu('Ђура Јакшић'), 'Đura Jakšić');
  assert.equal(uLatinicu('Владислав Петковић Дис'), 'Vladislav Petković Dis');
  assert.equal(uLatinicu('чешће, жуто, ђак, ћуд, шума'), 'češće, žuto, đak, ćud, šuma');
});

test('љ, њ, џ (mala)', () => {
  assert.equal(uLatinicu('љубав'), 'ljubav');
  assert.equal(uLatinicu('коњ'), 'konj');
  assert.equal(uLatinicu('џеп'), 'džep');
  assert.equal(uLatinicu('надживети'), 'nadživeti');
});

test('Љ, Њ, Џ: Lj ispred malog slova', () => {
  assert.equal(uLatinicu('Љубав'), 'Ljubav');
  assert.equal(uLatinicu('Његош'), 'Njegoš');
  assert.equal(uLatinicu('Џон'), 'Džon');
  assert.equal(uLatinicu('Петар II Петровић Његош'), 'Petar II Petrović Njegoš');
});

test('Љ, Њ, Џ: LJ u reči pisanoj velikim slovima', () => {
  assert.equal(uLatinicu('ЉУБАВ'), 'LJUBAV');
  assert.equal(uLatinicu('ЊЕГОШ'), 'NJEGOŠ');
  assert.equal(uLatinicu('ХАЏИЈА'), 'HADŽIJA');
  assert.equal(uLatinicu('КОЊ'), 'KONJ');
  assert.equal(uLatinicu('ЋИР'), 'ĆIR');
});

test('Љ kao samostalno slovo ili na kraju reči posle malog slova', () => {
  assert.equal(uLatinicu('Љ'), 'Lj');
  assert.equal(uLatinicu('аЉ'), 'aLj');
});

test('interpunkcija, brojevi i latinica ostaju isti', () => {
  assert.equal(uLatinicu('„Santa Maria della Salute“ (1909)'), '„Santa Maria della Salute“ (1909)');
  assert.equal(uLatinicu('Сиво, суморно небо…'), 'Sivo, sumorno nebo…');
  assert.equal(uLatinicu(''), '');
});

test('akcenti (kombinujući znaci) ostaju i ne smetaju pravilu za Lj/LJ', () => {
  assert.equal(uLatinicu('Љ́убав'), 'Lj́ubav');
  assert.equal(uLatinicu('ЉУ́БАВ'), 'LJÚBAV');
});

test('stara slova pre Vuka (privremena tabela)', () => {
  assert.equal(uLatinicu('свѣтъ'), 'svet');
  assert.equal(uLatinicu('Сербія'), 'Serbija'); // і → i, я → ja
});

test('normalizacija: oba pisma i bez dijakritika daju isto', () => {
  const ocekivano = 'djura jaksic';
  assert.equal(normalizuj('Ђура Јакшић'), ocekivano);
  assert.equal(normalizuj('Đura Jakšić'), ocekivano);
  assert.equal(normalizuj('djura jaksic'), ocekivano);
  assert.equal(normalizuj('DJURA JAKSIC'), ocekivano);
});

test('normalizacija: č ć š ž dž', () => {
  assert.equal(normalizuj('Чачак'), 'cacak');
  assert.equal(normalizuj('Ćuprija'), 'cuprija');
  assert.equal(normalizuj('ЏЕП'), 'dzep');
  assert.equal(normalizuj('žuto šuma'), 'zuto suma');
});

test('normalizacija: interpunkcija, navodnici i razmaci', () => {
  assert.equal(normalizuj('  „Искрена   песма“!  '), 'iskrena pesma');
  assert.equal(normalizuj('Сиво, суморно небо'), 'sivo sumorno nebo');
  assert.equal(normalizuj('Ђулићи увеоци — XX'), 'djulici uveoci xx');
});

test('inicijali za okvir portreta', () => {
  assert.equal(inicijali('Милан Ракић'), 'МР');
  assert.equal(inicijali('Петар II Петровић Његош'), 'ПП');
  assert.equal(inicijali('Стеван М. Луковић'), 'СЛ');
  assert.equal(inicijali('Јован Јовановић Змај'), 'ЈЈ');
  assert.equal(inicijali('Никола I Петровић Његош'), 'НП');
});

test('imaCirilice', () => {
  assert.equal(imaCirilice('Милан'), true);
  assert.equal(imaCirilice('Milan'), false);
});
