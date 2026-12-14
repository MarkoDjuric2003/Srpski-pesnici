/** Pitanja za kviz (/podaci/kviz.json), napravljena iz podataka pri build-u. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { klijentPodaci, kljucPesme } from '../../lib/klijent-podaci';
import { napraviPitanja, type RucnoPitanje } from '../../lib/kviz';
import rucna from '../../data/kviz-rucna.json';

export const GET: APIRoute = async () => {
  const [podaci, pesme] = await Promise.all([klijentPodaci(), getCollection('pesme')]);
  const stihovi: Record<string, string[]> = {};
  const izbegni: Record<string, string[]> = {};
  for (const e of pesme) {
    if (e.data.bez_teksta || e.data.pismo !== 'cir') continue;
    // Reči navedene u napomeni (npr. greške iz izvora) ne nude se u „dopuni stih“.
    const navodi = [...(e.data.napomena ?? '').matchAll(/„([^“]+)“/g)].map((m) => m[1]);
    if (navodi.length) izbegni[kljucPesme(e)] = navodi;
    stihovi[kljucPesme(e)] = (e.body ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
  }
  const pitanja = napraviPitanja({ podaci, stihovi, rucna: rucna as RucnoPitanje[], izbegni });
  return new Response(JSON.stringify({ pitanja }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
