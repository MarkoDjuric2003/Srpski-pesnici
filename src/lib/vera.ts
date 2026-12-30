/** Vera pesnika za znak smrti na mapi. Podatak bez izvora se ne pogađa: tada nema vere i znak je neutralan. */
import podaci from '../data/vera.json' with { type: 'json' };

interface Zapis {
  vera: string | null;
  /** izricit: izvor navodi veru; posredan: crkveni podatak (sveštenička porodica, crkveno groblje); sporan: izvori se ne slažu. */
  dokaz: string;
  osnov: string;
  izvor: string;
}

export function veraPesnika(id: string): string | undefined {
  return (podaci as Record<string, Zapis>)[id]?.vera ?? undefined;
}
