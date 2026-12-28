/**
 * Filteri na telefonu: dugme (Епоха, Тема…) otvara prozor sa spiskom, stavke se štikliraju,
 * a rezultati iza prozora se menjaju odmah. Spisak se pravi od filtera koji su već na strani,
 * pa se nazivi i dostupne stavke pišu samo na jednom mestu.
 */
import { LISTE, type Filteri, type ListaFiltera } from '../lib/filteri';

interface Stavka {
  id: string;
  naziv: string;
  boja?: string;
  onemoguceno: boolean;
}
interface Veza {
  stanje: () => Filteri;
  promeni: (novo: Partial<Filteri>) => void;
}

export function pokreniProzor(koren: HTMLElement, { stanje, promeni }: Veza) {
  const prozor = koren.querySelector<HTMLDialogElement>('.prozor')!;
  const naslov = prozor.querySelector<HTMLElement>('h2')!;
  const spisak = prozor.querySelector<HTMLElement>('.prozor__spisak')!;
  const ponisti = prozor.querySelector<HTMLButtonElement>('[data-ponisti]')!;
  const rezultat = prozor.querySelector<HTMLButtonElement>('[data-rezultat]')!;
  const dugmad = [...koren.querySelectorAll<HTMLButtonElement>('[data-izbor]')];
  let grupa: ListaFiltera = 'epoha';

  /** Grupe stavki: pesnici su podeljeni po epohama, ostalo je jedan spisak bez naslova. */
  function stavke(g: ListaFiltera): { naziv: string; stavke: Stavka[] }[] {
    if (g === 'pesnik') {
      return [...koren.querySelectorAll<HTMLOptGroupElement>('#pesnik optgroup')].map((o) => ({
        naziv: o.label,
        stavke: [...o.querySelectorAll('option')].map((x) => ({ id: x.value, naziv: x.textContent!.trim(), onemoguceno: false })),
      }));
    }
    const dugmad = [...koren.querySelectorAll<HTMLButtonElement>(`fieldset[data-grupa="${g}"] button[data-id]`)];
    return [
      {
        naziv: '',
        stavke: dugmad.map((b) => ({
          id: b.dataset.id!,
          naziv: b.textContent!.trim(),
          boja: b.style.getPropertyValue('--boja-epohe') || undefined,
          onemoguceno: b.disabled,
        })),
      },
    ];
  }

  function otvori(dugme: HTMLButtonElement) {
    grupa = dugme.dataset.izbor as ListaFiltera;
    naslov.textContent = dugme.querySelector('span')!.textContent;
    const izabrano = stanje()[grupa];
    spisak.replaceChildren(
      ...stavke(grupa).flatMap((deo) => {
        const redovi: HTMLElement[] = deo.stavke.map((s) => {
          const red = document.createElement('label');
          const kutija = document.createElement('input');
          kutija.type = 'checkbox';
          kutija.value = s.id;
          kutija.checked = izabrano.includes(s.id);
          kutija.disabled = s.onemoguceno;
          if (s.boja) red.style.setProperty('--boja-epohe', s.boja);
          red.append(kutija, s.naziv);
          return red;
        });
        if (deo.naziv) {
          const h = document.createElement('h3');
          h.textContent = deo.naziv;
          redovi.unshift(h);
        }
        return redovi;
      }),
    );
    ponisti.disabled = izabrano.length === 0;
    prozor.showModal();
    // Fokus na spisak (ne na ×), da se ne iscrta okvir oko dugmeta čim se otvori.
    spisak.focus();
    spisak.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
  }

  dugmad.forEach((b) => b.addEventListener('click', () => otvori(b)));
  spisak.addEventListener('change', () => {
    promeni({ [grupa]: [...spisak.querySelectorAll<HTMLInputElement>('input:checked')].map((x) => x.value) } as Partial<Filteri>);
  });
  ponisti.addEventListener('click', () => {
    spisak.querySelectorAll<HTMLInputElement>('input:checked').forEach((x) => (x.checked = false));
    promeni({ [grupa]: [] } as Partial<Filteri>);
  });
  prozor.addEventListener('click', (e) => {
    // Dodir na zatamnjeni deo (sam dialog, van sadržaja) takođe zatvara.
    const r = prozor.getBoundingClientRect();
    if ((e.target as Element).closest('[data-zatvori]') || (e.target === prozor && e.clientY < r.top)) prozor.close();
  });
  prozor.addEventListener('close', () => (document.documentElement.style.overflow = ''));
  // Ako se prozor pregledača proširi (okrenut tablet), prikaz za telefon nestaje.
  matchMedia('(max-width: 767px)').addEventListener('change', (e) => !e.matches && prozor.open && prozor.close());

  /** Poziva se posle svake promene: brojevi na dugmadima i natpis dugmeta u prozoru. */
  return (tekstRezultata: string) => {
    const f = stanje();
    for (const b of dugmad) {
      const n = f[b.dataset.izbor as (typeof LISTE)[number]].length;
      const broj = b.querySelector<HTMLElement>('.izbor__broj')!;
      broj.textContent = String(n);
      broj.hidden = n === 0;
      b.classList.toggle('ima', n > 0);
    }
    ponisti.disabled = f[grupa].length === 0;
    rezultat.textContent = tekstRezultata;
  };
}
