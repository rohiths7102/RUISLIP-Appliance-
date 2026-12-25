const NAMED: Record<string, string> = {
  lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rdquo: "”", ldquo: "“", rsquo: "’", lsquo: "‘", ndash: "–", mdash: "—",
  hellip: "…", deg: "°", reg: "®", trade: "™", copy: "©", pound: "£", plusmn: "±", eacute: "é", alpha: "α", uarr: "↑",
};

/** Half a character, or a number past the last one, is dropped: it would break the WhatsApp link the name goes into. */
const fromCode = (n: number): string => (n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff) ? "" : String.fromCodePoint(n));

/** &amp; goes last: decoding it first would turn "&amp;lt;" into a real "<" in one pass. */
const decodeEntities = (s: string): string =>
  s.replace(/&([a-z]+);/g, (whole, name: string) => (Object.hasOwn(NAMED, name) ? NAMED[name] : whole))
    .replace(/&#(\d+);/g, (_, code: string) => fromCode(Number(code)))
    .replace(/&amp;/g, "&");

/** UTF-8 that an import read as Windows-1252: "CafÃ©", "90cm â€¢ box design". Seen in 25 products. */
const GARBLED: [string, string][] = [["â€¢", "•"], ["â€“", "–"], ["â€¦", "…"], ["Â°", "°"], ["Â©", "©"], ["Ã˜", "Ø"], ["Ãœ", "Ü"], ["Ã©", "é"]];

const MAX_PASSES = 4; // some of it was escaped twice

/**
 * Supplier copy as plain text. New imports are cleaned on the way in, but 92
 * descriptions stored before that still read "&lt;p&gt;Discover the Beko…", and
 * the product page printed the tags for customers to see.
 */
export function cleanText(raw: unknown): string {
  let text = GARBLED.reduce((t, [bad, good]) => t.replaceAll(bad, good), String(raw ?? ""));
  for (let i = 0; i < MAX_PASSES; i++) {
    const next = decodeEntities(text);
    if (next === text) break;
    text = next;
  }
  // A tag starts with a letter: Siemens' "hyperFresh <0°C>" is a name, not markup.
  return text.replace(/<\/?[a-z][^<>]*>/gi, " ").replace(/\s+/g, " ").trim();
}
