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

  // Godina je godina poslednjeg zapisa čiji je vrh iznad sredine ekrana
  // (radi i kad se skroluje skokom, npr. tasterom End ili vezom na epohu).
  const zapisi = [...koren.querySelectorAll<HTMLElement>('.zapis')];
  const poglavljaSva = [...koren.querySelectorAll<HTMLElement>('.poglavlje')];
  let ceka = false;
  function proveri() {
    ceka = false;
    const sredina = innerHeight * 0.5;
    let god = 0;
    for (const z of zapisi) {
      if (z.getBoundingClientRect().top > sredina) break;
      god = Number(z.dataset.god) || god;
    }
    if (god && god !== trenutna) postaviGodinu(god);
    let pog: HTMLElement | null = null;
    for (const p of poglavljaSva) {
      if (p.getBoundingClientRect().top > sredina) break;
      pog = p;
    }
    if (pog && nazivEpohe.textContent !== pog.dataset.naziv) {
      koren.style.setProperty('--boja-hronike', pog.dataset.boja!);
      nazivEpohe.textContent = pog.dataset.naziv!;
    }
  }
  addEventListener(
    'scroll',
    () => {
      if (!ceka) {
        ceka = true;
        requestAnimationFrame(proveri);
      }
    },
    { passive: true },
  );
  proveri();

  // Veze sa mape i drugih strana.
  const parametri = new URLSearchParams(location.search);
  const epoha = parametri.get('epoha')?.split(',')[0];
  const od = Number(parametri.get('od'));
  let cilj: HTMLElement | null = null;
  if (epoha) cilj = document.getElementById(epoha);
  if (!cilj && od) cilj = [...koren.querySelectorAll<HTMLElement>('.zapis')].find((z) => Number(z.dataset.god) >= od) ?? null;
  if (cilj && !location.hash) requestAnimationFrame(() => cilj!.scrollIntoView({ block: 'start' }));
}
