/**
 * The name a shopper should see — brand and model code included.
 *
 * Supplier titles routinely carry neither. WAN28255GB arrives as "Series 4
 * Washing machine, front loader 9 kg max. 1400 rpm", which names no brand, no
 * model, and reads identically to the 8 kg model beside it. The page <title>
 * has been built this way for SEO since the model-code work; the visible <h1>
 * was still printing the raw supplier title, so the heading and the browser tab
 * disagreed. One function now feeds both.
 */
export type NameableProduct = {
  title: string;
  brand: string;
  productCode: string;
  seoTitle?: string | null;
};

/** Compare names ignoring case, spaces and punctuation — "WAN 28255 GB" is the code. */
const squash = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function displayName(p: NameableProduct): string {
  const named = p.seoTitle || p.title;
  if (!p.productCode || squash(named).includes(squash(p.productCode))) return named;
  // Supplier titles that already open with the brand get the code slotted in
  // after it ("Bosch WAN28255GB Series 4 …") rather than the brand repeated.
  return named.toLowerCase().startsWith(`${p.brand.toLowerCase()} `)
    ? `${p.brand} ${p.productCode}${named.slice(p.brand.length)}`
    : `${p.brand} ${p.productCode} ${named}`;
}
