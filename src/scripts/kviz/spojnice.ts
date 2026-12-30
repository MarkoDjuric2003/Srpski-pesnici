/** Spojnice kao u Slagalici: za svaki levi pojam jedan pokušaj. */
import { napraviSpojnice, TEME, type Tema } from '../../lib/kviz/pitanja';
import { jedan, promesaj } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, krajHtml, nivo, nivoHtml, pesniciIgre, rekord, uKlijent, ukljuciKraj, ukljuciNivo, type Igra } from './zajednicko';

export const spojnice: Igra = (el, b, r) => {
  const pocetak = () => {
    el.innerHTML = `${nivoHtml()}<div class="kv-teme">${TEME.map((t) => `<button type="button" class="dugme" data-tema="${t.id}">${t.naziv}</button>`).join('')}
      <button type="button" class="dugme dugme--glavno" data-tema="">Изненади ме</button></div>`;
    ukljuciNivo(el, pocetak);
    $(el, '.kv-teme').addEventListener('click', (e) => {
      const t = (e.target as Element).closest<HTMLElement>('[data-tema]')?.dataset.tema;
      if (t !== undefined) igraj((t || jedan(TEME).id) as Tema);
    });
  };

  const igraj = (tema: Tema) => {
    const parovi = napraviSpojnice(b, tema, pesniciIgre(b, r));
    // Epohe idu redom kojim su nastajale, ostalo slučajno.
    if (tema === 'epoha') parovi.sort((x, y) => b.d.epohe.findIndex((e) => e.naziv === x.levo) - b.d.epohe.findIndex((e) => e.naziv === y.levo));
    const desno = promesaj(parovi.map((_, i) => i));
    const ishod: (boolean | null)[] = parovi.map(() => null);
    let sada = 0;
    el.innerHTML = `<p class="kv-uputstvo">${TEME.find((t) => t.id === tema)!.zadatak}</p>
      <div class="kv-spojnice ${tema === 'stih' ? 'kv-spojnice--stih' : ''}"><div role="group" aria-label="Лева страна">${parovi.map((x, i) => `<button type="button" data-l="${i}">${esc(x.levo)}</button>`).join('')}</div>
      <div role="group" aria-label="Десна страна">${desno.map((i) => `<button type="button" data-d="${i}">${esc(parovi[i].desno)}</button>`).join('')}</div></div>
      <div aria-live="polite" id="ishod"></div>`;
    const levi = (i: number) => $<HTMLButtonElement>(el, `[data-l="${i}"]`);
    const desni = (i: number) => $<HTMLButtonElement>(el, `[data-d="${i}"]`);
    const oznaci = () => parovi.forEach((_, i) => levi(i).setAttribute('aria-pressed', String(i === sada && ishod[i] === null)));
    oznaci();

    $(el, '.kv-spojnice').addEventListener('click', (e) => {
      const d = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!d || d.disabled) return;
      if (d.dataset.l) {
        sada = Number(d.dataset.l);
        return oznaci();
      }
      const i = Number(d.dataset.d);
      const dobro = i === sada;
      ishod[sada] = dobro;
      levi(sada).disabled = true;
      levi(sada).classList.add(dobro ? 'kv-tacno' : 'kv-netacno');
      if (dobro) {
        d.disabled = true;
        d.classList.add('kv-tacno');
        d.dataset.par = levi(sada).dataset.par = String(ishod.filter((x) => x !== null).length);
      } else {
        d.classList.add('kv-trzaj');
        setTimeout(() => d.classList.remove('kv-trzaj'), 500);
      }
      const sledeci = ishod.findIndex((x, j) => x === null && j > sada);
      sada = sledeci >= 0 ? sledeci : ishod.indexOf(null);
      oznaci();
      if (sada >= 0) return;
      const tacnih = ishod.filter(Boolean).length;
      el.querySelectorAll<HTMLButtonElement>('.kv-spojnice button').forEach((x) => (x.disabled = true));
      const poruka = r ? '' : rekord(`spojnice:${tema}:${nivo()}`, tacnih);
      const propusteno = parovi.filter((_, j) => !ishod[j]);
      parovi.forEach((_, j) => ishod[j] || desni(j).classList.add('kv-propusteno'));
      $(el, '#ishod').innerHTML = `<h3 class="kv-pitanje">${tacnih} од ${parovi.length} спојених</h3><p class="kv-tiho">${poruka}</p>
        ${propusteno.length ? `<ul class="kv-spisak">${propusteno.map((x) => `<li><span>${esc(x.levo)}:</span> <a href="${esc(uKlijent(x.veza))}">${esc(x.desno)}</a></li>`).join('')}</ul>` : ''}
        ${krajHtml(r, '<button type="button" class="dugme dugme--glavno" id="ponovo">Још једном</button><button type="button" class="dugme" id="promeni">Друга тема</button>')}`;
      ukljuciKraj(el, r, (10 * tacnih) / parovi.length, () => igraj(tema));
      el.querySelector('#promeni')?.addEventListener('click', pocetak);
      idiNa($(el, '#ishod h3'));
    });
  };
  if (r) igraj(jedan<Tema>(r.tezina === 'lakse' ? ['pesma', 'epoha', 'stih'] : ['pesma', 'rodjen', 'umro', 'godina']));
  else pocetak();
};
