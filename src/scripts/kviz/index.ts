/** Strana /kviz/: spisak igara i otvaranje igre iz adrese (#ime). */
import { napraviBazu, type Baza } from '../../lib/kviz/pitanja';
import type { KvPodaci } from '../../lib/kviz/tipovi';
import { asocijacije } from './asocijacije';
import { dvoje } from './dvoje';
import { korak } from './korak';
import { napamet, zaPonavljanje } from './napamet';
import { pitanja } from './pitanja';
import { slozi } from './slozi';
import { spojnice } from './spojnice';
import { stariji } from './stariji';
import { tajni } from './tajni';
import { velikiKviz as veliki } from './veliki';
import { broj, type Igra } from './zajednicko';

const IGRE: Partial<Record<string, Igra>> = {
  pitanja, spojnice, asocijacije, 'tajni-pesnik': tajni, 'korak-po-korak': korak, 'ko-je-stariji': stariji, 'cije-je': dvoje, 'slozi-strofu': slozi, napamet,
};

/** Redosled igara u velikom kvizu, sa nazivima iz menija. */
const REDOSLED = Object.entries(IGRE).map(([id, igra]) => ({ id, igra: igra!, ime: () => document.querySelector(`#igre a[href="#${id}"] .igra__ime`)!.textContent! }));

const koren = document.querySelector<HTMLElement>('.kviz')!;
const meni = document.getElementById('igre')!;
const okvir = document.getElementById('igra')!;
const naslov = document.getElementById('igra-naslov')!;
const telo = document.getElementById('igra-telo')!;
let baza: Baza | null = null;
let napusti: void | (() => void);

function prikazi(prviPut = false): void {
  napusti?.();
  napusti = undefined;
  // „Kviz o pesniku“ (?pesnik=…) otvara pitanja sa izabranim pesnikom.
  const upit = new URLSearchParams(location.search);
  const ime = location.hash.slice(1) || (prviPut && (upit.has('pesnik') || upit.has('epoha')) ? 'pitanja' : '');
  const igra = ime === 'veliki-kviz' ? veliki(REDOSLED) : IGRE[ime];
  meni.hidden = !!igra;
  okvir.hidden = !igra;
  koren.classList.toggle('kviz--igra', !!igra);
  if (igra) {
    naslov.textContent = meni.querySelector(`a[href="#${ime}"] .igra__ime`)!.textContent;
    telo.className = `igra__telo igra__telo--${ime}`;
    telo.innerHTML = '';
    const crtez = meni.querySelector(`a[href="#${ime}"] svg`)?.cloneNode(true) as SVGElement | undefined;
    crtez?.classList.remove('ceka', 'vidljivo');
    document.getElementById('igra-slika')!.replaceChildren(...(crtez ? [crtez] : []));
    napusti = igra(telo, baza!);
  }
  if (!igra) {
    const zaDanas = zaPonavljanje();
    if (zaDanas) meni.querySelector('a[href="#napamet"] .igra__opis')!.textContent = `За понављање: ${broj(zaDanas, 'песма', 'песме', 'песама')}`;
  }
  if (!prviPut) {
    scrollTo({ top: 0, behavior: 'instant' });
    if (igra) naslov.focus({ preventScroll: true });
  }
}

fetch(koren.dataset.podaci!)
  .then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<KvPodaci>;
  })
  .then((d) => {
    baza = napraviBazu(d);
    koren.dataset.spremno = '';
    prikazi(true);
    addEventListener('hashchange', () => prikazi());
  })
  .catch((e) => {
    console.error(e);
    document.getElementById('greska')!.hidden = false;
  });
