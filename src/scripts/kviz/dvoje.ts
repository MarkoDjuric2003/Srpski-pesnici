/** Čiji je stih: dva pesnika, dva minuta, odlomci od 4 do 6 stihova. U velikom kvizu deset odlomaka. */
import { vezaPesme } from '../../lib/kviz/pitanja';
import { jedan, promesaj } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, krajHtml, rekord, uKlijent, ukljuciKraj, type Igra } from './zajednicko';

const SEKUNDI = 120;
const PAROVI = [
  ['jovan-ducic', 'milan-rakic'], ['aleksa-santic', 'jovan-ducic'], ['jovan-jovanovic-zmaj', 'djura-jaksic'],
  ['vladislav-petkovic-dis', 'milutin-bojic'], ['laza-kostic', 'branko-radicevic'], ['momcilo-nastasijevic', 'rastko-petrovic'],
];

/** Za veliki kviz: različiti pesnici za lakše, srodni za teže. */
const LAKI = [['jovan-jovanovic-zmaj', 'jovan-ducic'], ['branko-radicevic', 'momcilo-nastasijevic'], ['djura-jaksic', 'rastko-petrovic'], ['jovan-jovanovic-zmaj', 'dusan-vasiljev']];
const TESKI = [PAROVI[0], PAROVI[1], PAROVI[3], ['milan-rakic', 'milutin-bojic'], ['djura-jaksic', 'laza-kostic']];

export const dvoje: Igra = (el, b, r) => {
  let ocisti = () => {};
  let izabrani = PAROVI[0];
  const kratko = (id: string) => b.po.get(id)!.kratko;

  const pocetak = () => {
    const spisak = Object.keys(b.d.odlomci).sort((x, y) => b.po.get(x)!.ime.localeCompare(b.po.get(y)!.ime, 'sr'));
    const izbor = (id: string, naziv: string, vr: string) =>
      `<select id="${id}" aria-label="${naziv}">${spisak.map((x) => `<option value="${x}" ${x === vr ? 'selected' : ''}>${esc(b.po.get(x)!.ime)}</option>`).join('')}</select>`;
    el.innerHTML = `<div class="kv-teme">${PAROVI.map((p, i) => `<button type="button" class="dugme" data-par="${i}">${esc(kratko(p[0]))} или ${esc(kratko(p[1]))}</button>`).join('')}</div>
      <div class="kv-par">${izbor('prvi', 'Први песник', izabrani[0])}<span>или</span>${izbor('drugi', 'Други песник', izabrani[1])}</div>
      <button type="button" class="dugme dugme--glavno kv-siroko" id="pocni">Почни, два минута</button>`;
    const prvi = $<HTMLSelectElement>(el, '#prvi');
    const drugi = $<HTMLSelectElement>(el, '#drugi');
    const osvezi = () => {
      izabrani = [prvi.value, drugi.value];
      $<HTMLButtonElement>(el, '#pocni').disabled = prvi.value === drugi.value;
    };
    el.querySelectorAll<HTMLSelectElement>('select').forEach((s) => s.addEventListener('change', osvezi));
    $(el, '.kv-teme').addEventListener('click', (e) => {
      const i = (e.target as Element).closest<HTMLElement>('[data-par]')?.dataset.par;
      if (i === undefined) return;
      izabrani = PAROVI[Number(i)];
      igraj();
    });
    $(el, '#pocni').addEventListener('click', igraj);
  };

  const igraj = () => {
    const par = [...izabrani];
    const svi = promesaj(par.flatMap((p, strana) => b.d.odlomci[p].map(([i, s]) => ({ p, i, s, strana }))));
    const stihovi = r ? svi.slice(0, 10) : svi;
    const promaseno: typeof stihovi = [];
    let n = 0;
    let tacnih = 0;
    let ceka = false;
    const pocetakVremena = performance.now();
    el.innerHTML = `<p class="kv-tok"><span id="vreme">${SEKUNDI}</span><span>Тачно: <strong id="tacnih">0</strong></span></p><div class="kv-traka" aria-hidden="true"><span id="traka" style="width:100%"></span></div>
      <div class="kv-stih kv-list" id="stih" aria-live="polite"></div><div class="kv-odgovori kv-odgovori--dva">${par.map((p, i) => `<button type="button" data-i="${i}">${esc(b.po.get(p)!.ime)}</button>`).join('')}</div>`;
    const list = $(el, '#stih');
    const dugmad = [...el.querySelectorAll<HTMLButtonElement>('.kv-odgovori button')];
    const stih = () => {
      dugmad.forEach((d) => d.classList.remove('kv-tacno', 'kv-netacno'));
      list.style.transform = '';
      list.innerHTML = `<p>${stihovi[n].s.map((x) => `<span class="kv-red">${esc(x)}</span>`).join('')}</p>`;
      ceka = false;
    };
    const odgovori = (i: number) => {
      if (ceka || n >= stihovi.length) return;
      ceka = true;
      const x = stihovi[n++];
      const dobro = i === x.strana;
      if (dobro) $(el, '#tacnih').textContent = String(++tacnih);
      else promaseno.push(x);
      dugmad[x.strana].classList.add('kv-tacno');
      if (!dobro) dugmad[i].classList.add('kv-netacno');
      setTimeout(() => (n < stihovi.length ? list.isConnected && stih() : kraj()), dobro ? 260 : 900);
    };
    dugmad.forEach((d, i) => d.addEventListener('click', () => odgovori(i)));
    const taster = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') odgovori(0);
      else if (e.key === 'ArrowRight') odgovori(1);
    };
    document.addEventListener('keydown', taster);
    // Prevlačenje lista levo ili desno.
    let x0: number | null = null;
    list.addEventListener('pointerdown', (e) => {
      x0 = e.clientX;
      list.setPointerCapture(e.pointerId);
    });
    list.addEventListener('pointermove', (e) => {
      if (x0 !== null && !ceka) list.style.transform = `translateX(${e.clientX - x0}px) rotate(${(e.clientX - x0) / 40}deg)`;
    });
    const pusti = (e: PointerEvent) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (e.type === 'pointerup' && Math.abs(dx) > 60) odgovori(dx < 0 ? 0 : 1);
      else if (!ceka) list.style.transform = '';
    };
    list.addEventListener('pointerup', pusti);
    list.addEventListener('pointercancel', pusti);

    const sat = setInterval(() => {
      const ostalo = Math.max(0, SEKUNDI - (performance.now() - pocetakVremena) / 1000);
      $(el, '#vreme').textContent = String(Math.ceil(ostalo));
      $(el, '#traka').style.width = `${(ostalo / SEKUNDI) * 100}%`;
      if (!ostalo) kraj();
    }, 200);
    let gotovo = false;
    ocisti = () => {
      gotovo = true;
      clearInterval(sat);
      document.removeEventListener('keydown', taster);
    };
    const kraj = () => {
      if (gotovo) return;
      ocisti();
      const poruka = r ? '' : rekord(`dvoje-strofe:${[...par].sort().join('+')}`, tacnih);
      el.innerHTML = `<h3 class="kv-pitanje">Тачно: ${tacnih}, погрешно: ${promaseno.length}</h3><p class="kv-tiho">${poruka}</p>
        ${promaseno.length ? `<ul class="kv-spisak">${promaseno.map((x) => `<li><span class="kv-kurziv">${esc(x.s[0].replace(/[\s.,;:!?…–—-]+$/, ''))}…</span> <a href="${esc(uKlijent(vezaPesme(b.po.get(x.p)!, x.i)))}">${esc(kratko(x.p))}, „${esc(b.po.get(x.p)!.pesme[x.i][1])}“</a></li>`).join('')}</ul>` : ''}
        ${krajHtml(r, '<button type="button" class="dugme dugme--glavno" id="ponovo">Још једном</button><button type="button" class="dugme" id="promeni">Други песници</button>')}`;
      ukljuciKraj(el, r, tacnih, igraj);
      el.querySelector('#promeni')?.addEventListener('click', pocetak);
      idiNa($(el, '.kv-pitanje'));
    };
    stih();
    idiNa(list);
  };
  if (r) {
    izabrani = jedan(r.tezina === 'lakse' ? LAKI : TESKI);
    igraj();
  } else pocetak();
  return () => ocisti();
};
