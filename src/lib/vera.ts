/** Vera pesnika za znak smrti na mapi. Bez vere je znak neutralan (nadgrobni kamen). */
import podaci from '../data/vera.json' with { type: 'json' };

interface Zapis {
  vera: string | null;
  /** izricit: izvor navodi veru; posredan: crkveni podatak (sveštenička porodica, crkveno groblje); sporan: izvori se ne slažu;
   *  pretpostavka: izvor ne navodi veru, autor sajta je odlučio i proverava. */
  dokaz: string;
  osnov: string;
  izvor: string;
}

export function veraPesnika(id: string): string | undefined {
  return (podaci as Record<string, Zapis>)[id]?.vera ?? undefined;
}
