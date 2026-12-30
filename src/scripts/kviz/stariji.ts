/** Ko je stariji: niz poređenja dva pesnika do prve greške; u velikom kvizu pet parova. */
import { napraviDvoboj, type Dvoboj } from '../../lib/kviz/pitanja';
import { jedan } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, nivo, nivoHtmlZa, pesniciIgre, rekord, ucitaj, ukljuciNivo, type Igra } from './zajednicko';

const PAROVA = 5;

export const stariji: Igra = (el, b, r) => {
  let niz = 0;
  let redni = 0;
  /** Stariji ostaje da se poredi sa sledećim, najviše tri puta zaredom. */
  let ostaje: { id: string; puta: number } | null = null;

  const novi = (): Dvoboj => {
    const p = pesniciIgre(b, r);
    for (let i = 0; ; i++) {
      const a = !r && ostaje && ostaje.puta < 3 ? b.po.get(ostaje.id)! : jedan(p);
      const c = jedan(p);
      // U velikom kvizu težina je u razlici godina.
      const razlika = Math.abs(a.od - c.od);
      if (r && i < 500 && (r.tezina === 'lakse' ? razlika < 15 : razlika > 12)) continue;
      const x = napraviDvoboj(a, c);
      if (x) return x;
    }
  };
  const prikazi = () => {
    const x = novi();
    const najbolje = ucitaj().najbolje[`stariji:${nivo()}`];
    el.innerHTML = `${nivoHtmlZa(r)}<p class="kv-tok">${r ? `<span>${redni + 1} од ${PAROVA}</span><span>Тачно: <strong>${niz}</strong></span>` : `<span>Низ: <strong>${niz}</strong></span>${najbolje ? `<span>Најдужи: ${najbolje}</span>` : ''}`}</p>
      <h3 class="kv-pitanje">Ко је старији?</h3>
      <div class="kv-odgovori kv-odgovori--dva">${[x.levo, x.desno].map((o, i) => `<button type="button" data-i="${i}">${esc(o.ime)}</button>`).join('')}</div><div id="ishod" aria-live="polite"></div>`;
    ukljuciNivo(el, () => {
      niz = 0;
      ostaje = null;
      prikazi();
    });
    $(el, '.kv-odgovori').addEventListener('click', (e) => {
      const d = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!d || d.disabled) return;
      const dobro = Number(d.dataset.i) === x.tacan;
      el.querySelectorAll<HTMLButtonElement>('.kv-odgovori button').forEach((y, i) => {
        y.disabled = true;
        if (i === x.tacan) y.classList.add('kv-tacno');
        else if (y === d) y.classList.add('kv-netacno');
      });
      redni++;
      if (dobro) {
        niz++;
        const id = x.tacan === 1 ? x.desno.id : x.levo.id;
        ostaje = { id, puta: ostaje?.id === id ? ostaje.puta + 1 : 1 };
      }
      const poruka = dobro || r ? '' : `Низ је стао на ${niz}. ${rekord(`stariji:${nivo()}`, niz)}`;
      $(el, '#ishod').innerHTML = `<p class="kv-poruka ${dobro ? '' : 'kv-poruka--ne'}"><strong>${dobro ? 'Тачно.' : 'Није тачно.'}</strong> ${esc(x.objasnjenje)}</p>${poruka ? `<p class="kv-tiho">${poruka}</p>` : ''}
        <button type="button" class="dugme dugme--glavno kv-siroko" id="dalje">${dobro || r ? 'Даље' : 'Испочетка'}</button>`;
      if (!dobro && !r) {
        niz = 0;
        ostaje = null;
      }
      $(el, '#dalje').addEventListener('click', () => {
        if (r && redni === PAROVA) return r.kraj(niz * (10 / PAROVA));
        prikazi();
        idiNa($(el, '.kv-pitanje'));
      });
      idiNa($(el, '#dalje'));
    });
  };
  prikazi();
  // Ko napusti igru usred niza, ne gubi najbolji rezultat.
  return () => void (niz && !r && rekord(`stariji:${nivo()}`, niz));
};
