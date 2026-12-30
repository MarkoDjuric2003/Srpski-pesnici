/** Pesme dana posle dana koji su upisani na početnu (/podaci/dani.json); stihovi se uzimaju iz stihovi.json. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { kljucPesme } from '../../lib/klijent-podaci';
import { kandidatiZaDan } from '../../lib/dani';
import { sazmiDane } from '../../lib/sazmi';

export const GET: APIRoute = async () => {
  const stihovi = Object.fromEntries(
    (await getCollection('pesme')).map((e) => [kljucPesme(e), (e.body ?? '').split('\n').map((s) => s.trim()).filter(Boolean)]),
  );
  return new Response(JSON.stringify(sazmiDane(await kandidatiZaDan(), stihovi)), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
