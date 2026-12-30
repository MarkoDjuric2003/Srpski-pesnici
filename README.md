# Српска поезија од барока до авангарде

Edukativni sajt (PWA) o srpskoj poeziji: 63 pesnika, 179 pesama (3–5 po pesniku gde postoji slobodan izvor), vremenska linija, mapa, pretraga i kviz.
Projekat iz predmeta **Interdisciplinarna naučna vizuelizacija** (master, FTN Novi Sad). Autor: Marko Đurić, F2 17/2026.

**Sajt:** https://markodjuric2003.github.io/Srpski-pesnici/

---

## Kako se sajt pravi i objavljuje

Ne treba ništa da instaliraš. Posle svake izmene poslate na GitHub (grana `main`):

1. GitHub Actions (fajl `.github/workflows/objavi.yml`) instalira pakete,
2. pokrene `npm run proveri` (provera podataka i testovi),
3. napravi sajt (`npm run build`),
4. objavi ga na GitHub Pages, na adresi iznad.

Napredak se vidi na kartici **Actions** u repozitorijumu: zelena kvačica znači da je sve prošlo i da je sajt objavljen,
a crveni krstić da provera ili build nije prošao (sajt tada ostaje na prethodnoj verziji).

### Jednokratno podešavanje (već urađeno)

- Repozitorijum je javan (GitHub Pages je besplatan za javne repozitorijume).
- **Settings → Pages → Source: GitHub Actions**.
- Ako se repozitorijum preimenuje, u `astro.config.mjs` promeni `BAZA` na novo ime (npr. `/Novo-ime`).

### Alternativa: Netlify

Na netlify.com izaberi *Add new site → Import from GitHub*, ovaj repozitorijum, build komanda `npm run build`,
folder `dist`. U `astro.config.mjs` tada stavi `BAZA = '/'` i `site` na Netlify adresu.

## Pokretanje na svom računaru (nije obavezno)

Potreban je [Node.js](https://nodejs.org) 22.18 ili noviji. U folderu projekta:

```
npm install
npm run dev        # sajt na http://localhost:4321/Srpski-pesnici/
npm run proveri    # provera podataka i testovi
npm run build      # gotov sajt u folderu dist/
```

## Tehnika

- **Astro 5** (statički sajt) + TypeScript. Namerno Astro 5, a ne najnoviji 7: njegov API je proveren, a sajt mu ne traži ništa novije.
- Sadržaj: Astro content collections sa Zod šemama i `reference()` vezama.
- Interaktivni delovi kao Astro ostrva u čistom TypeScript-u (bez Svelte-a, manje zavisnosti).
- Vremenska linija: sopstveni SVG (d3-scale, d3-zoom). Mapa: Leaflet + OpenStreetMap u sepiji. Pretraga: JSON indeks + Fuse.js. PWA: manifest (`public/manifest.webmanifest`) i service worker (`scripts/smanji/sw.js`).
- Fontovi: EB Garamond i Caveat, lokalno preko @fontsource; pri izgradnji ostaju samo slova koja se koriste.
- Bez servera, baze i naloga. Izbor pisma i rezultati kviza čuvaju se u `localStorage`.

## Pismo

Sve se čuva **ćirilicom**. Latinica se pravi pri prikazu funkcijom `uLatinicu` u `src/lib/pismo.ts`
(Љ → Lj ispred malog slova, LJ u reči pisanoj velikim slovima). Latinica → ćirilica se na sajtu namerno ne radi
(„nadživeti“ ≠ „наџивети“). Za pretragu se i upit i podaci svode na latinicu bez dijakritika (`normalizuj`).
Pesme čiji izvor postoji samo latinicom (dubrovački barok) `scripts/napravi-pesme.mjs` preslovljava u ćirilicu (`scripts/lib/cirilica.mjs`),
a test proverava da vraćene u latinicu daju tačno tekst iz izvora.

## Struktura

```
src/
  pages/          stranice: index, linija, mapa, pesme/ (pretraga i stranice pesama), pesnici/, teme,
                  kviz, o-projektu, provera, van-mreze; podaci/ (stihovi.json, kviz.json)
  layouts/        Osnova.astro: zaglavlje za računar, donja traka za telefon, prekidač ЋИР/LAT, PWA
  components/     delovi interfejsa
  lib/            pismo.ts (transliteracija), filteri.ts (filteri, URL, pretraga), kviz/ (priprema podataka i pravila igara),
                  pesma-dana.ts, klijent-podaci.ts (podaci za ostrva), podaci.ts, url.ts
  scripts/        kod koji radi u pregledaču: pretraga, linija, mapa, mini-mapa, kviz, prekidač pisma, pwa
  styles/         tokeni.css (boje, fontovi, razmaci), global.css
  data/           epohe, mesta, rečnici, pol.json, kviz/ (poznati pesnici, asocijacije, pesme za napamet), izbaceni.json
  content/        pesnici (JSON) i pesme (Markdown, jedan fajl po pesmi)
scripts/          uvoz iz tabele, Wikidata, preuzimanje sa Vikizvornika, pravljenje pesama, provera, Lighthouse
tests/            testovi (node --test)
izvestaji/        izveštaj posle svake faze i svake epohe
```

Ulazni fajlovi (seminarski, tabela pesnika, klasifikacija) se ne objavljuju; nalaze se na autorovom računaru.

## Kako se menjaju podaci

- **Pesnik** (godine, mesta, epoha): u tabeli `Srpski_pesnici_spisak.xlsx`, pa `node scripts/uvoz-pesnika.mjs` i `node scripts/wikidata.mjs`.
- **Klasifikacija pesme**: u `scripts/klasifikacija/<epoha>.json`, pa `node scripts/napravi-pesme.mjs --prepisi`
  (pesme sa statusom „provereno“ se ne diraju).
- **Status „provereno“**: na strani `/provera/` označiš pesme i klikneš „Копирај означене“; spisak se pošalje Claude-u
  (ili se u fajlu pesme ručno promeni `status: "provereno"`).
- **Nova pesma**: dopiše se u `scripts/preuzimanje/zahtev.json`; GitHub Actions (`preuzmi.yml`) je doslovno preuzme
  sa Vikizvornika i upiše u `scripts/preuzimanje/tekstovi/`. Tekst pesme se nikad ne kuca ručno.
- **Igre u kvizu**: poznati pesnici i njihove najpoznatije pesme `src/data/kviz/poznati.json`, asocijacije `asocijacije.json`, pesme za učenje `napamet.json`. Igre su u `src/scripts/kviz/`, a `veliki.ts` ih sve spaja u jedan kviz (lakše ili teže).

## PWA i rad bez interneta

- Sajt može da se **instalira na telefon**: u Chrome-u (Android) „Dodaj na početni ekran“ / „Instaliraj aplikaciju“,
  u Safari-ju (iPhone) „Podeli → Dodaj na početni ekran“.
- Posle prve posete sve strane, podaci za pretragu i kviz i fontovi čuvaju se na uređaju (service worker koji pravi
  `scripts/smanji.mjs` posle `astro build`; strane se čuvaju spakovane i raspakuju tek kad se otvore),
  pa sajt radi i bez interneta.
- Nova verzija sajta se preuzima sama pri sledećem otvaranju.

## Merenje brzine i pristupačnosti

Workflow `.github/workflows/lighthouse.yml` meri objavljeni sajt kao na telefonu (Lighthouse) i upisuje rezultat
u `izvestaji/lighthouse.md`. Pokreće se ručno (Actions → Lighthouse → Run workflow) ili izmenom fajla
`scripts/lighthouse-zahtev.txt`.

## Faze

| Faza | Šta | Status |
|---|---|---|
| 0 | Kostur: Astro, git, dizajn tokeni, fontovi, meni i donja traka, prekidač pisma, README | ✔ |
| 1 | Pesnici i mesta: uvoz iz tabele, Wikidata, epohe i rečnici, stranice pesnika | ✔ |
| 2 | Kalibracija: 12 zlatnih primera i poređenje | ✔ |
| 3 | Pesme: 3–5 po pesniku, sa izvorom i statusom „predlog“ | ✔ |
| 4 | Stranica pesme, pretraga i filteri, vremenska linija, mapa, povezivanje prikaza | ✔ |
| 5 | Početna, pesma dana, nasumična pesma, kviz, „О пројекту“, /provera | ✔ |
| 6 | PWA i offline, responzivnost, pristupačnost, performanse | ✔ |

## Licence

Kod: MIT. Tekstovi pesama: javno vlasništvo (autori umrli pre više od 70 godina); izvor je zapisan u podacima svake pesme.
Podloga mape: © saradnici OpenStreetMap-a (ODbL).
