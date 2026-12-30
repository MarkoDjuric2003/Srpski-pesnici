/** Klasična pitanja sa četiri ponuđena odgovora. */
import { napraviKrug, type Izbor, type Pitanje } from '../../lib/kviz/pitanja';
import { promesaj } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, krajHtml, rekord, ukljuciKraj, uKlijent, ucitaj, veza, type Igra } from './zajednicko';

export const pitanja: Igra = (el, b, r) => {
  const par = new URLSearchParams(location.search);
  const poEpohi = b.d.epohe.map((e) => ({ e, p: b.d.pesnici.filter((x) => x.e === e.id) }));

  const pocetak = () => {
    el.innerHTML = `<fieldset class="kv-izbor"><legend class="sr-only">Питања</legend>
      <label><input type="radio" name="nacin" value="poznati" checked /> <span>Познати песници</span></label>
      <label><input type="radio" name="nacin" value="svi" /> <span>Сви песници</span></label>
      <label><input type="radio" name="nacin" value="epoha" /> <span>По епохи</span>
        <select id="izbor-epoha" aria-label="Епоха">${poEpohi.map(({ e }) => `<option value="${e.id}">${esc(e.naziv)}</option>`).join('')}</select></label>
      <label><input type="radio" name="nacin" value="pesnik" /> <span>По песнику</span>
        <select id="izbor-pesnik" aria-label="Песник">${poEpohi
          .map(({ e, p }) => `<optgroup label="${esc(e.naziv)}">${p.map((x) => `<option value="${x.id}">${esc(x.ime)}</option>`).join('')}</optgroup>`)
          .join('')}</select></label></fieldset>
      <button type="button" class="dugme dugme--glavno kv-siroko" id="pocni">Почни</button><p class="kv-tiho" id="najbolje"></p>`;
    const epoha = $<HTMLSelectElement>(el, '#izbor-epoha');
    const pesnik = $<HTMLSelectElement>(el, '#izbor-pesnik');
    const postavi = (v: string) => ($<HTMLInputElement>(el, `input[value="${v}"]`).checked = true);
    const p = par.get('pesnik');
    const e = par.get('epoha');
    if (p && b.po.has(p)) {
      pesnik.value = p;
      postavi('pesnik');
    } else if (e && b.epoha.has(e)) {
      epoha.value = e;
      postavi('epoha');
    }
    const izbor = (): Izbor => {
      const v = $<HTMLInputElement>(el, 'input[name="nacin"]:checked').value;
      return v === 'epoha' ? { vrsta: 'epoha', id: epoha.value } : v === 'pesnik' ? { vrsta: 'pesnik', id: pesnik.value } : { vrsta: v as 'poznati' | 'svi' };
    };
    const najbolje = () => {
      const n = ucitaj().najbolje[kljuc(izbor())];
      $(el, '#najbolje').textContent = n === undefined ? '' : `Најбољи резултат: ${n}.`;
    };
    $(el, '.kv-izbor').addEventListener('change', (x) => {
      if (x.target === epoha) postavi('epoha');
      if (x.target === pesnik) postavi('pesnik');
      najbolje();
    });
    najbolje();
    $(el, '#pocni').addEventListener('click', () => krug(izbor()));
  };
  const kljuc = (i: Izbor) => ('id' in i ? `${i.vrsta}:${i.id}` : i.vrsta);

  const krug = (izbor: Izbor) => {
    const lista = r
      ? napraviKrug(b, izbor, 5, Math.random, r.tezina === 'lakse' ? ['autor', 'pesma', 'epoha', 'stih'] : ['rodjen', 'umro', 'godina', 'stih', 'ko-rodjen'])
      : napraviKrug(b, izbor, 10);
    const promaseno: Pitanje[] = [];
    let n = 0;
    const prikazi = () => {
      const q = lista[n];
      const odgovori = promesaj(q.ponudjeni);
      const tacan = odgovori.indexOf(q.ponudjeni[0]);
      el.innerHTML = `<p class="kv-tok"><span>${n + 1} од ${lista.length}</span><span>Тачно: <strong>${n - promaseno.length}</strong></span></p>
        <div class="kv-traka" aria-hidden="true"><span style="width:${(n / lista.length) * 100}%"></span></div>
        <h3 class="kv-pitanje" id="pitanje-tekst">${esc(q.pitanje)}</h3>${q.navod ? `<p class="kv-stih">${esc(q.navod)}</p>` : ''}
        <div class="kv-odgovori" role="group" aria-labelledby="pitanje-tekst">${odgovori.map((o, i) => `<button type="button" data-i="${i}"><span>${esc(o)}</span></button>`).join('')}</div>
        <div aria-live="polite" id="povratna"></div>`;
      if (n) idiNa($(el, '.kv-pitanje'));
      $(el, '.kv-odgovori').addEventListener('click', (e) => {
        const d = (e.target as Element).closest<HTMLButtonElement>('button');
        if (!d || d.disabled) return;
        const dobro = Number(d.dataset.i) === tacan;
        if (!dobro) promaseno.push(q);
        el.querySelectorAll<HTMLButtonElement>('.kv-odgovori button').forEach((x, i) => {
          x.disabled = true;
          if (i === tacan) x.classList.add('kv-tacno');
          else if (x === d) x.classList.add('kv-netacno');
        });
        $(el, '#povratna').innerHTML = `<p class="kv-poruka ${dobro ? '' : 'kv-poruka--ne'}"><strong>${dobro ? 'Тачно.' : 'Није тачно.'}</strong> ${esc(q.objasnjenje)}</p>
          <div class="kv-dugmad"><button type="button" class="dugme dugme--glavno" id="dalje">${n + 1 < lista.length ? 'Следеће' : 'Резултат'}</button>${veza(q.veza, q.veza.startsWith('/pesme/') ? 'Отвори песму' : 'Отвори песника')}</div>`;
        if (r) $(el, '#povratna a').remove();
        const dalje = $(el, '#dalje');
        dalje.addEventListener('click', () => {
          n++;
          if (n < lista.length) prikazi();
          else kraj();
        });
        idiNa(dalje);
      });
    };
    const kraj = () => {
      const tacnih = lista.length - promaseno.length;
      const poruka = r ? '' : rekord(kljuc(izbor), tacnih);
      el.innerHTML = `<h3 class="kv-pitanje">${tacnih} од ${lista.length} тачних</h3><p class="kv-tiho">${poruka}</p>
        ${promaseno.length ? `<ul class="kv-spisak">${promaseno.map((q) => `<li><span>${esc(q.pitanje)}</span> <a href="${esc(uKlijent(q.veza))}">${esc(q.ponudjeni[0])}</a></li>`).join('')}</ul>` : ''}
        ${krajHtml(r, '<button type="button" class="dugme dugme--glavno" id="ponovo">Нови круг</button><button type="button" class="dugme" id="promeni">Промени избор</button>')}`;
      ukljuciKraj(el, r, tacnih * 2, () => krug(izbor));
      el.querySelector('#promeni')?.addEventListener('click', pocetak);
      idiNa($(el, '.kv-pitanje'));
    };
    prikazi();
  };
  if (r) krug({ vrsta: r.tezina === 'lakse' ? 'poznati' : 'tezi' });
  else pocetak();
};
