/**
 * Pesma dana: ista za sve čitaoce istog dana (po beogradskom vremenu), bez servera.
 * Dan se pretvara u broj dana od 1. 1. 1970, pa se množi brojem uzajamno prostim sa brojem pesama,
 * tako da se uzastopni dani razlikuju i da se sve pesme obiđu pre ponavljanja.
 */

function nzd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Datum „YYYY-MM-DD“ u zadatoj vremenskoj zoni. */
export function danasISO(datum: Date = new Date(), zona = 'Europe/Belgrade'): string {
  const delovi = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(datum);
  const v = (t: string) => delovi.find((p) => p.type === t)!.value;
  return `${v('year')}-${v('month')}-${v('day')}`;
}

/** Indeks pesme dana za datum „YYYY-MM-DD“ i n pesama. */
export function indeksDana(iso: string, n: number): number {
  if (n <= 0) return -1;
  const [g, m, d] = iso.split('-').map(Number);
  const dan = Math.floor(Date.UTC(g, m - 1, d) / 86400000);
  let k = 37;
  while (nzd(k, n) !== 1) k++;
  return (((dan * k + 11) % n) + n) % n;
}

/**
 * Početak pesme za karticu na početnoj: cele strofe dok se ne skupe bar 4 stiha.
 * Predugačka strofa se seče na 4 stiha, a usamljeni red na početku (moto, posveta) se ne broji.
 * Prazan red u nizu označava razmak između strofa.
 */
export function pocetakPesme(tekst: string, najmanje = 4, najvise = 8): string[] {
  const strofe = tekst
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((s) => s.split('\n').map((r) => r.trim()).filter(Boolean))
    .filter((s) => s.length > 0);
  const redovi: string[] = [];
  let stihova = 0;
  for (const strofa of strofe) {
    if (stihova >= najmanje || redovi.length >= najvise) break;
    const deo = redovi.length + strofa.length > najvise ? strofa.slice(0, najmanje) : strofa;
    if (redovi.length) redovi.push('');
    redovi.push(...deo);
    if (strofa.length > 1) stihova += deo.length;
  }
  return redovi;
}
