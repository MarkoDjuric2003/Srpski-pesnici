/**
 * Provera rada bez interneta (PWA) u pravom Chromium-u (Playwright), na objavljenom sajtu.
 *   node scripts/pwa-provera.mjs <izlaz.md>
 * Otvara početnu sa internetom, čeka da service worker sačuva sajt, pa bez interneta otvara nekoliko strana.
 */
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const ADRESA = 'https://markodjuric2003.github.io/Srpski-pesnici';
const izlaz = process.argv[2] ?? 'izvestaji/pwa-provera.md';
const redovi = [];
const zapisi = (ok, sta, detalj = '') => redovi.push(`| ${ok ? '✔' : '✘'} | ${sta} | ${detalj} |`);

const pregledac = await chromium.launch();
const kontekst = await pregledac.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const strana = await kontekst.newPage();
try {
  await strana.goto(ADRESA + '/', { waitUntil: 'load' });
  const sw = await strana.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return reg.active?.scriptURL ?? null;
  });
  zapisi(!!sw, 'Service worker је активан', sw ?? '');
  // čekaj da se prekeš popuni
  let broj = 0;
  for (let i = 0; i < 60; i++) {
    broj = await strana.evaluate(async () => {
      let n = 0;
      for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length;
      return n;
    });
    if (broj > 250) break;
    await strana.waitForTimeout(1000);
  }
  zapisi(broj > 250, 'Сајт сачуван на уређају', `${broj} фајлова у кешу`);
  const manifest = await strana.evaluate(async () => {
    const l = document.querySelector('link[rel=manifest]');
    if (!l) return null;
    const m = await (await fetch(l.href)).json();
    return `${m.name}; иконица: ${m.icons?.length}; display: ${m.display}`;
  });
  zapisi(!!manifest, 'Манифест (инсталација на телефон)', manifest ?? '');

  await kontekst.setOffline(true);
  const provere = [
    ['/pesme/milan-rakic/simonida/', async () => (await strana.locator('.stih').count()) > 10, 'страница песме са текстом'],
    ['/pesme/?q=sumorno', async () => {
      await strana.waitForTimeout(800);
      return (await strana.locator('#lista li:not([hidden])').count()) > 0;
    }, 'претрага по стиху'],
    ['/linija/', async () => (await strana.locator('#svg-okvir svg .traka').count()) > 50 || (await strana.locator('.epoha-odeljak li').count()) > 50, 'временска линија'],
    ['/kviz/', async () => {
      await strana.waitForTimeout(800);
      await strana.click('a[href="#pitanja"]');
      await strana.click('#pocni');
      return (await strana.locator('.kv-odgovori button').count()) === 4;
    }, 'квиз (питања учитана)'],
    ['/pesnici/', async () => (await strana.locator('main a').count()) > 50, 'списак песника'],
    ['/ne-postoji-ova-strana/', async () => (await strana.locator('h1').innerText()).includes('није доступна'), 'непозната страница → порука'],
  ];
  for (const [put, provera, opis] of provere) {
    try {
      await strana.goto(ADRESA + put, { waitUntil: 'load', timeout: 15000 });
      zapisi(await provera(), `Без интернета: ${opis}`, put);
    } catch (e) {
      zapisi(false, `Без интернета: ${opis}`, `${put} — ${String(e).slice(0, 120)}`);
    }
  }
} finally {
  await pregledac.close();
}

const tekst = `# Рад без интернета (PWA) — провера ${new Date().toISOString().slice(0, 10)}

Аутоматска провера у Chromium-у (Playwright), на објављеном сајту, као телефон.

| | Провера | Детаљ |
|---|---|---|
${redovi.join('\n')}
`;
writeFileSync(izlaz, tekst);
console.log(tekst);
