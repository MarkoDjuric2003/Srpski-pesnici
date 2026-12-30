/** Veliki kviz: svih devet igara zaredom, lakše ili teže; svaka nosi do deset poena. */
import { $, esc, idiNa, poena, rekord, sacuvaj, ucitaj, type Igra, type Tezina } from './zajednicko';

const NAZIV: Record<Tezina, string> = { lakse: 'Лакше', teze: 'Теже' };

export const velikiKviz =
  (igre: { id: string; igra: Igra; ime: () => string }[]): Igra =>
  (el, b) => {
    let napusti: void | (() => void);
    const najvise = igre.length * 10;

    const pocetak = () => {
      const s = ucitaj();
      const zapoceto = s.veliki;
      const dugme = (t: Tezina, opis: string) =>
        `<button type="button" data-tezina="${t}"><b>${NAZIV[t]}</b><small>${opis}${s.najbolje[`veliki:${t}`] === undefined ? '' : `<br />Најбољи резултат: ${s.najbolje[`veliki:${t}`]} од ${najvise}`}</small></button>`;
      el.innerHTML = `${zapoceto ? `<button type="button" class="dugme dugme--glavno kv-siroko" id="nastavi">Настави започети, ${zapoceto.poeni.length + 1}. игра</button><p class="kv-tiho">Или почни нови:</p>` : ''}
        <div class="kv-tezina">${dugme('lakse', 'Познати песници, више помоћи')}${dugme('teze', 'Више песника, мање помоћи')}</div>`;
      $(el, '.kv-tezina').addEventListener('click', (e) => {
        const t = (e.target as Element).closest<HTMLElement>('[data-tezina]')?.dataset.tezina as Tezina | undefined;
        if (t) runda(t, []);
      });
      el.querySelector('#nastavi')?.addEventListener('click', () => runda(zapoceto!.t, zapoceto!.poeni));
    };

    const runda = (t: Tezina, poeni: number[]) => {
      napusti?.();
      napusti = undefined;
      const n = poeni.length;
      if (n >= igre.length) return kraj(t, poeni);
      sacuvaj((s) => (s.veliki = { t, poeni }));
      const zbir = poeni.reduce((a, c) => a + c, 0);
      el.innerHTML = `<p class="kv-runda" tabindex="-1"><b>${esc(igre[n].ime())}</b><span>${n + 1} од ${igre.length}, ${NAZIV[t].toLowerCase()}</span><span>${poena(zbir)}</span></p>
        <div class="kv-koraci" aria-hidden="true">${igre.map((_, i) => `<i class="${i < n ? 'kv-proslo' : i === n ? 'kv-sada' : ''}"></i>`).join('')}</div>
        <div id="runda"></div><button type="button" class="dugme" id="preskoci">Прескочи игру</button>`;
      let gotovo = false;
      const dalje = (p: number) => {
        if (gotovo) return;
        gotovo = true;
        runda(t, [...poeni, p]);
      };
      $(el, '#preskoci').addEventListener('click', () => dalje(0));
      napusti = igre[n].igra($(el, '#runda'), b, { tezina: t, kraj: dalje });
      scrollTo({ top: 0, behavior: 'instant' });
      $(el, '.kv-runda').focus({ preventScroll: true });
    };

    const kraj = (t: Tezina, poeni: number[]) => {
      const zbir = poeni.reduce((a, c) => a + c, 0);
      sacuvaj((s) => delete s.veliki);
      el.innerHTML = `<h3 class="kv-pitanje">${NAZIV[t]}: ${zbir} од ${najvise} поена</h3><p class="kv-tiho">${rekord(`veliki:${t}`, zbir)}</p>
        <table class="kv-tabela"><tbody>${igre.map((x, i) => `<tr><td>${esc(x.ime())}</td><td>${poeni[i]} од 10</td></tr>`).join('')}</tbody></table>
        <div class="kv-dugmad"><button type="button" class="dugme dugme--glavno" id="ponovo">Нови велики квиз</button></div>`;
      $(el, '#ponovo').addEventListener('click', pocetak);
      idiNa($(el, '.kv-pitanje'));
      scrollTo({ top: 0, behavior: 'instant' });
    };
    pocetak();
    return () => napusti?.();
  };
