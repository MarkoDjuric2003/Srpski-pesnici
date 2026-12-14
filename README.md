# Српска поезија од барока до авангарде

Edukativni sajt (PWA) o srpskoj poeziji: 62 pesnika, 3–5 pesama po pesniku, vremenska linija, mapa, pretraga i kviz.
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
- Sadržaj: Astro content collections sa Zod šemama i `reference()` vezama (od faze 1).
- Interaktivni delovi kao Astro ostrva u čistom TypeScript-u (bez Svelte-a, manje zavisnosti).
- Vremenska linija: sopstveni SVG (d3-scale, d3-zoom). Mapa: Leaflet + OpenStreetMap u sepiji. Pretraga: JSON indeks + Fuse.js. PWA: @vite-pwa/astro (faza 6).
- Fontovi: Lora (naslovi i pesme) i Fira Sans (interfejs), lokalno preko @fontsource, sa ćirilicom.
- Bez servera, baze i naloga. Izbor pisma i rezultati kviza čuvaju se u `localStorage`.

## Pismo

Sve se čuva **ćirilicom**. Latinica se pravi pri prikazu funkcijom `uLatinicu` u `src/lib/pismo.ts`
(Љ → Lj ispred malog slova, LJ u reči pisanoj velikim slovima). Latinica → ćirilica se namerno ne radi
(„nadživeti“ ≠ „наџивети“). Za pretragu se i upit i podaci svode na latinicu bez dijakritika (`normalizuj`).
Izuzetak: pesme čiji tekst postoji samo latinicom (npr. dubrovački barok) čuvaju se kako su u izvoru i označene su kao latinični original.

## Struktura

```
src/
  pages/          stranice (index, linija, mapa, pesme, kviz, o-projektu, provera)
  layouts/        Osnova.astro: zaglavlje za računar, donja traka za telefon, prekidač ЋИР/LAT
  components/     delovi interfejsa
  lib/            pismo.ts (transliteracija, normalizacija), url.ts, navigacija.ts
  scripts/        kod koji radi u pregledaču (prekidač pisma)
  styles/         tokeni.css (boje, fontovi, razmaci), global.css
  data/           epohe, mesta, rečnici, ručna pitanja za kviz        (od faze 1)
  content/        pesnici (JSON) i pesme (Markdown)                    (od faze 1)
scripts/          uvoz iz tabele, Wikidata, provera                   (od faze 1)
tests/            testovi (node --test)
izvestaji/        izveštaj posle svakog unosa podataka
```

Ulazni fajlovi (seminarski, tabela pesnika, klasifikacija) se ne objavljuju; nalaze se na autorovom računaru.

## Faze

| Faza | Šta | Status |
|---|---|---|
| 0 | Kostur: Astro, git, dizajn tokeni, fontovi, meni i donja traka, prekidač pisma, README | ✔ |
| 1 | Pesnici i mesta: uvoz iz tabele, Wikidata, epohe i rečnici, stranice pesnika | |
| 2 | Kalibracija: 12 zlatnih primera i poređenje | |
| 3 | Pesme: 3–5 po pesniku, sa izvorom i statusom „predlog“ | |
| 4 | Stranica pesme, pretraga i filteri, vremenska linija, mapa, povezivanje prikaza | |
| 5 | Početna, pesma dana, nasumična pesma, kviz, „О пројекту“, /provera | |
| 6 | PWA i offline, responzivnost, pristupačnost, performanse | |

## Licence

Kod: MIT. Tekstovi pesama: javno vlasništvo (autori umrli pre više od 70 godina); izvor je naveden uz svaku pesmu.
Podloga mape: © saradnici OpenStreetMap-a (ODbL).
