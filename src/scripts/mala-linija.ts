/** Proba male linije „U svom vremenu“ uz sva tri načina. */
import { najbliziSavremenici } from '../lib/zivoti.ts';
import { napraviSkalu } from '../lib/lupa.ts';
import { obeStrane, poEpohama, VremeTece, type Epoha, type Pesnik } from './zivoti.ts';

const lupa = document.querySelector<HTMLElement>('.lupa')!;
const kont = document.querySelector<HTMLElement>('.mala')!;
const jos = document.querySelector<HTMLButtonElement>('.mala__jos')!;
const { epohe, pesnici } = JSON.parse(document.getElementById('podaci-linija')!.textContent!) as { epohe: Epoha[]; pesnici: Pesnik[] };
const NAJBLIZIH = 12;
let ko = 'milan-rakic';
let nacin = 1;
let svi = false;
let sklonjeno = new Set<string>();

function crtaj() {
  const ja = pesnici.find((p) => p.id === ko)!;
  const sav = najbliziSavremenici(ja, pesnici);
  const lista = [ja, ...(svi || nacin === 2 ? sav : sav.slice(0, NAJBLIZIH))].sort((a, b) => a.od - b.od);
  jos.hidden = nacin === 2 || sav.length <= NAJBLIZIH;
  jos.textContent = svi ? 'Прикажи само најближе' : `Прикажи свих ${sav.length} савременика`;
  for (const d of document.querySelectorAll<HTMLElement>('[data-ja]')) d.classList.toggle('dugme--glavno', d.dataset.ja === ko);
  const [a, b] = [ja.od - 12, ja.do + 12];
  if (nacin === 3) {
    const sk = napraviSkalu([a, (a + ja.od) / 2, ja.od, ...Array.from({ length: Math.floor((ja.do - ja.od) / 5) }, (_, i) => ja.od + i * 5), ja.do, b], { rub: 0 });
    new VremeTece(kont, epohe, ko).crtaj(lista, sk, 0, sk.uX(ja.do));
  } else (nacin === 1 ? obeStrane : poEpohama)({ kont, lista, epohe, a, b, sklonjeno, ja: ko });
}
/** Kod drugog načina otvorena je samo pesnikova epoha. */
function pocetak() {
  svi = false;
  sklonjeno = new Set(nacin === 2 ? epohe.map((e) => e.id).filter((id) => id !== pesnici.find((p) => p.id === ko)!.e) : []);
  crtaj();
}
lupa.addEventListener('nacin', (e) => {
  nacin = (e as CustomEvent<number>).detail;
  pocetak();
});
lupa.addEventListener('click', (e) => {
  const m = e.target as Element;
  const novi = m.closest<HTMLElement>('[data-ja]')?.dataset.ja;
  if (novi) {
    ko = novi;
    pocetak();
  }
  const s = m.closest<HTMLElement>('.mala [data-sklopi]')?.dataset.sklopi;
  if (s) {
    if (!sklonjeno.delete(s)) sklonjeno.add(s);
    crtaj();
  }
});
jos.addEventListener('click', () => {
  svi = !svi;
  crtaj();
});
document.fonts?.ready.then(pocetak);
