/**
 * Stihovi svih pesama (za pretragu po stihu), kao /podaci/stihovi.json.
 * Ključ je „pesnik/pesma“, vrednost niz stihova (bez praznih redova). Pesme bez teksta se izostavljaju.
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { kljucPesme } from '../../lib/klijent-podaci';

export const GET: APIRoute = async () => {
  const pesme = await getCollection('pesme');
  const izlaz: Record<string, string[]> = {};
  for (const e of pesme.sort((a, b) => kljucPesme(a).localeCompare(kljucPesme(b)))) {
    if (e.data.bez_teksta) continue;
    izlaz[kljucPesme(e)] = (e.body ?? '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return new Response(JSON.stringify(izlaz), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
