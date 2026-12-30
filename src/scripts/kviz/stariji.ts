/** Ko je stariji: niz poređenja dva pesnika do prve greške. */
import { napraviDvoboj, pesniciZa, type Dvoboj } from '../../lib/kviz/pitanja';
import { jedan } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, nivo, nivoHtml, rekord, ucitaj, ukljuciNivo, type Igra } from './zajednicko';

const VRSTE = ['stariji', 'stariji', 'duze', 'juznije', 'sret'] as const;

export const stariji: Igra = (el, b) => {
  let niz = 0;
  /** Pobednik ostaje da se poredi sa sledećim, najviše tri puta zaredom. */
  let ostaje: { id: string; puta: number } | null = null;

  const novi = (): Dvoboj => {
    const p = pesniciZa(b, { vrsta: nivo() });
    for (;;) {
      const a = ostaje && ostaje.puta < 3 ? b.po.get(ostaje.id)! : jedan(p);
      const x = napraviDvoboj(jedan(VRSTE), a, jedan(p));
      if (x) return x;
    }
  };
  const prikazi = () => {
    const x = novi();
    const daNe = x.odgovori[0] === 'Да';
    const najbolje = ucitaj().najbolje[`stariji:${nivo()}`];
    el.innerHTML = `${nivoHtml()}<p class="kv-tok"><span>Низ: <strong>${niz}</strong></span>${najbolje ? `<span>Најдужи: ${najbolje}</span>` : ''}</p>
      <h3 class="kv-pitanje">${x.pitanje}</h3>${daNe ? `<p class="kv-imena">${esc(x.levo.ime)} <span>и</span> ${esc(x.desno.ime)}</p>` : ''}
      <div class="kv-odgovori kv-odgovori--dva">${x.odgovori.map((o, i) => `<button type="button" data-i="${i}">${esc(o)}</button>`).join('')}</div><div id="ishod" aria-live="polite"></div>`;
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
      let poruka = '';
      if (dobro) {
        niz++;
        const pobednik = daNe || x.tacan === 1 ? x.desno.id : x.levo.id;
        ostaje = { id: pobednik, puta: ostaje?.id === pobednik ? ostaje.puta + 1 : 1 };
      } else {
        poruka = `Низ је стао на ${niz}. ${rekord(`stariji:${nivo()}`, niz)}`;
        niz = 0;
        ostaje = null;
      }
      $(el, '#ishod').innerHTML = `<p class="kv-poruka ${dobro ? '' : 'kv-poruka--ne'}"><strong>${dobro ? 'Тачно.' : 'Није тачно.'}</strong> ${esc(x.objasnjenje)}</p>${poruka ? `<p class="kv-tiho">${poruka}</p>` : ''}
        <button type="button" class="dugme dugme--glavno kv-siroko" id="dalje">${dobro ? 'Даље' : 'Испочетка'}</button>`;
      $(el, '#dalje').addEventListener('click', () => {
        prikazi();
        idiNa($(el, '.kv-pitanje'));
      });
      idiNa($(el, '#dalje'));
    });
  };
  prikazi();
  // Ko napusti igru usred niza, ne gubi najbolji rezultat.
  return () => void (niz && rekord(`stariji:${nivo()}`, niz));
};
