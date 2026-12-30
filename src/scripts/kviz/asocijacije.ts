/** Asocijacije kao u Slagalici: četiri kolone, pa konačno rešenje. */
import { jedan } from '../../lib/kviz/slucaj';
import { normalizuj } from '../../lib/pismo';
import { $, idiNa, krajHtml, poena, rekord, sacuvaj, ucitaj, ukljuciKraj, type Igra } from './zajednicko';

const SLOVA = ['А', 'Б', 'В', 'Г'];

export const asocijacije: Igra = (el, b, r) => {
  const nova = () => {
    // Prvo one koje igrač još nije video.
    const sve = b.d.asocijacije.map((_, i) => i).filter((i) => !r || b.d.asocijacije[i].t === (r.tezina === 'lakse' ? 1 : 2));
    const vidjene = ucitaj().asocijacije ?? [];
    const nove = sve.filter((i) => !vidjene.includes(i));
    const broj = jedan(nove.length ? nove : sve.filter((i) => i !== vidjene.at(-1)));
    sacuvaj((s) => (s.asocijacije = nove.length ? [...vidjene, broj] : [...vidjene.filter((i) => !sve.includes(i)), broj]));
    const a = b.d.asocijacije[broj];
    const otvoreno = a.kolone.map(() => 0);
    const reseno = a.kolone.map(() => false);
    let poeni = 0;
    /** Rešenje koje se upisuje: redni broj kolone, 4 = konačno. */
    let cilj = 4;
    let gotovo = false;
    el.innerHTML = `<p class="kv-tok"><span></span><span>Поени: <strong id="poeni">0</strong></span></p>
      <div class="kv-aso">${a.kolone
        .map((_, k) => `<div role="group" aria-label="Колона ${SLOVA[k]}">${[0, 1, 2, 3].map((i) => `<button type="button" data-k="${k}" data-i="${i}">${SLOVA[k]}${i + 1}</button>`).join('')}<button type="button" class="kv-aso__resenje" data-cilj="${k}">${SLOVA[k]}: ?</button></div>`)
        .join('')}<button type="button" class="kv-aso__resenje kv-aso__konacno" data-cilj="4">Коначно решење: ?</button></div>
      <form class="kv-polje" autocomplete="off"><label for="aso-unos" id="aso-oznaka"></label><input id="aso-unos" type="text" autocapitalize="off" spellcheck="false" /><button type="submit" class="dugme dugme--glavno">Провери</button></form>
      <p class="kv-tiho" id="poruka" aria-live="polite"></p><div id="kraj"><button type="button" class="dugme" id="predaja">Прикажи решења</button></div>`;
    const unos = $<HTMLInputElement>(el, '#aso-unos');
    const poruka = $(el, '#poruka');
    const izaberi = (c: number, fokus = true) => {
      cilj = c;
      el.querySelectorAll<HTMLElement>('[data-cilj]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.cilj) === c)));
      $(el, '#aso-oznaka').textContent = c === 4 ? 'Коначно решење' : `Решење колоне ${SLOVA[c]}`;
      if (fokus) unos.focus();
    };
    const otvori = (k: number, i: number) => {
      const d = $<HTMLButtonElement>(el, `[data-k="${k}"][data-i="${i}"]`);
      if (d.disabled) return;
      d.disabled = true;
      d.textContent = a.kolone[k].polja[i];
      d.classList.add('kv-otvoreno');
      otvoreno[k]++;
    };
    const resi = (k: number, dobijeno: boolean) => {
      if (reseno[k]) return;
      if (dobijeno) poeni += 5 + 4 - otvoreno[k];
      reseno[k] = true;
      for (let i = 0; i < 4; i++) otvori(k, i);
      const d = $<HTMLButtonElement>(el, `[data-cilj="${k}"]`);
      d.disabled = true;
      d.textContent = a.kolone[k].resenje[0];
      d.classList.add(dobijeno ? 'kv-tacno' : 'kv-otvoreno');
    };
    const zavrsi = (dobijeno: boolean) => {
      a.kolone.forEach((_, k) => resi(k, dobijeno));
      if (dobijeno) poeni += 10;
      gotovo = true;
      const d = $<HTMLButtonElement>(el, '[data-cilj="4"]');
      d.disabled = true;
      d.textContent = a.resenje[0];
      d.classList.add(dobijeno ? 'kv-tacno' : 'kv-otvoreno');
      $(el, '#poeni').textContent = String(poeni);
      $(el, '.kv-polje').hidden = true;
      poruka.textContent = '';
      $(el, '#kraj').innerHTML = `<h3 class="kv-pitanje">${poena(poeni)}</h3><p class="kv-tiho">${r ? '' : rekord('asocijacije', poeni)}</p>${krajHtml(r, '<button type="button" class="dugme dugme--glavno" id="ponovo">Нова асоцијација</button>')}`;
      ukljuciKraj(el, r, (10 * poeni) / najvise, nova);
      idiNa($(el, '#kraj h3'));
    };
    $(el, '.kv-aso').addEventListener('click', (e) => {
      const d = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!d || d.disabled || gotovo) return;
      if (d.dataset.cilj) return izaberi(Number(d.dataset.cilj));
      otvori(Number(d.dataset.k), Number(d.dataset.i));
      izaberi(Number(d.dataset.k), false);
      poruka.textContent = '';
    });
    $(el, '.kv-polje').addEventListener('submit', (e) => {
      e.preventDefault();
      const t = normalizuj(unos.value);
      if (!t) return unos.focus();
      const tacno = (cilj === 4 ? a.resenje : a.kolone[cilj].resenje).some((r) => normalizuj(r) === t);
      if (!tacno) {
        poruka.textContent = `„${unos.value.trim()}“ није решење.`;
        unos.select();
        return;
      }
      unos.value = '';
      if (cilj === 4) return zavrsi(true);
      resi(cilj, true);
      $(el, '#poeni').textContent = String(poeni);
      poruka.textContent = 'Тачно.';
      izaberi(4, false);
    });
    $(el, '#predaja').addEventListener('click', () => zavrsi(false));
    // U lakšem velikom kvizu po dva polja su odmah otvorena.
    if (r?.tezina === 'lakse') a.kolone.forEach((_, k) => [0, 1].forEach((i) => otvori(k, i)));
    const najvise = 10 + otvoreno.reduce((z, o) => z + 9 - o, 0);
    izaberi(4, false);
  };
  nova();
};
