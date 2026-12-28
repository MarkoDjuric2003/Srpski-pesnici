import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motivPesme, BEZ_CRKVE } from '../src/lib/crtez.ts';

test('crkva se ne bira sama kod pesnika muslimana i katolika', () => {
  const tekst = 'манастир црква крст звоно гроб олтар икона';
  for (const pesnik of BEZ_CRKVE) {
    assert.notEqual(motivPesme('otadzbina-i-istorija', tekst, 'Црква', `${pesnik}/proba`), 'manastir');
    assert.notEqual(motivPesme('otadzbina-i-istorija', '', '', `${pesnik}/proba`), 'manastir');
  }
  assert.equal(motivPesme('otadzbina-i-istorija', tekst, 'Црква', 'milan-rakic/proba'), 'manastir');
});

test('ručni izbor ima prednost nad rečima', () => {
  assert.equal(motivPesme('ljubav', 'гроб гроб гроб', 'Непознатој', 'sima-milutinovic-sarajlija/nepoznatoj'), 'ruza');
});

test('„ратар“ nije rat, a „вишњи“ nije višnja', () => {
  assert.equal(motivPesme('drustvo-i-vlast', 'ратар ратара ратар', '', 'x/y'), 'kruna');
  assert.equal(motivPesme('bog-i-vera', 'вишњи вишњи вишњега', '', 'x/y'), 'sveca');
});
