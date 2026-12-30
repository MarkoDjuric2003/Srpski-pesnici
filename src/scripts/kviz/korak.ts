/** Korak po korak: tragovi iz života pesnika, od najtežeg do najlakšeg. */
import { imaTragove, pesniciZa, tragovi, vezaPesnika } from '../../lib/kviz/pitanja';
import { jedan } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, broj, nivo, nivoHtml, poljeHtml, rekord, ukljuciNivo, ukljuciPolje, veza, type Igra } from './zajednicko';

export const korak: Igra = (el, b) => {
  let prosli = '';
  const nova = () => {
    const t = jedan(pesniciZa(b, { vrsta: nivo() }).filter((p) => imaTragove(b, p) && p.id !== prosli));
    prosli = t.id;
    const lista = tragovi(b, t);
    let n = 0;
    el.innerHTML = `${nivoHtml()}<ol class="kv-tragovi" aria-live="polite"></ol><p class="kv-poruka kv-poruka--ne" id="netacno" hidden></p>
      ${poljeHtml()}<button type="button" class="dugme" id="jos">Следећи траг</button><div id="kraj" aria-live="polite"></div>`;
    const trag = () => {
      $(el, '.kv-tragovi').insertAdjacentHTML('beforeend', `<li>${esc(lista[n++])}</li>`);
      if (n === lista.length) $(el, '#jos').textContent = 'Покажи решење';
    };
    const kraj = (pogodak: boolean) => {
      for (const s of ['.kv-polje', '#jos', '#netacno']) $(el, s).hidden = true;
      const poruka = pogodak ? rekord(`korak:${nivo()}`, n, true) : '';
      $(el, '#kraj').innerHTML = `<h3 class="kv-pitanje">${esc(t.ime)}</h3><p class="kv-tiho">${pogodak ? `Погодак уз ${broj(n, 'траг', 'трага', 'трагова')}. ${poruka}` : ''}</p>
        <div class="kv-dugmad"><button type="button" class="dugme dugme--glavno" id="ponovo">Нови песник</button>${veza(vezaPesnika(t), 'Отвори песника')}</div>`;
      $(el, '#ponovo').addEventListener('click', nova);
      idiNa($(el, '#kraj h3'));
    };
    trag();
    ukljuciNivo(el, nova);
    $(el, '#jos').addEventListener('click', () => (n < lista.length ? trag() : kraj(false)));
    ukljuciPolje(el, b.d.pesnici, (p) => {
      if (p.id === t.id) return kraj(true);
      const ne = $(el, '#netacno');
      ne.hidden = false;
      ne.textContent = `Није ${p.ime}.`;
      if (n < lista.length) trag();
      else kraj(false);
    });
  };
  nova();
};
