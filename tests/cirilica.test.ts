import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { uCirilicu } from '../scripts/lib/cirilica.mjs';
import { uLatinicu } from '../src/lib/pismo.ts';
import { procitajPesmu } from '../scripts/lib/frontmatter.mjs';

test('dvoslovi, velika slova, apostrof i akcenti', () => {
  assert.equal(uCirilicu('Ljubmira, rasrdžbi, Njega, čeljadi'), 'Љубмира, расрџби, Њега, чељади');
  assert.equal(uCirilicu("nepri'ateljim hod'"), "непри'атељим ход'");
  assert.equal(uCirilicu('mâ kô rádi'), 'ма\u0302 ко\u0302 ра\u0301ди');
  assert.equal(uCirilicu('I meni, XXI'), 'И мени, XXI');
});

test('strani delovi ostaju latinicom, sumnjivi dvoslovi se prijavljuju', () => {
  assert.equal(uCirilicu('"De profundis". Psal. 129.', ['De profundis']), '"De profundis". Псал. 129.');
  assert.throws(() => uCirilicu('nadživeti'));
  assert.throws(() => uCirilicu('Wien'));
});

test('ćirilične pesme iz latiničnih izvora odgovaraju izvoru stih po stih', () => {
  const folder = new URL('../scripts/klasifikacija/', import.meta.url);
  let broj = 0;
  for (const f of readdirSync(folder).filter((x) => x.endsWith('.json'))) {
    for (const z of JSON.parse(readFileSync(new URL(f, folder), 'utf8'))) {
      if (z.bez_teksta) continue;
      const izvor = readFileSync(new URL(`../scripts/preuzimanje/tekstovi/${z.pesnik}/${z.tekst_iz ?? z.id}.txt`, import.meta.url), 'utf8');
      if (/[Ѐ-ӿ]/.test(izvor)) continue;
      const { telo } = procitajPesmu(readFileSync(new URL(`../src/content/pesme/${z.pesnik}/${z.id}.md`, import.meta.url), 'utf8'));
      assert.ok(/[Ѐ-ӿ]/.test(telo), `${z.id} nije ćirilicom`);
      const a = izvor.normalize('NFC').replace(/[`´]/g, '’').replace(/\s+/g, ' ').trim();
      const b = uLatinicu(telo).normalize('NFC').replace(/\s+/g, ' ').trim();
      // Velika dopuna: ispod i iznad pesme u izvoru mogu da stoje naslov, datum ili napomena.
      assert.ok(z.ukloni_kraj === undefined ? a.endsWith(b) : a.includes(b), z.id);
      broj++;
    }
  }
  assert.ok(broj >= 10);
});
