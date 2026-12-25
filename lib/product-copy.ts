import { cleanText } from "./clean-text";
import { productHeading, type NamedProduct } from "./product-name";

/**
 * Supplier text made fit to show. The import kept 200 characters of a value and
 * 80 of a label, so 465 product pages had sentences that stop mid-word, and the
 * maker's selling points sat at the bottom of a table of eighty rows.
 *
 * Nothing is rewritten. Text is only ever shortened to its last whole sentence,
 * moved out of the table into the description, or left out.
 */
export type SpecRow = { label: string; value: string };
export type Feature = { title: string; text: string };
export type ProductCopy = { intro: string[]; features: Feature[]; rows: SpecRow[] };

const VALUE_LIMIT = 199; // 200, or one less when the last character was a space
const LABEL_LIMIT = 79;
const COPY_LENGTH = 40; // a shorter sentence is a specification, not a selling point
const LIST_ITEMS = 5;
const OPENING_LINE = 90; // what is left of a cut text below this is its opening line, not its point

/** The end of a sentence, but not the full stop of "e.g." or "incl.". */
const SENTENCE_END = /(?<!\b(?:e\.g|i\.e|approx|max|min|incl|inc|no|nr|vs|st|w))[.!?…][)"”'’*¹²³]*(?=\s|$)/gi;
const ends = (s: string): number[] => [...s.matchAll(SENTENCE_END)].map((m) => m.index + m[0].length);
const isFinished = (s: string): boolean => ends(s).at(-1) === s.length;
const wholeSentences = (s: string): string => s.slice(0, ends(s).at(-1) ?? 0);

/** As much of a cut value as makes sense: its whole sentences, or the whole items of a list. Empty when only a broken-off sentence is left. */
function wholeValue(value: string, wasCut: boolean): string {
  if (!wasCut || isFinished(value)) return value;
  const sentences = wholeSentences(value);
  if (sentences) return sentences;
  const items = value.split(/, ?/);
  return items.length > LIST_ITEMS ? `${items.slice(0, -1).join(", ")} and more` : "";
}

/** A cleaned row. Whether it was cut goes by the length it was stored at: cleaning shortens a text, which then no longer looks cut. */
interface Row extends SpecRow { cut: boolean; labelCut: boolean }
function toRow(s: SpecRow): Row {
  const label = cleanText(s.label).replace(/:$/, "");
  return {
    label, value: cleanText(s.value).replace(/ \.(?= |$)/g, "."),
    cut: String(s.value).length >= VALUE_LIMIT, labelCut: String(s.label).length >= LABEL_LIMIT && !isFinished(label),
  };
}
const beforeDivider = (label: string): string => label.split(/: | [–-] /)[0];
/** A selling point's name. A label cut mid-sentence keeps the part before its divider, or goes. */
function featureTitle({ label, labelCut }: Row, text: string): string {
  if (text && text.startsWith(label.slice(0, LABEL_LIMIT - 1))) return ""; // the label is the text over again
  if (!labelCut) return label.replace(/\.$/, "");
  const name = beforeDivider(label);
  return (name === label ? wholeSentences(label) : name).replace(/\.$/, "");
}
/**
 * "VarioDrum: gentle washing thanks to a unique drum structure" says it alone.
 * All that survived of its text is "In the past, your most delicate clothes may
 * have been damaged in the wash." A question that lost its answer goes too.
 */
function featureOf(row: Row): Feature {
  const whole = wholeValue(row.value, row.cut);
  const onlyOpening = whole !== row.value && (whole.endsWith("?") || (whole.length < OPENING_LINE && !row.labelCut));
  const text = onlyOpening ? "" : whole;
  return { title: featureTitle(row, text), text };
}
/** A table row needs its label, so a cut one keeps its whole words. */
function rowLabel({ label, labelCut }: Row): string {
  if (!labelCut) return label;
  const name = beforeDivider(label);
  return name === label ? label.replace(/ \S*$/, "").replace(/(?: (?:without|with|and|or|the|a|of|for|to|in))+$/i, "") : name;
}

/** Rows that carry the product's description under another heading. */
const TEXT_ROW = /^(long|short) description$/i;

function splitRows(specifications: SpecRow[]): { long?: Row; short: string; features: Feature[]; rows: SpecRow[] } {
  const all = specifications.map(toRow);
  const named = (name: string): Row | undefined => all.find((s) => s.label.toLowerCase() === name);
  const rest = all.filter((s) => s.label && s.value && !TEXT_ROW.test(s.label));
  const isCopy = (s: Row): boolean => (s.value.length >= COPY_LENGTH && ends(s.value).length > 0) || !wholeValue(s.value, s.cut);
  return {
    long: named("long description"), short: named("short description")?.value ?? "",
    features: rest.filter(isCopy).map(featureOf).filter((f) => f.title || f.text),
    rows: rest.filter((s) => !isCopy(s)).map((s) => ({ label: rowLabel(s), value: wholeValue(s.value, s.cut) })),
  };
}

/**
 * The feed cut descriptions at 250 characters, and two makers' at 160. A whole
 * list of features can be 155 long too, so there only a broken-off sentence counts.
 * `stored` is its length before cleaning, as for a row.
 */
function descriptionWasCut(s: string, stored: number): boolean {
  if (stored >= 230 && stored <= 254) return true;
  if (stored < 155 || stored > 160) return false;
  const sentences = wholeSentences(s);
  return !!sentences && (s.slice(sentences.length).match(/ [a-z]{2,}/g) ?? []).length > 1;
}
/** Neff and Siemens write ticked points: "autoOpen dry – … ✓ glassZone – …". Only the last can have been cut. */
function pointsOf(text: string, wasCut: boolean): string[] {
  const points = text.split(/\s*✓\s*/).filter(Boolean);
  return points.map((point, i) => {
    if (!wasCut || i < points.length - 1) return point;
    const whole = wholeValue(point, true);
    return whole !== point && (whole.endsWith("?") || whole.length < COPY_LENGTH) ? "" : whole;
  });
}

/** "REPLACES: C17KS61H0" is a note for the trade: the model it replaces means nothing to a customer. */
const TRADE_NOTE = /^REPLACES: ?\S+(?: \([A-Z]+ \d{4}\))? /;
/** Lines from the maker's own web shop. Our delivery is priced beside the product, and it is not "free and fast". */
const OTHER_SHOP = /\bbuy (?:now|a wine cooler)\b|\b(?:free|fast|quick) (?:and|&) (?:free|fast|quick) deliver|\bfree 2 year delivery\b|\bwe have a huge range\b/i;

/** Neff's FlexDesign models need a trim that is sold separately, and on nine of them the cut fell inside that sentence. This is Neff's own wording, from the models beside them. */
const TRIM_NOTE_CUT = /(?:Additional colour [^.]*|Requires additional co|\bAdd)$/;
const TRIM_NOTE = "Additional colour specific trim accessory required (sold separately).";

function descriptionOf(raw: string): string[] {
  const text = cleanText(raw).replace(/^"(?=[^"]*$)/, ""); // two start with a quote that never closes
  const wasCut = descriptionWasCut(text, raw.length);
  const points = pointsOf(text.replace(TRADE_NOTE, ""), wasCut)
    .map((point) => point.split(/(?<=[.!?]) /).filter((line) => !OTHER_SHOP.test(line)).join(" "));
  return wasCut && TRIM_NOTE_CUT.test(text) ? [...points, TRIM_NOTE] : points;
}

const squash = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** True when the text only repeats the heading; the model number and maker's name don't count. */
function repeatsHeading(text: string, p: NamedProduct): boolean {
  const bare = (s: string): string => [p.productCode, p.brand].map(squash).filter(Boolean).reduce((t, word) => t.replaceAll(word, ""), squash(s));
  return bare(`${productHeading(p)} ${p.title}`).includes(bare(text));
}

export function productCopy(p: NamedProduct & { descriptionText: string; specifications: SpecRow[] }): ProductCopy {
  const { long, short, features, rows } = splitRows(p.specifications);
  const intro = [...(long ? pointsOf(long.value, long.cut) : []), ...descriptionOf(p.descriptionText), ...(isFinished(short) ? [short] : [])];
  const opening = intro.map((t) => squash(t).slice(0, COPY_LENGTH)); // the same text often sits in two fields
  return { intro: intro.filter((t, i) => opening.indexOf(opening[i]) === i && !repeatsHeading(t, p)), features, rows };
}
