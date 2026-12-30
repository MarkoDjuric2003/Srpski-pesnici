/** Zajednički delovi svih igara: čuvanje rezultata, naslov igre, nivo, polje za izbor pesnika. */
import { pesniciZa, type Baza } from '../../lib/kviz/pitanja';
import type { KvPesnik } from '../../lib/kviz/tipovi';
import { normalizuj } from '../../lib/pismo';
import { esc, uKlijent } from '../podaci';

export { esc, uKlijent };
/** Igra crta u `el`; funkcija koju vrati poziva se kad se igra napusti. */
export type Igra = (el: HTMLElement, b: Baza, r?: Runda) => void | (() => void);
export type Tezina = 'lakse' | 'teze';
/** Kad je igra deo velikog kviza: težina, i šta se zove na kraju, sa poenima od 0 do 10. */
export interface Runda {
  tezina: Tezina;
  kraj: (poeni: number) => void;
}

interface Sacuvano {
  najbolje: Record<string, number>;
  /** Naučene pesme: ključ → [koliko puta zaredom, dan sledećeg ponavljanja]. */
  napamet?: Record<string, [number, string]>;
  nivo?: Nivo;
  asocijacije?: number[];
  /** Započet veliki kviz: težina i poeni završenih igara. */
  veliki?: { t: Tezina; poeni: number[] };
}
export type Nivo = 'poznati' | 'svi';
const KLJUC = 'kviz';

export function ucitaj(): Sacuvano {
  try {
    const s = JSON.parse(localStorage.getItem(KLJUC) ?? '') as Sacuvano;
    if (s && typeof s.najbolje === 'object' && s.najbolje) return s;
  } catch {
    /* prazno ili neispravno */
  }
  return { najbolje: {} };
}
export function sacuvaj(izmena: (s: Sacuvano) => void): void {
  const s = ucitaj();
  izmena(s);
  try {
    localStorage.setItem(KLJUC, JSON.stringify(s));
  } catch {
    /* privatni režim */
  }
}

/** Upisuje rezultat ako je bolji; vraća rečenicu za kraj igre. */
export function rekord(kljuc: string, vrednost: number, manjeJeBolje = false): string {
  const staro = ucitaj().najbolje[kljuc];
  const bolji = staro === undefined || (manjeJeBolje ? vrednost < staro : vrednost > staro);
  if (bolji) sacuvaj((s) => (s.najbolje[kljuc] = vrednost));
  if (staro === undefined) return '';
  return bolji ? `Нови најбољи резултат, претходни је био ${staro}.` : `Најбољи резултат: ${staro}.`;
}

export const $ = <T extends HTMLElement = HTMLElement>(el: ParentNode, s: string) => el.querySelector<T>(s)!;
export const veza = (put: string, tekst: string) => `<a class="dugme" href="${esc(uKlijent(put))}">${esc(tekst)}</a>`;

export function idiNa(el: HTMLElement): void {
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
  el.focus({ preventScroll: true });
  const r = el.getBoundingClientRect();
  if (r.top < 70 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/* ---------- Nivo ---------- */

export const nivo = (): Nivo => ucitaj().nivo ?? 'poznati';
export const nivoHtml = () =>
  `<div class="kv-nivo" role="group" aria-label="Песници">${(['poznati', 'svi'] as const)
    .map((n) => `<button type="button" data-nivo="${n}" aria-pressed="${n === nivo()}">${n === 'poznati' ? 'Познати песници' : 'Сви песници'}</button>`)
    .join('')}</div>`;
/** Uključuje dugmad iz `nivoHtml`; `promena` se zove kad se izabere drugi nivo. */
export function ukljuciNivo(el: HTMLElement, promena: () => void): void {
  if (!el.querySelector('.kv-nivo')) return;
  $(el, '.kv-nivo').addEventListener('click', (e) => {
    const n = (e.target as Element).closest<HTMLElement>('[data-nivo]')?.dataset.nivo as Nivo | undefined;
    if (!n || n === nivo()) return;
    sacuvaj((s) => (s.nivo = n));
    promena();
  });
}

export const nivoHtmlZa = (r?: Runda) => (r ? '' : nivoHtml());
/** Pesnici za igru: u velikom kvizu po težini, inače po izabranom nivou. */
export const pesniciIgre = (b: Baza, r?: Runda) => pesniciZa(b, { vrsta: r ? (r.tezina === 'lakse' ? 'poznati' : 'tezi') : nivo() });
/** Dugmad na kraju igre; u velikom kvizu tu je samo prelaz na sledeću igru. */
export const krajHtml = (r: Runda | undefined, inace: string) =>
  `<div class="kv-dugmad">${r ? '<button type="button" class="dugme dugme--glavno" id="ponovo">Даље</button>' : inace}</div>`;
export function ukljuciKraj(el: HTMLElement, r: Runda | undefined, poeni: number, ponovo: () => void): void {
  $(el, '#ponovo').addEventListener('click', () => (r ? r.kraj(Math.max(0, Math.min(10, Math.round(poeni)))) : ponovo()));
}

/* ---------- Izbor pesnika kucanjem ---------- */

export const poljeHtml = (dugme = 'Погађај') =>
  `<form class="kv-polje" autocomplete="off"><label class="sr-only" for="kv-pesnik">Име песника</label>
  <input id="kv-pesnik" type="text" placeholder="Име песника" role="combobox" aria-expanded="false" aria-controls="kv-predlozi" aria-autocomplete="list" autocapitalize="off" spellcheck="false" />
  <button type="submit" class="dugme dugme--glavno">${dugme}</button>
  <ul id="kv-predlozi" role="listbox" aria-label="Песници" hidden></ul></form>`;

export function ukljuciPolje(el: HTMLElement, pesnici: KvPesnik[], izabran: (p: KvPesnik) => void): void {
  const forma = $<HTMLFormElement>(el, '.kv-polje');
  const unos = $<HTMLInputElement>(forma, 'input');
  const lista = $(forma, 'ul');
  const spisak = pesnici.map((p) => ({ p, t: normalizuj(p.ime) })).sort((a, c) => a.p.ime.localeCompare(c.p.ime, 'sr'));
  let nadjeni: KvPesnik[] = [];
  let oznacen = 0;

  const prikazi = () => {
    const q = normalizuj(unos.value);
    nadjeni = q ? spisak.filter(({ t }) => t.startsWith(q) || t.includes(' ' + q)).slice(0, 6).map((x) => x.p) : [];
    oznacen = 0;
    lista.innerHTML = nadjeni.map((p, i) => `<li role="option" id="kv-p${i}" data-i="${i}" aria-selected="${i === 0}">${esc(p.ime)}</li>`).join('');
    lista.hidden = !nadjeni.length;
    unos.setAttribute('aria-expanded', String(!!nadjeni.length));
    if (nadjeni.length) unos.setAttribute('aria-activedescendant', 'kv-p0');
    else unos.removeAttribute('aria-activedescendant');
  };
  const posalji = (p?: KvPesnik) => {
    if (!p) {
      unos.focus();
      return;
    }
    unos.value = '';
    prikazi();
    izabran(p);
  };
  unos.addEventListener('input', prikazi);
  unos.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && nadjeni.length) {
      e.preventDefault();
      oznacen = (oznacen + (e.key === 'ArrowDown' ? 1 : -1) + nadjeni.length) % nadjeni.length;
      lista.querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', String(i === oznacen)));
      unos.setAttribute('aria-activedescendant', `kv-p${oznacen}`);
    } else if (e.key === 'Escape') lista.hidden = true;
  });
  lista.addEventListener('pointerdown', (e) => e.preventDefault());
  lista.addEventListener('click', (e) => {
    const li = (e.target as Element).closest<HTMLElement>('li');
    if (li) posalji(nadjeni[Number(li.dataset.i)]);
  });
  forma.addEventListener('submit', (e) => {
    e.preventDefault();
    posalji(nadjeni[oznacen]);
  });
}

/** „1 поен“, „3 поена“, „12 поена“. */
export function broj(n: number, jedan: string, dva: string, pet: string): string {
  const d = n % 10;
  const s = n % 100;
  return `${n} ${d === 1 && s !== 11 ? jedan : d >= 2 && d <= 4 && (s < 12 || s > 14) ? dva : pet}`;
}
export const poena = (n: number) => broj(n, 'поен', 'поена', 'поена');
