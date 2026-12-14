/** Čitanje podataka koje je stranica upisala pri build-u (<script id="podaci">). */
import type { KPodaci, KPesnik, KEpoha, KMesto, KStavka } from '../lib/tipovi';

export interface Podaci extends KPodaci {
  pesnikPo: Map<string, KPesnik>;
  epohaPo: Map<string, KEpoha>;
  mestoPo: Map<string, KMesto>;
  temaPo: Map<string, KStavka>;
  raspPo: Map<string, KStavka>;
  vrstaPo: Map<string, KStavka>;
  rodPo: Map<string, KStavka>;
  /** Redosled pesnika po godini rođenja (za sortiranje). */
  redPesnika: Map<string, number>;
}

let kes: Podaci | null = null;

export function podaci(): Podaci {
  if (kes) return kes;
  const el = document.getElementById('podaci');
  if (!el?.textContent) throw new Error('Нема података на страници (#podaci).');
  const d = JSON.parse(el.textContent) as KPodaci;
  const po = <T extends { id: string }>(l: T[]) => new Map(l.map((x) => [x.id, x]));
  kes = {
    ...d,
    pesnikPo: po(d.pesnici),
    epohaPo: po(d.epohe),
    mestoPo: po(d.mesta),
    temaPo: po(d.teme),
    raspPo: po(d.raspolozenja),
    vrstaPo: po(d.vrste),
    rodPo: po(d.rodovi),
    redPesnika: new Map(d.pesnici.map((p, i) => [p.id, i])),
  };
  return kes;
}

/** Osnova sajta („/Srpski-pesnici/“), iz atributa <html data-baza>, ili iz putanje ka skripti. */
export function baza(): string {
  return document.documentElement.dataset.baza ?? '/';
}

/** Putanja unutar sajta sa osnovom. */
export function uKlijent(putanja: string): string {
  return baza().replace(/\/$/, '') + (putanja.startsWith('/') ? putanja : '/' + putanja);
}

/** Bezbedno ubacivanje teksta u HTML. */
export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
