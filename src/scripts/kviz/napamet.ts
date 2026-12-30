/** Nauči napamet: iz kruga u krug nestaje sve više reči; naučena pesma se vraća na ponavljanje. */
import { vezaPesme } from '../../lib/kviz/pitanja';
import { danasISO } from '../../lib/pesma-dana';
import { $, esc, idiNa, sacuvaj, ucitaj, veza, type Igra } from './zajednicko';

const KRUGOVI = ['Прочитај', 'Мање речи', 'Пола речи', 'Прва слова', 'Без речи'];
/** Posle koliko dana se naučena pesma ponavlja. */
const RAZMACI = [1, 3, 7, 16, 35];
const zaDana = (n: number) => danasISO(new Date(Date.now() + n * 86400000));

/** Koliko naučenih pesama danas čeka ponavljanje. */
export const zaPonavljanje = () => Object.values(ucitaj().napamet ?? {}).filter(([, dan]) => dan <= danasISO()).length;

export const napamet: Igra = (el, b) => {
  const pesme = b.d.napamet.map(([id, i, delovi]) => {
    const p = b.po.get(id)!;
    return { kljuc: `${id}/${p.pesme[i][0]}`, p, i, naslov: p.pesme[i][1], delovi };
  });

  const spisak = () => {
    const naucene = ucitaj().napamet ?? {};
    const danas = danasISO();
    const red = [...pesme].sort((x, y) => x.p.od - y.p.od || x.naslov.localeCompare(y.naslov, 'sr'));
    const stavka = (x: (typeof pesme)[number]) => `<li><button type="button" data-p="${esc(x.kljuc)}"><span>${esc(x.naslov)}</span><small>${esc(x.p.ime)}${naucene[x.kljuc] ? ', научена' : ''}</small></button></li>`;
    const zaDanas = red.filter((x) => naucene[x.kljuc] && naucene[x.kljuc][1] <= danas);
    el.innerHTML = `${zaDanas.length ? `<h3 class="kv-pitanje">За понављање</h3><ul class="kv-pesme">${zaDanas.map(stavka).join('')}</ul><h3 class="kv-pitanje">Све песме</h3>` : ''}
      <ul class="kv-pesme">${red.map(stavka).join('')}</ul>`;
    el.querySelectorAll('.kv-pesme').forEach((l) =>
      l.addEventListener('click', (e) => {
        const k = (e.target as Element).closest<HTMLElement>('[data-p]')?.dataset.p;
        const x = pesme.find((y) => y.kljuc === k);
        if (x) uci(x, zaDanas.includes(x));
      }),
    );
  };

  const uci = (x: (typeof pesme)[number], ponavljanje: boolean) => {
    /** Deo koji se uči; `delovi.length` je cela pesma. */
    let deo = ponavljanje || x.delovi.length === 1 ? x.delovi.length : 0;
    let krug = ponavljanje ? 4 : 0;
    const cela = () => deo === x.delovi.length;
    const prikazi = (skoci = true) => {
      const strofe = cela() ? x.delovi : [x.delovi[deo]];
      let n = 0;
      const rec = (r: string) => {
        const m = r.match(/^([^\p{L}]*)(\p{L}[\p{L}\p{M}’'ʼ-]*)(.*)$/u);
        if (!m) return esc(r);
        const redni = (n++ * 7 + krug) % 4;
        const sakrij = krug >= 3 || (krug === 1 && redni === 0) || (krug === 2 && redni < 2);
        if (!sakrij) return esc(r);
        const slova = Array.from(m[2]);
        return `${esc(m[1])}<button type="button" class="kv-rec" aria-label="Скривена реч">${krug === 3 ? `<i>${esc(slova[0])}</i><span>${esc(slova.slice(1).join(''))}</span>` : `<span>${esc(m[2])}</span>`}</button>${esc(m[3])}`;
      };
      const poslednji = krug === KRUGOVI.length - 1;
      el.innerHTML = `<h3 class="kv-pitanje">„${esc(x.naslov)}“, ${esc(x.p.ime)}</h3>
        ${x.delovi.length > 1 ? `<div class="kv-nivo kv-delovi" role="group" aria-label="Део песме">${x.delovi.map((_, i) => `<button type="button" data-deo="${i}" aria-pressed="${i === deo}" aria-label="Део ${i + 1}">${i + 1}</button>`).join('')}<button type="button" data-deo="${x.delovi.length}" aria-pressed="${cela()}">Цела</button></div>` : ''}
        <div class="kv-nivo kv-krugovi" role="group" aria-label="Круг">${KRUGOVI.map((k, i) => `<button type="button" data-krug="${i}" aria-pressed="${i === krug}">${k}</button>`).join('')}</div>
        <div class="kv-napamet">${strofe.map((s) => `<p>${s.map((r) => `<span class="kv-red">${r.split(/\s+/).map(rec).join(' ')}</span>`).join('')}</p>`).join('')}</div>
        ${krug ? '<p class="kv-tiho">Додирните празнину да видите реч.</p>' : ''}
        <div class="kv-dugmad"><button type="button" class="dugme dugme--glavno" id="dalje">${!poslednji ? 'Даље' : !cela() ? (deo + 1 < x.delovi.length ? 'Знам, следећи део' : 'Знам, цела песма') : 'Знам целу песму'}</button>
          <button type="button" class="dugme" id="spisak">Друга песма</button>${veza(vezaPesme(x.p, x.i), 'Отвори песму')}</div>`;
      el.querySelectorAll('.kv-rec').forEach((r) => r.addEventListener('click', () => r.classList.toggle('kv-vidi')));
      el.querySelectorAll<HTMLElement>('[data-deo]').forEach((d) => d.addEventListener('click', () => ((deo = Number(d.dataset.deo)), prikazi(false))));
      el.querySelectorAll<HTMLElement>('[data-krug]').forEach((d) => d.addEventListener('click', () => ((krug = Number(d.dataset.krug)), prikazi(false))));
      $(el, '#spisak').addEventListener('click', spisak);
      $(el, '#dalje').addEventListener('click', () => {
        if (!poslednji) krug++;
        else if (!cela()) {
          deo++;
          krug = cela() ? 3 : 0;
        } else return naucena();
        prikazi();
      });
      if (skoci) idiNa($(el, '.kv-pitanje'));
    };
    const naucena = () => {
      const puta = ponavljanje ? (ucitaj().napamet?.[x.kljuc]?.[0] ?? 0) : 0;
      const dana = RAZMACI[Math.min(puta, RAZMACI.length - 1)];
      sacuvaj((s) => ((s.napamet ??= {})[x.kljuc] = [puta + 1, zaDana(dana)]));
      el.innerHTML = `<h3 class="kv-pitanje">„${esc(x.naslov)}“ је научена</h3><p>${dana === 1 ? 'Сутра' : `За ${dana} дана`} ће стајати на врху списка, за понављање.</p>
        <div class="kv-dugmad"><button type="button" class="dugme dugme--glavno" id="spisak">Друга песма</button></div>`;
      $(el, '#spisak').addEventListener('click', spisak);
      idiNa($(el, '.kv-pitanje'));
    };
    prikazi();
  };
  spisak();
};
