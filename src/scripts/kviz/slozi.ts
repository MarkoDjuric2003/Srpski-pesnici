/** Složi strofu: četiri ispremeštana stiha se vraćaju u red prevlačenjem, dodirom ili strelicama. */
import { vezaPesme } from '../../lib/kviz/pitanja';
import { promesaj } from '../../lib/kviz/slucaj';
import { $, esc, idiNa, krajHtml, poena, rekord, ukljuciKraj, veza, type Igra } from './zajednicko';

export const slozi: Igra = (el, b, r) => {
  const STROFA = r ? 2 : 5;
  const POENI = !r ? [10, 6, 3] : r.tezina === 'lakse' ? [5, 3, 2] : [5, 2];
  const partija = () => {
    const poznate = b.d.strofe.filter(([p]) => r?.tezina === 'teze' || (b.po.get(p)!.poz && (!r || b.po.get(p)!.od > 1810)));
    const izbor = promesaj(poznate).slice(0, STROFA);
    let ukupno = 0;
    let n = 0;

    const prikazi = () => {
      const [id, i, stihovi] = izbor[n];
      const p = b.po.get(id)!;
      let red = promesaj([0, 1, 2, 3]);
      while (red.every((x, j) => x === j)) red = promesaj(red);
      let pokusaj = 0;
      el.innerHTML = `<p class="kv-tok"><span>${n + 1} од ${STROFA}</span><span>Поени: <strong>${ukupno}</strong></span></p>
        <h3 class="kv-pitanje">„${esc(p.pesme[i][1])}“, ${esc(p.ime)}</h3><p class="kv-uputstvo">Превуците стихове у прави ред, или додирните два да замене места.</p>
        <ol class="kv-slozi">${red.map((x) => `<li tabindex="0" role="button" data-x="${x}">${esc(stihovi[x])}</li>`).join('')}</ol>
        <div id="ishod" aria-live="polite"></div><button type="button" class="dugme dugme--glavno kv-siroko" id="proveri">Провери</button>`;
      if (n) idiNa($(el, '.kv-pitanje'));
      const lista = $(el, '.kv-slozi');
      const redovi = () => [...lista.children] as HTMLElement[];
      let gotovo = false;
      let izabran: HTMLElement | null = null;
      const zameni = (a: HTMLElement, c: HTMLElement) => {
        const mesto = document.createComment('');
        a.replaceWith(mesto);
        c.replaceWith(a);
        mesto.replaceWith(c);
      };
      const skini = () => redovi().forEach((r) => r.classList.remove('kv-tacno', 'kv-netacno'));

      let vuce: { li: HTMLElement; y: number; krenulo: boolean } | null = null;
      lista.addEventListener('pointerdown', (e) => {
        const li = (e.target as Element).closest<HTMLElement>('li');
        if (!li || gotovo || e.button) return;
        vuce = { li, y: e.clientY, krenulo: false };
        lista.setPointerCapture(e.pointerId);
      });
      lista.addEventListener('pointermove', (e) => {
        if (!vuce) return;
        const { li } = vuce;
        if (!vuce.krenulo) {
          if (Math.abs(e.clientY - vuce.y) < 7) return;
          vuce.krenulo = true;
          li.classList.add('kv-vuce');
          izabran?.setAttribute('aria-pressed', 'false');
          izabran = null;
          skini();
        }
        li.style.transform = `translateY(${e.clientY - vuce.y}px)`;
        const sused = e.clientY > vuce.y ? li.nextElementSibling : li.previousElementSibling;
        if (!(sused instanceof HTMLElement)) return;
        const r = sused.getBoundingClientRect();
        const preko = e.clientY > vuce.y ? e.clientY > r.top + r.height / 2 : e.clientY < r.top + r.height / 2;
        if (!preko) return;
        const pre = li.offsetTop;
        if (e.clientY > vuce.y) sused.after(li);
        else sused.before(li);
        vuce.y += li.offsetTop - pre;
        li.style.transform = `translateY(${e.clientY - vuce.y}px)`;
      });
      const pusti = (e: PointerEvent) => {
        if (!vuce) return;
        const { li, krenulo } = vuce;
        vuce = null;
        li.style.transform = '';
        li.classList.remove('kv-vuce');
        if (!krenulo && e.type === 'pointerup') dodir(li);
      };
      lista.addEventListener('pointerup', pusti);
      lista.addEventListener('pointercancel', pusti);
      const dodir = (li: HTMLElement) => {
        skini();
        if (izabran && izabran !== li) {
          zameni(izabran, li);
          izabran.setAttribute('aria-pressed', 'false');
          izabran = null;
        } else {
          const ukljuci = izabran !== li;
          li.setAttribute('aria-pressed', String(ukljuci));
          izabran = ukljuci ? li : null;
        }
      };
      lista.addEventListener('keydown', (e) => {
        const li = (e.target as Element).closest<HTMLElement>('li');
        if (!li || gotovo) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          dodir(li);
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          skini();
          const s = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling;
          if (s) (e.key === 'ArrowUp' ? s.before(li) : s.after(li));
          li.focus();
        }
      });

      const dugme = $(el, '#proveri');
      dugme.addEventListener('click', () => {
        if (gotovo) {
          n++;
          return n < STROFA ? prikazi() : kraj();
        }
        const dobri = redovi().map((r, j) => Number(r.dataset.x) === j);
        izabran?.setAttribute('aria-pressed', 'false');
        izabran = null;
        const sve = dobri.every(Boolean);
        if (!sve && ++pokusaj < POENI.length) {
          redovi().forEach((r, j) => {
            r.classList.toggle('kv-tacno', dobri[j]);
            r.classList.toggle('kv-netacno', !dobri[j]);
          });
          $(el, '#ishod').innerHTML = `<p class="kv-tiho">Зелени су на свом месту. Преостало покушаја: ${POENI.length - pokusaj}.</p>`;
          return;
        }
        gotovo = true;
        const dobijeno = sve ? POENI[pokusaj] : 0;
        ukupno += dobijeno;
        redovi().sort((r, s) => Number(r.dataset.x) - Number(s.dataset.x)).forEach((r) => {
          lista.append(r);
          r.classList.remove('kv-netacno');
          r.classList.add('kv-tacno');
        });
        $(el, '.kv-tok strong').textContent = String(ukupno);
        $(el, '#ishod').innerHTML = `<p class="kv-poruka ${sve ? '' : 'kv-poruka--ne'}"><strong>${sve ? `Тачно, ${poena(dobijeno)}.` : 'Ово је прави ред.'}</strong></p>${r ? '' : `<p>${veza(vezaPesme(p, i), 'Отвори песму')}</p>`}`;
        dugme.textContent = n + 1 < STROFA ? 'Следећа строфа' : 'Резултат';
        idiNa(dugme);
      });
    };
    const kraj = () => {
      const poruka = r ? '' : rekord('slozi', ukupno);
      el.innerHTML = `<h3 class="kv-pitanje">${poena(ukupno)} од ${STROFA * POENI[0]}</h3><p class="kv-tiho">${poruka}</p>
        ${krajHtml(r, '<button type="button" class="dugme dugme--glavno" id="ponovo">Нових пет строфа</button>')}`;
      ukljuciKraj(el, r, ukupno, partija);
      idiNa($(el, '.kv-pitanje'));
    };
    prikazi();
  };
  partija();
};
