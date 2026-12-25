/**
 * The few numbers a shopper decides on, pulled out of the supplier's long
 * specification table for the strip under the product heading.
 *
 * Labels are matched whole, never in part. The feed is full of near-misses that
 * a loose match turns into a lie:
 *   "Noise Level (Spin) db" = 70       would print as a 70 rpm spin speed
 *   "Capacity load (max)" = 25         is the crockery a warming drawer holds
 *   "Dimensions of the packed product" is the cardboard box
 *   "Height of the appliance" = 60     is centimetres beside a width in mm
 */
export type KeyFact = { label: string; value: string };
export type KeyFacts = { facts: KeyFact[]; size: KeyFact[] };
type Specified = { title: string; category: string; subcategory: string; specifications: unknown };

const RATED_KG = "rated capacity, in kg"; // the full label goes on to name an EU rule
const LOAD_KG = ["load capacity", "drying load (kg)"];
const WASH_KG = ["maximum capacity in kg in a wash cycle", "wash load (kg)"];
const DRY_KG = ["maximum capacity in kg in a wash/dry cycle", "dry load (kg)"];
const SPIN_RPM = ["maximum spin speed", "spin speed (rpm)"];
const PLACE_SETTINGS = ["maximum number of place settings", "number of place settings"];
const FRIDGE_L = ["sum of volume of chill compartments", "fridge capacity (litres)"];
const FREEZER_L = ["sum of volume of frozen compartments", "freezer capacity (litres)"];
const TOTAL_L = ["capacity (litres)"];
const BOTTLES = ["capacity of 75 cl bottles"];
const OVEN_L = ["usable volume (of cavity) - new (2010/30/ec)", "cavity capacity", "oven capacity", "capacity"];
const SECOND_OVEN_L = ["usable volume (of cavity) - cavity 2"];
const SIZE = ["dimensions", "dimensions of the product"]; // height x width x depth, in mm
const SIZE_PARTS = ["dimensions height (mm)", "dimensions width (mm)", "dimensions depth (mm)"];

/**
 * What each type of appliance can measure, in mm: [min, max] height, width, depth.
 * Outside it the row is a mistake, and the catalogue has them: hobs with height
 * and depth swapped, a fridge in centimetres, a warming drawer listing its box.
 * People measure kitchen gaps by these, so a doubtful size is not shown at all.
 * Cooker hoods are left out: their three figures disagree too often.
 */
type Limits = [height: [number, number], width: [number, number], depth: [number, number]];
const SIZE_LIMITS: [RegExp, Limits][] = [
  [/hobs$/i, [[20, 300], [260, 950], [400, 560]]],
  [/(ovens|microwaves|warming drawers)$/i, [[130, 900], [440, 610], [290, 600]]],
  [/(wash|dryer|dishwasher)/i, [[800, 900], [440, 610], [500, 700]]],
  [/(fridge|freezer|wine coolers)/i, [[450, 2100], [290, 1000], [450, 850]]],
];
/** Built-in microwaves come for 50 and 60 cm housings; narrower is the inside. */
const MIN_BUILT_IN_MICROWAVE_WIDTH = 490;

const tidyLabel = (s: unknown): string => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase().replace(/:$/, "");
/** "9.0", "9Kg", "405L", "191 Litres" -> 9, 9, 405, 191. Anything less plain ("246/34", "790 - 1098") -> null. */
function plainNumber(raw: string | undefined): number | null {
  const m = (raw ?? "").trim().match(/^(\d+(?:[.,]\d+)?) ?(?:kg|l|litres?|rpm|mm)?(?: litres)?$/i);
  return m ? Number(m[1].replace(",", ".")) : null;
}

function rowsOf(specifications: unknown): Map<string, string> {
  if (!Array.isArray(specifications)) return new Map();
  const pairs = (specifications as Array<{ label?: unknown; value?: unknown } | null>)
    .map((s): [string, string] => [tidyLabel(s?.label), String(s?.value ?? "").trim()])
    .filter(([label, value]) => label && value);
  return new Map(pairs.reverse()); // a label given twice keeps its first value
}

/** Laundry titles say it when the table doesn't: "9kg/5kg 1400 Spin", "Washer dryer 9/5 kg max. 1400 rpm". */
const spinIn = (title: string): number | null => plainNumber(title.match(/\b(\d{3,4}) ?(?:rpm|spin)\b/i)?.[1]);
const loadIn = (title: string): number | null => plainNumber(title.match(/\b(\d+(?:\.\d+)?) ?kg\b/i)?.[1]);
const washDryIn = (title: string): string[] | undefined => title.match(/\b(\d+(?:\.\d+)?)(?: ?kg)? ?(?:wash)? ?\/ ?(\d+(?:\.\d+)?) ?kg/i)?.slice(1);

function factsOf(p: Specified, rows: Map<string, string>): KeyFact[] {
  const read = (labels: string[]): number | null => {
    for (const l of labels) { const n = plainNumber(rows.get(l)); if (n) return n; }
    return null;
  };
  const fact = (label: string, n: number | null, unit: string): KeyFact[] => (n ? [{ label, value: `${n.toLocaleString("en-GB", { useGrouping: false })}${unit}` }] : []);
  const type = p.subcategory;

  if (/washer dryers/i.test(type)) {
    const [wash, dry] = washDryIn(p.title) ?? [];
    return [...fact("Wash load", read(WASH_KG) ?? plainNumber(wash), " kg"), ...fact("Dry load", read(DRY_KG) ?? plainNumber(dry), " kg"), ...fact("Spin speed", read(SPIN_RPM) ?? spinIn(p.title), " rpm")];
  }
  if (/washing machines|tumble dryers/i.test(type)) {
    const rated = [...rows].find(([l]) => l.startsWith(RATED_KG))?.[1];
    return [...fact("Load", plainNumber(rated) ?? read(LOAD_KG) ?? loadIn(p.title), " kg"), ...fact("Spin speed", read(SPIN_RPM) ?? spinIn(p.title), " rpm")];
  }
  if (/dishwashers/i.test(type)) return fact("Place settings", read(PLACE_SETTINGS), "");
  if (/wine coolers/i.test(type)) return fact("Holds", read(BOTTLES), " bottles");
  if (/fridge|freezer/i.test(type)) {
    const parts = [...fact("Fridge", read(FRIDGE_L), " litres"), ...fact("Freezer", read(FREEZER_L), " litres")];
    return parts.length ? parts : fact("Capacity", read(TOTAL_L), " litres");
  }
  if (/(ovens|microwaves)$/i.test(type)) {
    const second = read(SECOND_OVEN_L);
    return second ? [...fact("Main oven", read(OVEN_L), " litres"), ...fact("Second oven", second, " litres")] : fact("Capacity", read(OVEN_L), " litres");
  }
  return [];
}

function sizeOf(p: Specified, rows: Map<string, string>): KeyFact[] {
  if (p.category === "Accessories & Spare Parts" || /hoods/i.test(p.subcategory)) return [];
  const limits = SIZE_LIMITS.find(([type]) => type.test(p.subcategory))?.[1];
  const whole = SIZE.map((l) => rows.get(l)).find((v) => v && /^\d+(\.\d+)?( ?x ?\d+(\.\d+)?){2}$/i.test(v));
  if (!whole && !limits) return []; // a small appliance: only the maker's own single figure is trusted
  const mm = (whole ? whole.split(/ ?x ?/i) : SIZE_PARTS.map((l) => rows.get(l))).map((v) => plainNumber(v));
  const fits = mm.every((n, i) => n !== null && (!limits || (n >= limits[i][0] && n <= limits[i][1])))
    && !(/built-in microwaves/i.test(p.subcategory) && Number(mm[1]) < MIN_BUILT_IN_MICROWAVE_WIDTH);
  return fits ? ["Height", "Width", "Depth"].map((label, i) => ({ label, value: `${mm[i]} mm` })) : [];
}

/** Capacity, spin speed and size, as far as the catalogue has them. Many products carry no table at all. */
export function keyFactsOf(p: Specified): KeyFacts {
  const rows = rowsOf(p.specifications);
  return { facts: factsOf(p, rows), size: sizeOf(p, rows) };
}
