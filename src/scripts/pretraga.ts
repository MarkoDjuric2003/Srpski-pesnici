/**
 * Pretraga i filteri (/pesme/).
 * Tačna pretraga (sve reči upita u naslovu, imenu ili stihovima, na oba pisma i bez dijakritika),
 * a kad nema tačnih pogodaka, Fuse.js nađe slične naslove i imena.
 */
import Fuse from 'fuse.js';
import { podaci, uKlijent, esc } from './podaci';
import {
  izParametara,
  uParametre,
  filtrirajPesme,
  trazi,
  reciUpita,
  type DokumentPretrage,
  type Filteri,
  type ListaFiltera,
} from '../lib/filteri';
import { normalizuj } from '../lib/pismo';

const KORAK = 40;

const koren = document.querySelector<HTMLElement>('.pretraga');
if (koren) pokreni(koren);

function pokreni(koren: HTMLElement) {
  const d = podaci();
  const polje = koren.querySelector<HTMLInputElement>('#q')!;
  const lista = koren.querySelector<HTMLOListElement>('#lista')!;
  const broj = koren.querySelector<HTMLElement>('#broj')!;
  const aktivni = koren.querySelector<HTMLElement>('#aktivni')!;
  const prazno = koren.querySelector<HTMLElement>('#prazno')!;
  const jos = koren.querySelector<HTMLButtonElement>('#jos')!;
  const slicni = koren.querySelector<HTMLElement>('#slicni')!;
  const pesniciPogoci = koren.querySelector<HTMLElement>('#pesnici-pogoci')!;
  const izborPesnika = koren.querySelector<HTMLSelectElement>('#pesnik')!;
  const poljeOd = koren.querySelector<HTMLInputElement>('#od')!;
  const poljeDo = koren.querySelector<HTMLInputElement>('#do')!;
  const detalji = koren.querySelector<HTMLDetailsElement>('.jos-filtera')!;

  const stavke = new Map<string, HTMLLIElement>();
  lista.querySelectorAll<HTMLLIElement>('li[data-k]').forEach((li) => stavke.set(li.dataset.k!, li));
  const pocetniRed = [...stavke.keys()];

  let f: Filteri = izParametara(location.search);
  let prikazano = KORAK;
  let stihovi: Record<string, string[]> | null = null;
  let dokumenti: DokumentPretrage[] = napraviDokumente();
  let fuse: Fuse<DokumentPretrage> | null = null;

  function napraviDokumente(): DokumentPretrage[] {
    return d.pesme.map((s) => ({
      k: s.k,
      naslov: normalizuj(s.n),
      pesnik: normalizuj(d.pesnikPo.get(s.p)?.ime ?? ''),
      stihovi: (stihovi?.[s.k] ?? []).map(normalizuj),
    }));
  }

  // Stihovi se učitavaju posebno (veći fajl); dok ne stignu, traži se po naslovu i imenu.
  fetch(koren.dataset.stihovi!)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (!j) return;
      stihovi = j;
      dokumenti = napraviDokumente();
      fuse = null;
      if (f.q) prikazi();
    })
    .catch(() => {});

  /* ---------- Usklađivanje kontrola sa stanjem ---------- */

  function uskladiKontrole() {
    if (document.activeElement !== polje) polje.value = f.q;
    koren.querySelectorAll<HTMLElement>('fieldset[data-grupa]').forEach((fs) => {
      const g = fs.dataset.grupa as ListaFiltera;
      fs.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((b) => {
        b.setAttribute('aria-pressed', String(f[g].includes(b.dataset.id!)));
      });
    });
    izborPesnika.value = f.pesnik[0] ?? '';
    poljeOd.value = f.od?.toString() ?? '';
    poljeDo.value = f.do?.toString() ?? '';
    if (f.vrsta.length || f.rod.length || f.pesnik.length || f.od !== null || f.do !== null) detalji.open = true;
  }

  /* ---------- Prikaz ---------- */

  function prikazi() {
    const filtrirane = filtrirajPesme(d.pesme, d.pesnikPo, f);
    const dozvoljene = new Set(filtrirane.map((s) => s.k));
    let red: string[];
    const odlomci = new Map<string, number>();
    let priblizno = false;

    if (reciUpita(f.q).length) {
      const pogoci = trazi(dokumenti, f.q).filter((p) => dozvoljene.has(p.k));
      if (pogoci.length) {
        red = pogoci.map((p) => p.k);
        pogoci.forEach((p) => p.stih !== null && odlomci.set(p.k, p.stih));
      } else {
        fuse ??= new Fuse(dokumenti, {
          keys: [
            { name: 'naslov', weight: 3 },
            { name: 'pesnik', weight: 2 },
          ],
          threshold: 0.34,
          ignoreLocation: true,
          minMatchCharLength: 2,
        });
        red = fuse
          .search(normalizuj(f.q))
          .map((r) => r.item.k)
          .filter((k) => dozvoljene.has(k));
        priblizno = red.length > 0;
      }
    } else {
      red = pocetniRed.filter((k) => dozvoljene.has(k));
    }

    // Raspored: prikazane stavke idu napred, ostale se sakrivaju.
    const vidljive = red.slice(0, prikazano);
    const frag = document.createDocumentFragment();
    for (const k of red) frag.appendChild(stavke.get(k)!);
    for (const k of pocetniRed) if (!dozvoljene.has(k) || !red.includes(k)) frag.appendChild(stavke.get(k)!);
    lista.appendChild(frag);
    const skup = new Set(vidljive);
    for (const [k, li] of stavke) {
      li.hidden = !skup.has(k);
      const odl = li.querySelector<HTMLElement>('.rezultat__odlomak')!;
      const i = odlomci.get(k);
      if (i !== undefined && stihovi?.[k]?.[i]) {
        odl.innerHTML = oznaci(stihovi[k][i], f.q);
        odl.hidden = false;
      } else if (!odl.hidden) {
        odl.hidden = true;
        odl.textContent = '';
      }
    }

    jos.hidden = red.length <= prikazano;
    jos.textContent = `Прикажи још (${Math.min(KORAK, red.length - prikazano)})`;
    prazno.hidden = red.length > 0;
    slicni.hidden = !priblizno;
    broj.innerHTML = `<strong>${red.length} ${padez(red.length, 'песма', 'песме', 'песама')}</strong>${
      imaFiltera() || f.q ? (red.length % 10 === 1 && red.length % 100 !== 11 ? ' одговара' : ' одговарају') + (imaFiltera() ? ' филтерима' : ' упиту') : ''
    }`;
    prikaziPesnike();
    prikaziAktivne();
  }

  function prikaziPesnike() {
    const reci = reciUpita(f.q);
    const ul = pesniciPogoci.querySelector('ul')!;
    if (!reci.length) {
      pesniciPogoci.hidden = true;
      return;
    }
    const nadjeni = d.pesnici.filter((p) => {
      const ime = normalizuj(p.ime);
      return reci.every((r) => ime.includes(r));
    });
    pesniciPogoci.hidden = nadjeni.length === 0;
    ul.innerHTML = nadjeni
      .slice(0, 8)
      .map(
        (p) =>
          `<li><a href="${uKlijent(`/pesnici/${p.id}/`)}" style="--boja-epohe:${d.epohaPo.get(p.e)?.boja}"><span class="tacka" aria-hidden="true"></span>${esc(p.ime)}</a></li>`,
      )
      .join('');
  }

  function imaFiltera(): boolean {
    return (['epoha', 'rod', 'vrsta', 'tema', 'rasp', 'pesnik'] as const).some((k) => f[k].length > 0) || f.od !== null || f.do !== null;
  }

  function prikaziAktivne() {
    const delovi: string[] = [];
    const naziv = (g: ListaFiltera, id: string) => {
      const m = { epoha: d.epohaPo, tema: d.temaPo, rasp: d.raspPo, vrsta: d.vrstaPo, rod: d.rodPo, pesnik: d.pesnikPo }[g];
      const x = m.get(id) as { naziv?: string; kratko?: string; ime?: string } | undefined;
      return x?.kratko ?? x?.ime ?? x?.naziv ?? id;
    };
    for (const g of ['epoha', 'tema', 'rasp', 'vrsta', 'rod', 'pesnik'] as const) {
      for (const id of f[g]) delovi.push(`<button type="button" data-ukloni="${g}" data-id="${esc(id)}">${esc(naziv(g, id))} <span aria-hidden="true">×</span><span class="sr-only">(уклони)</span></button>`);
    }
    if (f.od !== null || f.do !== null) {
      delovi.push(`<button type="button" data-ukloni="godine">${f.od ?? '…'}–${f.do ?? '…'} <span aria-hidden="true">×</span><span class="sr-only">(уклони)</span></button>`);
    }
    if (delovi.length > 1) delovi.push('<button type="button" class="obrisi-sve" data-obrisi>Обриши све</button>');
    aktivni.innerHTML = delovi.join('');
    aktivni.hidden = delovi.length === 0;
  }

  /* ---------- Promene stanja ---------- */

  let tajmer = 0;
  function promeni(novo: Partial<Filteri>, odmah = true) {
    f = { ...f, ...novo };
    prikazano = KORAK;
    const upit = uParametre(f);
    history.replaceState(null, '', location.pathname + upit);
    uskladiKontrole();
    if (odmah) prikazi();
    else {
      clearTimeout(tajmer);
      tajmer = window.setTimeout(prikazi, 120);
    }
  }

  polje.addEventListener('input', () => promeni({ q: polje.value }, false));
  polje.form!.addEventListener('submit', (e) => {
    e.preventDefault();
    promeni({ q: polje.value });
    polje.blur();
  });

  koren.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const cip = t.closest<HTMLButtonElement>('fieldset[data-grupa] button[data-id]');
    if (cip) {
      const g = cip.closest<HTMLElement>('fieldset')!.dataset.grupa as ListaFiltera;
      const id = cip.dataset.id!;
      const sada = f[g];
      promeni({ [g]: sada.includes(id) ? sada.filter((x) => x !== id) : [...sada, id] } as Partial<Filteri>);
      return;
    }
    const josCip = t.closest<HTMLButtonElement>('.cip--jos');
    if (josCip) {
      const fs = josCip.closest('fieldset')!;
      const otvoreno = fs.classList.toggle('otvorena');
      josCip.setAttribute('aria-expanded', String(otvoreno));
      const skrivenih = fs.querySelectorAll('.cip--skriven').length;
      josCip.textContent = otvoreno ? 'мање' : `још ${skrivenih}`;
      return;
    }
    const ukloni = t.closest<HTMLButtonElement>('[data-ukloni]');
    if (ukloni) {
      const g = ukloni.dataset.ukloni!;
      if (g === 'godine') promeni({ od: null, do: null });
      else promeni({ [g]: f[g as ListaFiltera].filter((x) => x !== ukloni.dataset.id) } as Partial<Filteri>);
      return;
    }
    if (t.closest('[data-obrisi]')) {
      promeni({ epoha: [], rod: [], vrsta: [], tema: [], rasp: [], pesnik: [], od: null, do: null });
    }
  });

  izborPesnika.addEventListener('change', () => promeni({ pesnik: izborPesnika.value ? [izborPesnika.value] : [] }));
  const godina = (v: string) => (/^\d{3,4}$/.test(v) ? Number(v) : null);
  poljeOd.addEventListener('change', () => promeni({ od: godina(poljeOd.value) }));
  poljeDo.addEventListener('change', () => promeni({ do: godina(poljeDo.value) }));

  jos.addEventListener('click', () => {
    prikazano += KORAK;
    prikazi();
  });

  uskladiKontrole();
  prikazi();
}

/** Označava reči upita u stihu (poređenje u normalizovanom obliku, pozicije se preslikavaju po slovima). */
function oznaci(stih: string, q: string): string {
  const reci = reciUpita(q);
  const slova = Array.from(stih);
  // Normalizovan oblik svakog slova (jedno ćirilično slovo može dati dva latinična: љ → lj).
  const delovi = slova.map((c) => normalizuj(c));
  const spojeno = delovi.join('');
  const pocetak: number[] = [];
  let poz = 0;
  for (const dd of delovi) {
    pocetak.push(poz);
    poz += dd.length;
  }
  const oznaceno = new Array<boolean>(slova.length).fill(false);
  for (const r of reci) {
    let i = spojeno.indexOf(r);
    while (i >= 0) {
      for (let j = 0; j < slova.length; j++) {
        const a = pocetak[j];
        const b = a + delovi[j].length;
        if (b > i && a < i + r.length) oznaceno[j] = true;
      }
      i = spojeno.indexOf(r, i + r.length);
    }
  }
  let out = '';
  let u = false;
  slova.forEach((c, j) => {
    if (oznaceno[j] && !u) {
      out += '<mark>';
      u = true;
    } else if (!oznaceno[j] && u) {
      out += '</mark>';
      u = false;
    }
    out += esc(c);
  });
  if (u) out += '</mark>';
  return out;
}

function padez(n: number, jedan: string, dva: string, pet: string): string {
  const d = n % 10;
  const s = n % 100;
  if (d === 1 && s !== 11) return jedan;
  if (d >= 2 && d <= 4 && (s < 12 || s > 14)) return dva;
  return pet;
}
