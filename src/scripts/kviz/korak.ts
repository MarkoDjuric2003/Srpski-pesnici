/** Korak po korak: tragovi iz života pesnika, od najtežeg do najlakšeg. */
import { imaTragove, tragovi, vezaPesnika } from '../../lib/kviz/pitanja';
import { jedan } from '../../lib/kviz/slucaj';
import { $, broj, esc, idiNa, krajHtml, nivo, nivoHtmlZa, pesniciIgre, poljeHtml, rekord, ukljuciKraj, ukljuciNivo, ukljuciPolje, veza, type Igra } from './zajednicko';

export const korak: Igra = (el, b, r) => {
  let prosli = '';
  const nova = () => {
    const t = jedan(pesniciIgre(b, r).filter((p) => imaTragove(b, p) && p.id !== prosli));
    prosli = t.id;
    const lista = tragovi(b, t);
    let n = 0;
    /** U lakšem velikom kvizu prva tri traga su odmah otvorena. */
    const odmah = r?.tezina === 'lakse' ? 3 : 1;
    el.innerHTML = `${nivoHtmlZa(r)}<ol class="kv-tragovi" aria-live="polite"></ol><p class="kv-poruka kv-poruka--ne" id="netacno" hidden></p>
      ${poljeHtml()}<button type="button" class="dugme" id="jos">Следећи траг</button><div id="kraj" aria-live="polite"></div>`;
    const trag = () => {
      $(el, '.kv-tragovi').insertAdjacentHTML('beforeend', `<li>${esc(lista[n++])}</li>`);
      if (n === lista.length) $(el, '#jos').textContent = 'Покажи решење';
    };
    const kraj = (pogodak: boolean) => {
      for (const s of ['.kv-polje', '#jos', '#netacno']) $(el, s).hidden = true;
      const poruka = pogodak && !r ? rekord(`korak:${nivo()}`, n, true) : '';
      $(el, '#kraj').innerHTML = `<h3 class="kv-pitanje">${esc(t.ime)}</h3><p class="kv-tiho">${pogodak ? `Погодак уз ${broj(n, 'траг', 'трага', 'трагова')}. ${poruka}` : ''}</p>
        ${krajHtml(r, `<button type="button" class="dugme dugme--glavno" id="ponovo">Нови песник</button>${veza(vezaPesnika(t), 'Отвори песника')}`)}`;
      ukljuciKraj(el, r, pogodak ? (10 * (lista.length - n + 1)) / (lista.length - odmah + 1) : 0, nova);
      idiNa($(el, '#kraj h3'));
    };
    for (let i = 0; i < odmah; i++) trag();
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
