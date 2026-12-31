/** Polje za izbor pesnika (components/TraziPesnika.astro): kucanje imena ili spisak svih pesnika po epohama. */
import { esc } from './podaci';
import { normalizuj } from '../lib/pismo';

export interface GrupaPesnika {
  naziv: string;
  boja: string;
  /** `html` je dugme ili veza za tog pesnika. */
  pesnici: { ime: string; html: string }[];
}

export function poljePesnika(trazi: HTMLElement, epohe: GrupaPesnika[]): void {
  const polje = trazi.querySelector<HTMLInputElement>('input')!;
  const predlozi = trazi.querySelector<HTMLUListElement>('.predlozi')!;
  const indeks = epohe.flatMap((e) => e.pesnici).map((p) => ({ p, n: normalizuj(p.ime) }));
  const stavka = (p: { html: string }) => `<li>${p.html}</li>`;
  const sviPesnici = epohe
    .filter((e) => e.pesnici.length)
    .map((e) => `<li class="grupa" style="--boja-epohe:${e.boja}">${esc(e.naziv)}</li>${e.pesnici.map(stavka).join('')}`)
    .join('');

  polje.addEventListener('input', () => {
    predlozi.className = 'predlozi';
    const q = normalizuj(polje.value);
    if (!q) {
      predlozi.hidden = true;
      return;
    }
    const nadjeni = indeks
      .filter((x) => q.split(' ').every((r) => x.n.split(' ').some((w) => w.startsWith(r))) || x.n.includes(q))
      .slice(0, 7);
    predlozi.innerHTML = nadjeni.length ? nadjeni.map((x) => stavka(x.p)).join('') : '<li class="nema">Нема песника са тим именом.</li>';
    predlozi.hidden = false;
  });

  const otvoriSve = () => {
    if (polje.value.trim()) return;
    predlozi.innerHTML = sviPesnici;
    predlozi.className = 'predlozi svi';
    predlozi.hidden = false;
  };
  polje.addEventListener('focus', otvoriSve);
  polje.addEventListener('click', otvoriSve);
  trazi
    .querySelector('.trazi__strelica')!
    .addEventListener('click', () => (predlozi.hidden ? (polje.focus(), otvoriSve()) : (predlozi.hidden = true)));
  document.addEventListener('click', (e) => {
    if (!trazi.contains(e.target as Node)) predlozi.hidden = true;
  });
  polje.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      predlozi.querySelector<HTMLElement>('a, button')?.click();
    }
  });
}
