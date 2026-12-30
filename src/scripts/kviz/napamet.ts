/** Nauči napamet: iz kruga u krug nestaje sve više reči, a igrač ih upisuje; naučena pesma se vraća na ponavljanje. */
import { vezaPesme } from '../../lib/kviz/pitanja';
import { jedan } from '../../lib/kviz/slucaj';
import { danasISO } from '../../lib/pesma-dana';
import { normalizuj } from '../../lib/pismo';
import { $, esc, idiNa, krajHtml, sacuvaj, ucitaj, ukljuciKraj, veza, type Igra, type Runda } from './zajednicko';

const KRUGOVI = ['Прочитај', 'Мање речи', 'Пола речи', 'Прва слова', 'Без речи'];
/** Posle koliko dana se naučena pesma ponavlja. */
const RAZMACI = [1, 3, 7, 16, 35];
/** Koliki deo reči igrač treba sam da upiše da bi pesma bila naučena. */
const NAUCENO = 0.8;
const zaDana = (n: number) => danasISO(new Date(Date.now() + n * 86400000));
const svedi = (s: string) => normalizuj(s).replace(/ /g, '');

/** Koliko naučenih pesama danas čeka ponavljanje. */
export const zaPonavljanje = () => Object.values(ucitaj().napamet ?? {}).filter(([, dan]) => dan <= danasISO()).length;

/** Crta strofe sa prazninama za upis; `kraj` dobija broj samostalno upisanih i svih sakrivenih reči. */
function upis(el: HTMLElement, strofe: string[][], krug: number, kraj: (tacno: number, ukupno: number) => void): void {
  let n = 0;
  const rec = (r: string) => {
    const m = r.match(/^([^\p{L}]*)(\p{L}[\p{L}\p{M}’'ʼ-]*)(.*)$/u);
    if (!m) return esc(r);
    const redni = (n++ * 7 + krug) % 4;
    if (!(krug >= 3 || (krug === 1 && redni === 0) || (krug === 2 && redni < 2))) return esc(r);
    return `<span class="kv-spoj">${esc(m[1])}<input class="kv-unos" type="text" data-r="${esc(m[2])}" aria-label="Реч која недостаје" ${krug === 3 ? `placeholder="${esc(Array.from(m[2])[0])}"` : ''} style="width:${(Array.from(m[2]).length * 0.9).toFixed(1)}ch" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />${esc(m[3])}</span>`;
  };
  el.innerHTML = `<div class="kv-napamet">${strofe.map((s) => `<p>${s.map((r) => `<span class="kv-red">${r.split(/\s+/).map(rec).join(' ')}</span>`).join('')}</p>`).join('')}</div>
    ${krug ? '<div class="kv-dugmad"><button type="button" class="dugme" id="pokazi">Покажи реч</button></div>' : ''}`;
  if (!krug) return;
  const polja = () => [...el.querySelectorAll<HTMLInputElement>('.kv-unos')];
  const ukupno = polja().length;
  let tacno = 0;
  let sada = polja()[0];
  const popuni = (p: HTMLInputElement, sam: boolean) => {
    if (sam) tacno++;
    const sve = polja();
    const i = sve.indexOf(p);
    const sledece = sve[i + 1] ?? sve.find((x) => x !== p);
    // Fokus prelazi pre uklanjanja polja, da se tastatura na telefonu ne zatvori.
    sledece?.focus({ preventScroll: true });
    const gotova = document.createElement('span');
    gotova.className = sam ? 'kv-upisana' : 'kv-pokazana';
    gotova.textContent = p.dataset.r!;
    p.replaceWith(gotova);
    if (sledece) {
      sada = sledece;
      const y = sledece.getBoundingClientRect();
      if (y.top < 90 || y.bottom > (visualViewport?.height ?? innerHeight) - 100) sledece.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else {
      $(el, '#pokazi').remove();
      kraj(tacno, ukupno);
    }
  };
  const proveri = (p: HTMLInputElement) => {
    if (!svedi(p.value)) return;
    if (svedi(p.value) === svedi(p.dataset.r!)) popuni(p, true);
    else p.classList.add('kv-pogresno');
  };
  const okvir = $(el, '.kv-napamet');
  okvir.addEventListener('focusin', (e) => {
    if (e.target instanceof HTMLInputElement) sada = e.target;
  });
  okvir.addEventListener('input', (e) => {
    const p = e.target as HTMLInputElement;
    p.classList.remove('kv-pogresno');
    if ((e as InputEvent).isComposing) return;
    // Razmak posle reči znači „gotovo“; razmak ili zarez pre reči se preskaču.
    const razmak = /\S\s+$/.test(p.value);
    p.value = p.value.replace(/^[^\p{L}]+|\s+$/gu, '');
    if (razmak || svedi(p.value) === svedi(p.dataset.r!)) proveri(p);
  });
  okvir.addEventListener('compositionend', (e) => {
    const p = e.target as HTMLInputElement;
    if (svedi(p.value) === svedi(p.dataset.r!)) proveri(p);
  });
  okvir.addEventListener('focusout', (e) => {
    const p = e.target;
    if (p instanceof HTMLInputElement && p.isConnected && svedi(p.value) !== svedi(p.dataset.r!)) proveri(p);
  });
  okvir.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) proveri(e.target);
  });
  $(el, '#pokazi').addEventListener('click', () => popuni(sada, false));
}

const ishod = (tacno: number, ukupno: number) => `Сами сте уписали ${tacno} од ${ukupno} речи.`;

export const napamet: Igra = (el, b, r) => {
  const pesme = b.d.napamet.map(([id, i, delovi]) => {
    const p = b.po.get(id)!;
    return { kljuc: `${id}/${p.pesme[i][0]}`, p, i, naslov: p.pesme[i][1], delovi };
  });
  type Pesma = (typeof pesme)[number];
  const naslovHtml = (x: Pesma) => `<h3 class="kv-pitanje">„${esc(x.naslov)}“, ${esc(x.p.ime)}</h3>`;
  if (r) return runda(r);

  /** U velikom kvizu: jedna strofa se pročita, pa se upisuju reči koje nedostaju. */
  function runda(r: Runda): void {
    const x = jedan(pesme.filter((y) => y.delovi.some((d) => d.length === 4)));
    const deo = [jedan(x.delovi.filter((d) => d.length === 4))];
    el.innerHTML = `${naslovHtml(x)}<p class="kv-uputstvo">Запамтите строфу, па упишите речи које нестану.</p><div id="upis"></div><div id="ishod"></div><button type="button" class="dugme dugme--glavno kv-siroko" id="spreman">Спреман сам</button>`;
    upis($(el, '#upis'), deo, 0, () => {});
    $(el, '#spreman').addEventListener('click', () => {
      $(el, '#spreman').remove();
      $(el, '.kv-uputstvo').remove();
      upis($(el, '#upis'), deo, r.tezina === 'lakse' ? 2 : 4, (tacno, ukupno) => {
        $(el, '#ishod').innerHTML = `<p>${ishod(tacno, ukupno)}</p>${krajHtml(r, '')}`;
        ukljuciKraj(el, r, (10 * tacno) / ukupno, () => {});
        idiNa($(el, '#ponovo'));
      });
      $(el, '.kv-unos').focus({ preventScroll: true });
    });
  }

  const spisak = () => {
    const naucene = ucitaj().napamet ?? {};
    const danas = danasISO();
    const red = [...pesme].sort((x, y) => x.p.od - y.p.od || x.naslov.localeCompare(y.naslov, 'sr'));
    const stavka = (x: Pesma) => `<li><button type="button" data-p="${esc(x.kljuc)}"><span>${esc(x.naslov)}</span><small>${esc(x.p.ime)}${naucene[x.kljuc] ? ', научена' : ''}</small></button></li>`;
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

  const uci = (x: Pesma, ponavljanje: boolean) => {
    /** Deo koji se uči; `delovi.length` je cela pesma. */
    let deo = ponavljanje || x.delovi.length === 1 ? x.delovi.length : 0;
    let krug = ponavljanje ? 4 : 0;
    const cela = () => deo === x.delovi.length;
    const prikazi = (skoci = true) => {
      el.innerHTML = `${naslovHtml(x)}
        ${x.delovi.length > 1 ? `<div class="kv-nivo kv-delovi" role="group" aria-label="Део песме">${x.delovi.map((_, i) => `<button type="button" data-deo="${i}" aria-pressed="${i === deo}" aria-label="Део ${i + 1}">${i + 1}</button>`).join('')}<button type="button" data-deo="${x.delovi.length}" aria-pressed="${cela()}">Цела</button></div>` : ''}
        <div class="kv-nivo kv-krugovi" role="group" aria-label="Круг">${KRUGOVI.map((k, i) => `<button type="button" data-krug="${i}" aria-pressed="${i === krug}">${k}</button>`).join('')}</div>
        <div id="upis"></div><p id="ishod" aria-live="polite"></p>
        <div class="kv-dugmad"><button type="button" class="dugme dugme--glavno" id="dalje" ${krug ? 'hidden' : ''}>Даље</button><button type="button" class="dugme" id="ponovi" hidden>Понови круг</button>
          <button type="button" class="dugme" id="spisak">Друга песма</button>${veza(vezaPesme(x.p, x.i), 'Отвори песму')}</div>`;
      const strofe = cela() ? x.delovi : [x.delovi[deo]];
      upis($(el, '#upis'), strofe, krug, (tacno, ukupno) => {
        const zna = tacno / ukupno >= NAUCENO;
        $(el, '#ishod').textContent = ishod(tacno, ukupno);
        const poslednji = krug === KRUGOVI.length - 1;
        if (poslednji && cela() && zna) return naucena(tacno, ukupno);
        // Cela pesma se računa kao naučena tek kad se bez pomoći upiše većina reči.
        $(el, '#dalje').hidden = poslednji && cela();
        $(el, '#ponovi').hidden = false;
        idiNa($(el, poslednji && cela() ? '#ponovi' : '#dalje'));
      });
      el.querySelectorAll<HTMLElement>('[data-deo]').forEach((d) => d.addEventListener('click', () => ((deo = Number(d.dataset.deo)), prikazi(false))));
      el.querySelectorAll<HTMLElement>('[data-krug]').forEach((d) => d.addEventListener('click', () => ((krug = Number(d.dataset.krug)), prikazi(false))));
      $(el, '#spisak').addEventListener('click', spisak);
      $(el, '#ponovi').addEventListener('click', () => prikazi());
      $(el, '#dalje').addEventListener('click', () => {
        if (krug < KRUGOVI.length - 1) krug++;
        else {
          deo++;
          krug = cela() ? KRUGOVI.length - 1 : 0;
        }
        prikazi();
      });
      if (krug) $(el, '.kv-unos').focus({ preventScroll: true });
      else if (skoci) idiNa($(el, '.kv-pitanje'));
    };
    const naucena = (tacno: number, ukupno: number) => {
      const puta = ponavljanje ? (ucitaj().napamet?.[x.kljuc]?.[0] ?? 0) : 0;
      const dana = RAZMACI[Math.min(puta, RAZMACI.length - 1)];
      sacuvaj((s) => ((s.napamet ??= {})[x.kljuc] = [puta + 1, zaDana(dana)]));
      el.innerHTML = `<h3 class="kv-pitanje">„${esc(x.naslov)}“ је научена</h3><p>${ishod(tacno, ukupno)} ${dana === 1 ? 'Сутра' : `За ${dana} дана`} ће стајати на врху списка, за понављање.</p>
        <div class="kv-dugmad"><button type="button" class="dugme dugme--glavno" id="spisak">Друга песма</button></div>`;
      $(el, '#spisak').addEventListener('click', spisak);
      idiNa($(el, '.kv-pitanje'));
    };
    prikazi();
  };
  spisak();
};
