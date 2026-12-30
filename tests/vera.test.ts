import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import podaci from '../src/data/vera.json' with { type: 'json' };
import { veraPesnika } from '../src/lib/vera.ts';

test('svaki zapis o veri ima pesnika na sajtu, poznatu veru, osnov i izvor', () => {
  for (const [id, z] of Object.entries(podaci as Record<string, { vera: string | null; dokaz: string; osnov: string; izvor: string }>)) {
    assert.ok(existsSync(new URL(`../src/content/pesnici/${id}.json`, import.meta.url)), id);
    assert.ok(z.vera === null || ['pravoslavna', 'katolicka', 'muslimanska', 'jevrejska'].includes(z.vera), id);
    assert.ok(['izricit', 'posredan', 'sporan'].includes(z.dokaz) && z.osnov && z.izvor.startsWith('https://'), id);
  }
});

test('bez izvora se vera ne pogađa', () => {
  assert.equal(veraPesnika('milan-rakic'), undefined);
  assert.equal(veraPesnika('stanislav-vinaver'), undefined);
  assert.equal(veraPesnika('osman-djikic'), 'muslimanska');
});
