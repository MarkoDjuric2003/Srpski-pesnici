/**
 * Hronika (vremenska linija): velika godina prati pesnika na sredini ekrana,
 * a boja pozadine prelazi u boju epohe u kojoj se čitalac nalazi.
 * Podržava i stare veze sa mape: ?epoha=… skroluje na epohu, ?od=… na prvog pesnika od te godine.
 */
const koren = document.querySelector<HTMLElement>('.hronika');
if (koren) pokreni(koren);

function pokreni(koren: HTMLElement) {
  const broj = koren.querySelector<HTMLElement>('#hronika-broj')!;
  const nazivEpohe = koren.querySelector<HTMLElement>('#hronika-epoha')!;
  const mirno = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let trenutna = Number(broj.textContent) || 0;
  let animacija = 0;

  function postaviGodinu(cilj: number) {
    cancelAnimationFrame(animacija);
    if (mirno || Math.abs(cilj - trenutna) > 200) {
      trenutna = cilj;
      broj.textContent = String(cilj);
      return;
    }
    const pocetak = trenutna;
    const t0 = performance.now();
    const trajanje = 550;
    const korak = (t: number) => {
      const x = Math.min(1, (t - t0) / trajanje);
      const glatko = 1 - Math.pow(1 - x, 3);
      trenutna = Math.round(pocetak + (cilj - pocetak) * glatko);
      broj.textContent = String(trenutna);
      if (x < 1) animacija = requestAnimationFrame(korak);
    };
    animacija = requestAnimationFrame(korak);
  }

  // Zapis koji prolazi kroz uski pojas na sredini ekrana određuje godinu.
  const zapisi = new IntersectionObserver(
    (unosi) => {
      for (const u of unosi) {
        if (!u.isIntersecting) continue;
        const g = Number((u.target as HTMLElement).dataset.god);
        if (g) postaviGodinu(g);
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  koren.querySelectorAll<HTMLElement>('.zapis').forEach((z) => zapisi.observe(z));

  // Poglavlje koje zauzima sredinu ekrana određuje boju i naziv epohe.
  const poglavlja = new IntersectionObserver(
    (unosi) => {
      for (const u of unosi) {
        if (!u.isIntersecting) continue;
        const p = u.target as HTMLElement;
        koren.style.setProperty('--boja-hronike', p.dataset.boja!);
        nazivEpohe.textContent = p.dataset.naziv!;
      }
    },
    { rootMargin: '-40% 0px -55% 0px' },
  );
  koren.querySelectorAll<HTMLElement>('.poglavlje').forEach((p) => poglavlja.observe(p));

  // Veze sa mape i drugih strana.
  const parametri = new URLSearchParams(location.search);
  const epoha = parametri.get('epoha')?.split(',')[0];
  const od = Number(parametri.get('od'));
  let cilj: HTMLElement | null = null;
  if (epoha) cilj = document.getElementById(epoha);
  if (!cilj && od) cilj = [...koren.querySelectorAll<HTMLElement>('.zapis')].find((z) => Number(z.dataset.god) >= od) ?? null;
  if (cilj && !location.hash) requestAnimationFrame(() => cilj!.scrollIntoView({ block: 'start' }));
}
