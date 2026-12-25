/**
 * The handful of numbers a shopper actually decides on, pulled out of the long
 * supplier specification table.
 *
 * Matching is by EXACT label, never by substring, because the supplier feed is
 * full of near-misses that a loose match turns into a lie:
 *   "Noise Level (Spin) db" = 70      -> would print as a 70 rpm spin speed
 *   "Battery capacity" = 2.00         -> would print as a 2 kg wash load
 *   "Dimensions of the packed product" -> is the cardboard box, not the appliance
 * A wrong dimension is the worst of these: someone measures a kitchen gap by it.
 *
 * Coverage is the catalogue's limit, not this code's — most products carry no
 * specifications at all, so callers must render nothing when nothing comes back.
 */
export type KeyFact = { label: string; value: string };

/**
 * Supplier labels we trust, mapped to what we show and the unit we add.
 *
 * Two were tried and rejected against the real catalogue:
 *   "Height/Width of the appliance" — 55 cooker hoods give H=60 with W=598:
 *     the height is centimetres and the width millimetres, in one spec set.
 *   "Capacity load (max)" — reads 25 on a warming drawer, which is the weight
 *     of crockery it holds, not a wash load.
 * Only labels that carry their own unit, or that only laundry uses, survive.
 */
const LOAD_KG = ["load capacity:"];
const SPIN_RPM = ["maximum spin speed", "spin speed (rpm)"];
const LITRES = ["capacity (litres)"];
const HEIGHT = ["dimensions height (mm)"];
const WIDTH = ["dimensions width (mm)"];
const DEPTH = ["dimensions depth (mm)"];

const num = (v: string) => {
  const m = v.replace(",", ".").match(/-?\d+(\.\d+)?/);
  return m ? m[0].replace(/\.0$/, "") : "";
};

export function keyFactsOf(specifications: unknown): KeyFact[] {
  if (!Array.isArray(specifications)) return [];
  const byLabel = new Map<string, string>();
  for (const s of specifications as Array<{ label?: unknown; value?: unknown }>) {
    const label = String(s?.label ?? "").trim().toLowerCase();
    const value = String(s?.value ?? "").trim();
    if (label && value && !byLabel.has(label)) byLabel.set(label, value);
  }
  const first = (keys: string[]) => {
    for (const k of keys) { const v = byLabel.get(k); if (v) return v; }
    return undefined;
  };
  // The eco-programme label is the one BSH uses for a washer's kg, and it is
  // long enough that an exact string is brittle — anchor on its opening.
  const ecoKg = [...byLabel.entries()].find(([k]) => k.startsWith("rated capacity, in kg"))?.[1];

  const facts: KeyFact[] = [];
  const kg = num(ecoKg ?? first(LOAD_KG) ?? "");
  if (kg) facts.push({ label: "Load", value: `${kg} kg` });

  const spin = num(first(SPIN_RPM) ?? "");
  if (spin) facts.push({ label: "Spin", value: `${spin} rpm` });

  const litres = num(first(LITRES) ?? "");
  if (litres) facts.push({ label: "Capacity", value: `${litres} litres` });

  const h = num(first(HEIGHT) ?? ""), w = num(first(WIDTH) ?? ""), d = num(first(DEPTH) ?? "");
  if (h && w && d) facts.push({ label: "H×W×D", value: `${h} × ${w} × ${d} mm` });

  return facts;
}
