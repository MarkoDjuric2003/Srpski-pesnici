/** Podaci za igre na strani /kviz/ (/podaci/kviz.json), napravljeni iz pesama pri build-u. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { klijentPodaci, kljucPesme } from '../../lib/klijent-podaci';
import { pripremi } from '../../lib/kviz/priprema';
import poznati from '../../data/kviz/poznati.json';
import napamet from '../../data/kviz/napamet.json';
import asocijacije from '../../data/kviz/asocijacije.json';

export const GET: APIRoute = async () => {
  const [podaci, pesme] = await Promise.all([klijentPodaci(), getCollection('pesme')]);
  const strofe: Record<string, string[][]> = {};
  const izbegni: Record<string, string[]> = {};
  for (const e of pesme) {
    if (e.data.bez_teksta || e.data.pismo !== 'cir') continue;
    const k = kljucPesme(e);
    const navodi = [...(e.data.napomena ?? '').matchAll(/„([^“]+)“/g)].map((m) => m[1]);
    if (navodi.length) izbegni[k] = navodi;
    strofe[k] = (e.body ?? '')
      .replace(/\r/g, '')
      .split(/\n\s*\n/)
      .map((s) => s.split('\n').map((r) => r.trim()).filter(Boolean))
      .filter((s) => s.length);
  }
  const d = pripremi({ podaci, strofe, izbegni, poznati, napamet, asocijacije });
  return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
