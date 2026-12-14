/** Kviz u pregledaču: izbor, krug od 10 pitanja, objašnjenja, poeni i najbolji rezultat (localStorage). */
import { izaberiKrug, promesajOdgovore, type Pitanje } from '../lib/kviz';
import { uKlijent, esc } from './podaci';

const BROJ = 10;
const POENA = 10;
const KLJUC = 'kviz';

interface Sacuvano {
  najbolje: Record<string, number>;
  krugova: number;
}

const koren = document.querySelector<HTMLElement>('.kviz');
if (koren) pokreni(koren);

function ucitaj(): Sacuvano {
  try {
    const s = JSON.parse(localStorage.getItem(KLJUC) ?? '') as Sacuvano;
    if (s && typeof s.najbolje === 'object') return s;
  } catch {
    /* prazno ili neispravno */
  }
  return { najbolje: {}, krugova: 0 };
}
function sacuvaj(s: Sacuvano) {
  try {
    localStorage.setItem(KLJUC, JSON.stringify(s));
  } catch {
    /* privatni režim */
  }
}

function pokreni(koren: HTMLElement) {
  const $ = <T extends HTMLElement>(id: string) => koren.querySelector<T>('#' + id)!;
  const pocetak = $('pocetak');
  const ekranPitanja = $('pitanje');
  const kraj = $('kraj');
  const pocni = $<HTMLButtonElement>('pocni');
  const izborEpoha = $<HTMLSelectElement>('izbor-epoha');
  const izborPesnik = $<HTMLSelectElement>('izbor-pesnik');
  const najbolje = $('najbolje');

  let sva: Pitanje[] = [];
  let krug: { q: Pitanje; ponudjeni: string[]; tacan: number }[] = [];
  let i = 0;
  let poeni = 0;
  let tacnih = 0;

  const nacin = () => (koren.querySelector<HTMLInputElement>('input[name="nacin"]:checked')?.value ?? 'sve') as 'sve' | 'epoha' | 'pesnik';
  const kljucNacina = () => (nacin() === 'epoha' ? `epoha:${izborEpoha.value}` : nacin() === 'pesnik' ? `pesnik:${izborPesnik.value}` : 'sve');
  const opisNacina = () =>
    nacin() === 'epoha'
      ? izborEpoha.selectedOptions[0]?.textContent?.toLowerCase() ?? ''
      : nacin() === 'pesnik'
        ? izborPesnik.selectedOptions[0]?.textContent ?? ''
        : 'сва питања';
  const izabrana = () =>
    nacin() === 'epoha' ? sva.filter((q) => q.e === izborEpoha.value) : nacin() === 'pesnik' ? sva.filter((q) => q.p === izborPesnik.value && q.tip !== 'autor') : sva; // „ko je napisao“ je trivijalno kad je pesnik već izabran

  // Izbor iz adrese: ?epoha=… ili ?pesnik=…
  const par = new URLSearchParams(location.search);
  const postavi = (vr: string) => {
    const r = koren.querySelector<HTMLInputElement>(`input[name="nacin"][value="${vr}"]`);
    if (r) r.checked = true;
  };
  if (par.get('pesnik') && [...izborPesnik.options].some((o) => o.value === par.get('pesnik'))) {
    izborPesnik.value = par.get('pesnik')!;
    postavi('pesnik');
  } else if (par.get('epoha') && [...izborEpoha.options].some((o) => o.value === par.get('epoha'))) {
    izborEpoha.value = par.get('epoha')!;
    postavi('epoha');
  }

  function prikaziNajbolje() {
    const s = ucitaj();
    const n = izabrana().length;
    const b = s.najbolje[kljucNacina()];
    najbolje.textContent =
      (sva.length ? `Питања за овај избор: ${n}. ` : '') + (b !== undefined ? `Најбољи резултат: ${b} поена.` : 'Још нема одиграних кругова за овај избор.');
    pocni.disabled = sva.length === 0 || n < 4;
  }

  koren.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    if (t === izborEpoha) postavi('epoha');
    if (t === izborPesnik) postavi('pesnik');
    prikaziNajbolje();
  });

  fetch(koren.dataset.pitanja!)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    })
    .then((j: { pitanja: Pitanje[] }) => {
      sva = j.pitanja;
      prikaziNajbolje();
    })
    .catch(() => {
      $('greska').hidden = false;
    });

  function zapocni() {
    const izbor = izabrana();
    krug = izaberiKrug(izbor, BROJ).map((q) => ({ q, ...promesajOdgovore(q) }));
    i = 0;
    poeni = 0;
    tacnih = 0;
    pocetak.hidden = true;
    kraj.hidden = true;
    ekranPitanja.hidden = false;
    prikaziPitanje();
  }

  function prikaziPitanje() {
    const { q, ponudjeni } = krug[i];
    $('napredak-tekst').textContent = `Питање ${i + 1} од ${krug.length} · ${opisNacina()}`;
    $('poeni').textContent = String(poeni);
    $('napredak-traka').style.width = `${(i / krug.length) * 100}%`;
    const naslov = $('pitanje-tekst');
    naslov.textContent = q.pitanje;
    const navod = $('navod');
    navod.hidden = !q.navod;
    navod.textContent = q.navod ? `„${q.navod}“` : '';
    $('odgovori').innerHTML = ponudjeni.map((o, j) => `<button type="button" data-i="${j}"><span>${esc(o)}</span></button>`).join('');
    $('povratna').hidden = true;
    $('dalje').hidden = true;
    naslov.focus({ preventScroll: true });
    if (i > 0) ekranPitanja.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function odgovori(izabran: number) {
    const { q, tacan } = krug[i];
    const dugmad = [...$('odgovori').querySelectorAll<HTMLButtonElement>('button')];
    dugmad.forEach((b, j) => {
      b.disabled = true;
      if (j === tacan) {
        b.classList.add('tacno');
        b.insertAdjacentHTML('beforeend', '<span class="znak">✓ тачно</span>');
      } else if (j === izabran) {
        b.classList.add('pogresno');
        b.insertAdjacentHTML('beforeend', '<span class="znak">✗ ваш одговор</span>');
      }
    });
    const dobro = izabran === tacan;
    if (dobro) {
      poeni += POENA;
      tacnih++;
    }
    $('poeni').textContent = String(poeni);
    const povratna = $('povratna');
    povratna.classList.toggle('netacno', !dobro);
    $('povratna-naslov').textContent = dobro ? 'Тачно!' : 'Није тачно.';
    $('povratna-tekst').textContent = q.objasnjenje;
    const veza = $<HTMLAnchorElement>('povratna-veza');
    if (q.veza) {
      veza.href = uKlijent(q.veza);
      veza.textContent = q.veza.startsWith('/pesme/') ? 'Отвори песму →' : q.veza.startsWith('/mapa/') ? 'Погледај на мапи →' : 'Отвори песника →';
      veza.hidden = false;
    } else veza.hidden = true;
    povratna.hidden = false;
    const dalje = $<HTMLButtonElement>('dalje');
    dalje.textContent = i + 1 < krug.length ? 'Следеће питање' : 'Резултат';
    dalje.hidden = false;
    $('napredak-traka').style.width = `${((i + 1) / krug.length) * 100}%`;
    dalje.focus({ preventScroll: true });
  }

  function zavrsi() {
    ekranPitanja.hidden = true;
    kraj.hidden = false;
    const s = ucitaj();
    const k = kljucNacina();
    const staro = s.najbolje[k];
    const rekord = staro === undefined || poeni > staro;
    if (rekord) s.najbolje[k] = poeni;
    s.krugova++;
    sacuvaj(s);
    const naslov = $('kraj-naslov');
    naslov.textContent = `${tacnih} од ${krug.length} тачних`;
    $('kraj-poeni').textContent = `${poeni} поена · ${opisNacina()}`;
    $('kraj-najbolje').textContent = rekord && staro !== undefined ? `Нови најбољи резултат (пре: ${staro})!` : `Најбољи резултат: ${s.najbolje[k]} поена.`;
    naslov.focus({ preventScroll: true });
    kraj.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  pocni.addEventListener('click', zapocni);
  $('odgovori').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-i]');
    if (b && !b.disabled) odgovori(Number(b.dataset.i));
  });
  $('dalje').addEventListener('click', () => {
    i++;
    if (i < krug.length) prikaziPitanje();
    else zavrsi();
  });
  $('ponovo').addEventListener('click', zapocni);
  $('promeni').addEventListener('click', () => {
    kraj.hidden = true;
    pocetak.hidden = false;
    prikaziNajbolje();
  });
}
