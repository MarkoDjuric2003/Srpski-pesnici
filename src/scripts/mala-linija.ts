/** „U svom vremenu“ na strani pesnika: najbliži savremenici iznad i ispod njegove linije, ostali na dugme. */
import { obeStrane, zaboraviMere, type Epoha, type Pesnik } from './zivoti.ts';
import { raspakujZivot, type SazetZivot } from '../lib/sazmi';
import { uKlijent } from './podaci';

const NAJBLIZIH = 12;
/** Koliko godina se vidi pre rođenja i posle smrti. */
const OKOLO = 12;

const koren = document.querySelector<HTMLElement>('.mini-linija');
if (koren) {
  const { epohe, svi: zapis } = JSON.parse(koren.querySelector('.mini-linija__podaci')!.textContent!) as { epohe: Epoha[]; svi: SazetZivot[] };
  const [ja, ...savremenici]: Pesnik[] = zapis.map((z) => raspakujZivot(z, epohe, (id) => uKlijent(`/pesnici/${id}/`)));
  const kont = koren.querySelector<HTMLElement>('.mini-linija__crtez')!;
  const jos = koren.querySelector<HTMLButtonElement>('.mini-linija__jos')!;
  const sklonjeno = new Set<string>();
  let svi = false;

  const crtaj = () => {
    const lista = [ja, ...(svi ? savremenici : savremenici.slice(0, NAJBLIZIH))].sort((a, b) => a.od - b.od);
    jos.hidden = savremenici.length <= NAJBLIZIH;
    jos.textContent = svi ? 'Прикажи само најближе' : `Прикажи свих ${savremenici.length} савременика`;
    obeStrane({ kont, lista, epohe, a: ja.od - OKOLO, b: ja.do + OKOLO, sklonjeno, ja: ja.id });
  };
  jos.addEventListener('click', () => {
    svi = !svi;
    crtaj();
  });
  kont.addEventListener('click', (e) => {
    const s = (e.target as Element).closest<HTMLElement>('[data-sklopi]')?.dataset.sklopi;
    if (!s) return;
    if (!sklonjeno.delete(s)) sklonjeno.add(s);
    crtaj();
  });
  let sirina = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === sirina) return;
    sirina = innerWidth;
    crtaj();
  });
  crtaj();
  document.fonts?.ready.then(() => {
    zaboraviMere();
    crtaj();
  });
}
