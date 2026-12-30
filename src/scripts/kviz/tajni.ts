/** Tajni pesnik: šest pokušaja, posle svakog poređenje epohe, godine i mesta rođenja. */
import { uporedi, vezaPesnika } from '../../lib/kviz/pitanja';
import { jedan } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, krajHtml, nivo, nivoHtmlZa, pesniciIgre, poljeHtml, rekord, ukljuciKraj, ukljuciNivo, ukljuciPolje, veza, type Igra } from './zajednicko';

export const tajni: Igra = (el, b, r) => {
  const POKUSAJA = r?.tezina === 'lakse' ? 8 : 6;
  let prosli = '';
  const nova = () => {
    const t = jedan(pesniciIgre(b, r).filter((p) => p.mr && p.id !== prosli));
    prosli = t.id;
    const upisani = new Set<string>();
    el.innerHTML = `${nivoHtmlZa(r)}<p class="kv-uputstvo">Упишите било ког песника. За сваког ћете видети колико је близу тајном.</p>
      <ol class="kv-pokusaji" aria-live="polite"></ol><p class="kv-stih" id="pomoc" hidden></p>
      ${poljeHtml()}<p class="kv-tiho" id="ostalo">Покушаја: ${POKUSAJA}</p><div id="kraj" aria-live="polite"></div>`;
    ukljuciNivo(el, nova);
    ukljuciPolje(el, b.d.pesnici, (p) => {
      if (upisani.has(p.id)) return;
      upisani.add(p.id);
      const x = uporedi(b, p, t);
      const polje = (x: { tekst: string; tacno: boolean; poruka: string }, znak = '') =>
        `<span class="${x.tacno ? 'kv-tacno' : ''}"><b>${esc(x.tekst)}</b><small>${znak}${esc(x.poruka)}</small></span>`;
      const strelica = x.mesto.ugao === null ? '' : `<svg class="kv-strelica" viewBox="0 0 20 20" aria-hidden="true" style="transform:rotate(${Math.round(x.mesto.ugao)}deg)"><path d="M10 18V3M4.5 8.5 10 2.5l5.5 6" /></svg>`;
      $(el, '.kv-pokusaji').insertAdjacentHTML('beforeend', `<li><strong>${esc(p.ime)}</strong><div>${polje(x.epoha)}${polje(x.godina)}${polje(x.mesto, strelica)}</div></li>`);
      const pogodak = p.id === t.id;
      const n = upisani.size;
      if (!pogodak && n < POKUSAJA) {
        $(el, '#ostalo').textContent = `Покушаја: ${POKUSAJA - n}`;
        const stih = b.d.dopuni[t.id]?.find(([, navod, rec]) => !t.ime.split(' ').some((x) => x.length > 3 && (navod + rec).includes(x.slice(0, 5))));
        if (n === 3 && stih && r?.tezina !== 'teze') {
          const pomoc = $(el, '#pomoc');
          pomoc.hidden = false;
          pomoc.textContent = `Његов стих: „${stih[1].replace('…', stih[2]).replace(/[,;:]+$/, '')}“`.replace('Његов', t.z ? 'Њен' : 'Његов');
        }
        $(el, '#kv-pesnik').focus({ preventScroll: true });
        return;
      }
      $(el, '.kv-polje').hidden = true;
      $(el, '#ostalo').hidden = true;
      const poruka = pogodak && !r ? rekord(`tajni:${nivo()}`, n, true) : '';
      $(el, '#kraj').innerHTML = `<h3 class="kv-pitanje">${pogodak ? `Погодак из ${n}. покушаја` : `Тајни песник је ${esc(t.ime)}`}</h3>
        <p class="kv-tiho">${esc(t.ime)}, ${t.odT}–${t.doT}. ${poruka}</p>
        ${krajHtml(r, `<button type="button" class="dugme dugme--glavno" id="ponovo">Нови песник</button>${veza(vezaPesnika(t), 'Отвори песника')}`)}`;
      ukljuciKraj(el, r, pogodak ? 11 - n : 0, nova);
      idiNa($(el, '#kraj h3'));
    });
  };
  nova();
};
