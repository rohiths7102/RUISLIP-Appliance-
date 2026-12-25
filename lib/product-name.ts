import { cleanText } from "./clean-text";

/**
 * The name at the top of a product page: maker, range, model number, then what
 * it is — "Bosch Series 4 WAN28255GB 9 kg Washing Machine".
 *
 * Supplier titles rarely carry all of that. WAN28255GB arrives as "Series 4
 * Washing machine, front loader 9 kg max. 1400 rpm": no maker, no model, and
 * the same words as the machine beside it.
 *
 * Built from the full title, never seoTitle: that one is cut to 60 characters
 * for Google and ends in "…" on about 2,000 products. The browser tab keeps its
 * own wording (generateMetadata in app/products/[slug]/page.tsx).
 */
export type NamedProduct = { title: string; brand: string; productCode: string };

/** Letters and digits only, so "WAN 28255-GB" is still WAN28255GB, and "Fisher and Paykel" is Fisher & Paykel. */
const squash = (s: string): string => s.replace(/&/g, "and").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The title as it was meant to read: characters repaired, CSV quoting and empty bits removed. */
function tidy({ title, brand }: NamedProduct): string {
  const repaired = cleanText(title);
  // Six televisions arrive as: Samsung "Samsung 50"" 4K Neo QLED Smart TV"
  const quoted = repaired.match(/^\S+ "(.*)"\s*$/);
  const plain = quoted && repaired.includes('""') ? quoted[1].replaceAll('""', '"') : repaired;
  const clean = plain
    .replace(/ - (?:- )+/g, " - ")
    .replace(/\s*,(?:\s*,)*/g, ",")
    .replace(/^[\s,•-]+|[\s,•-]+$/g, "");
  return clean || `${brand} appliance`;
}

/** A range the title opens with: Bosch "Series 4", Neff "N 50", Siemens "iQ500". */
const RANGE = /^(?:series? ?(\d+)|n ?(\d{2})|iq ?(\d{3}))\b[\s,-]*/i;
const rangeName = ([, series, n, iq]: RegExpMatchArray): string => (series ? `Series ${series}` : n ? `N ${n}` : `iQ${iq}`);

/**
 * Bosch and Neff write laundry as "Washing machine, front loader 9 kg max. 1400
 * rpm, Cast iron grey". The load goes first, the way people ask for it, and the
 * spin speed moves to the key facts under the heading.
 */
const LAUNDRY = /^(washing machine|built-in washing machine|heat pump tumble dryer|washer dryer)(?:, front loader)? (\d[\d.]*(?:\/\d[\d.]*)?) kg(?: (?:max\. )?\d{3,4} rpm)?(?:,? (.+))?$/i;
/** 43 Bosch and Neff titles say it; it takes a line of a phone screen, and the photo shows it. */
const FREEZER_AT_BOTTOM = /(fridge-freezer) with freezer at bottom/i;
const capitals = (s: string): string => s.toLowerCase().replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase());
function what(rest: string): string {
  const m = rest.match(LAUNDRY);
  return m ? `${m[2]} kg ${capitals(m[1])}${m[3] ? `, ${m[3]}` : ""}` : rest.replace(FREEZER_AT_BOTTOM, "$1");
}

/** "Samsung DV80TA020TE 8kg…" for DV80TA020TEEU: the model is there, less its country letters. */
const SHORT_MODEL = 6;
const withFullModel = (title: string, code: string): string =>
  title.split(" ")
    .map((w) => (squash(w).length >= SHORT_MODEL && /\d/.test(w) && squash(code).startsWith(squash(w)) ? code : w))
    .filter((w, i, all) => w !== code || all[i - 1] !== code)
    .join(" ");

export function productHeading(p: NamedProduct): string {
  const { brand, productCode: code } = p;
  const title = code ? withFullModel(tidy(p), code) : tidy(p);
  if (!code || squash(title).includes(squash(code))) return squash(title).includes(squash(brand)) ? title : `${brand} ${title}`;
  const opensWithBrand = title.toLowerCase().startsWith(`${brand.toLowerCase()} `);
  const rest = opensWithBrand ? title.slice(brand.length).trim() : title;
  const range = rest.match(RANGE);
  return [brand, range && rangeName(range), code, what(range ? rest.slice(range[0].length) : rest)].filter(Boolean).join(" ");
}
