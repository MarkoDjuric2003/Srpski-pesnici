/**
 * Kolekcije sadržaja i njihove Zod šeme.
 * `astro sync` (deo `npm run proveri`) proverava svaki fajl prema ovim šemama,
 * a scripts/proveri.mjs dodatno proverava veze, brojeve i pravila klasifikacije.
 */
import { defineCollection, reference, z } from 'astro:content';
import { file, glob } from 'astro/loaders';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const QID = /^Q\d+$/;
const BOJA = /^#[0-9A-Fa-f]{6}$/;

const stavkaRecnika = {
  naziv: z.string().min(1),
  kratko: z.string().optional(),
  opis: z.string().nullable(),
  pokazatelji: z.array(z.string()),
  primeri: z.array(z.string()).default([]),
};

const epohe = defineCollection({
  loader: file('src/data/epohe.json'),
  schema: z.object({
    naziv: z.string(),
    boja: z.string().regex(BOJA),
    od: z.number().int(),
    do: z.number().int(),
  }),
});

const mesta = defineCollection({
  loader: file('src/data/mesta.json'),
  schema: z.object({
    naziv: z.string().min(1),
    /** Npr. „код Чачка“, „Француска“ — prikazuje se u zagradi. */
    odrednica: z.string().optional(),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    wikidata: z.string().regex(QID).nullable(),
    /** Koordinate su približne (npr. oblast, a ne naselje). */
    priblizno: z.boolean().optional(),
    napomena: z.string().optional(),
  }),
});

const rodovi = defineCollection({
  loader: file('src/data/recnici/rodovi.json'),
  schema: z.object({ ...stavkaRecnika, u_sajtu: z.boolean() }),
});

const vrste = defineCollection({
  loader: file('src/data/recnici/vrste.json'),
  schema: z.object({ ...stavkaRecnika, rod: reference('rodovi'), drugi_nazivi: z.array(z.string()).optional() }),
});

const teme = defineCollection({
  loader: file('src/data/recnici/teme.json'),
  schema: z.object(stavkaRecnika),
});

const raspolozenja = defineCollection({
  loader: file('src/data/recnici/raspolozenja.json'),
  schema: z.object(stavkaRecnika),
});

const godina = z.object({
  godina: z.number().int().min(1500).max(2000),
  priblizno: z.boolean(),
  /** Izvorni zapis iz tabele kad godina nije tačna, npr. „око 1680“, „после 1749“. */
  tekst: z.string().optional(),
});

const pesnici = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/pesnici' }),
  schema: z.object({
    ime: z.string().min(1),
    prezime_za_sortiranje: z.string().min(1),
    rodjen: godina,
    umro: godina,
    mesto_rodjenja: reference('mesta').nullable(),
    mesto_rodjenja_nesigurno: z.boolean().optional(),
    mesto_smrti: reference('mesta').nullable(),
    mesto_smrti_nesigurno: z.boolean().optional(),
    epoha: reference('epohe'),
    epoha2: reference('epohe').optional(),
    pravac: z.string().optional(),
    napomena: z.string().optional(),
    biografija: z.string().min(1),
    portret: z.string().nullable(),
    wikidata: z.string().regex(QID).nullable(),
    izvori: z.array(z.string().url()).min(1),
  }),
});

const pesme = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pesme' }),
  schema: z.object({
    id: z.string().regex(SLUG),
    naslov: z.string().min(1),
    pesnik: reference('pesnici'),
    godina: z.number().int().nullable(),
    priblizno: z.boolean().default(false),
    zbirka: z.string().nullable().optional(),
    ciklus: z.string().nullable().optional(),
    rod: reference('rodovi'),
    glavna_vrsta: reference('vrste'),
    sporedne_vrste: z.array(reference('vrste')).max(2).default([]),
    teme: z.array(reference("teme")).min(1).max(3),
    /** Prvo je raspoloženje kraja, drugo (ako postoji) raspoloženje početka. */
    raspolozenja: z.array(reference('raspolozenja')).min(1).max(2),
    /** Samo ako je pesma nastala u kasnijoj epohi od pesnikove. */
    epoha_pesme: reference('epohe').optional(),
    mesta_u_pesmi: z.array(reference('mesta')).default([]),
    izvor: z.object({
      naziv: z.string().min(1),
      url: z.string().url(),
      pristupljeno: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    status: z.enum(['predlog', 'provereno']),
    obrazlozenje: z.string().min(1),
    napomena: z.string().optional(),
    /** Pismo teksta na sajtu: „lat“ samo ako tekst na sajtu nije ćirilicom (trenutno nijedna). */
    pismo: z.enum(['cir', 'lat']).default('cir'),
    /** Autor je još zaštićen (nije prošlo 70 godina od smrti): bez teksta, samo kartica i veza ka izvoru. */
    bez_teksta: z.boolean().default(false),
  }),
});

export const collections = { epohe, mesta, rodovi, vrste, teme, raspolozenja, pesnici, pesme };
