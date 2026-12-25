"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { Product } from "@/lib/types";
import { energyLetter, type EnergyClass } from "@/lib/energy";
import { availabilityDot } from "@/lib/format";
import ProductCard from "./ProductCard";

/**
 * Card-only slice of Product — the grid never reads specs/description/gallery,
 * which are ~90% of the serialised payload. All grid routes map through
 * lib/select's toCardItem, which pre-computes energyClass server-side
 * (optional so a full Product still satisfies the type).
 */
export type ProductCardItem = Pick<Product,
  "id" | "newSlug" | "title" | "brand" | "productCode" | "category" | "subcategory" |
  "image" | "priceNow" | "priceWas" | "saving" | "availability" | "availabilityNormalised" | "warranty"> &
  { energyClass?: EnergyClass | null; poa?: boolean; bestSeller?: boolean };

const PER_PAGE = 24;

/**
 * The catalogue is ~1,600 products, so results are always paginated — rendering
 * every card at once locks up the browser on mobile.
 */
/** Budget steps for the "max price" filter — same set the homepage finder offers. */
export const BUDGETS = [250, 500, 750, 1000, 1500, 2000] as const;

/**
 * Featured order: big appliances, then small appliances, then accessories and
 * spare parts last. Within each, the usual merchandising order. Without it the
 * Bosch page turned into filters, bags and oven trays from page 3 (Sachin, 30
 * Sept 2026): they carry a price, and most Bosch appliances are call for price.
 */
const groupOf = (p: ProductCardItem) =>
  /accessor|spare/i.test(p.category) ? 2 : /small appliance|floorcare|coffee/i.test(p.category) ? 1 : 0;

export default function ProductBrowser({
  items,
  brands,
  categories = [],
  initialCategory = "all",
  initialBrand = "all",
  initialQuery = "",
  initialMax = 0,
}: {
  items: ProductCardItem[];
  brands: string[];
  categories?: string[];
  initialCategory?: string;
  initialBrand?: string;
  initialQuery?: string;
  /** 0 = no cap. Call-for-price items carry no number, so a cap hides them. */
  initialMax?: number;
}) {
  const [q, setQ] = useState(initialQuery);
  const [brand, setBrand] = useState(initialBrand);
  const [cat, setCat] = useState(initialCategory);
  const [avail, setAvail] = useState("all");
  const [energy, setEnergy] = useState("all");
  const [max, setMax] = useState(initialMax);
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);

  // Letters actually present in this grid (legacy A+/A++/A+++ group under A);
  // the chip row hides itself on grids with no rated stock.
  const energyLetters = useMemo(() => {
    const seen = new Set<string>();
    for (const p of items) if (p.energyClass) seen.add(energyLetter(p.energyClass));
    return [..."ABCDEFG"].filter((l) => seen.has(l));
  }, [items]);

  // How many of these the shop has marked as on its own floor (Admin → Products).
  const inShop = useMemo(() => items.filter((p) => p.availabilityNormalised === "in_shop").length, [items]);

  const filtered = useMemo(() => {
    // Same all-words rule as /api/search, so the grid never disagrees with the
    // dropdown that sent the customer here.
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = items.filter((p) => {
      if (terms.length) {
        const hay = `${p.title} ${p.brand} ${p.productCode} ${p.category} ${p.subcategory}`.toLowerCase();
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      if (brand !== "all" && p.brand !== brand) return false;
      if (cat !== "all" && p.category !== cat && p.subcategory !== cat) return false;
      if (avail !== "all" && p.availabilityNormalised !== avail) return false;
      if (energy !== "all" && (!p.energyClass || energyLetter(p.energyClass) !== energy)) return false;
      // A call-for-price item has no number to compare, and the owner still
      // wants it seen — it passes a budget cap rather than vanishing from it.
      if (max > 0 && !p.poa && (p.priceNow === null || p.priceNow > max)) return false;
      return true;
    });
    if (sort === "price-asc") list = [...list].sort((a, b) => (a.priceNow ?? 1e9) - (b.priceNow ?? 1e9));
    else if (sort === "price-desc") list = [...list].sort((a, b) => (b.priceNow ?? -1) - (a.priceNow ?? -1));
    else if (sort === "brand") list = [...list].sort((a, b) => a.brand.localeCompare(b.brand) || a.title.localeCompare(b.title));
    // Featured = appliances before accessories, Sachin's best sellers, then best-merchandised: photographed, priced, energy-labelled.
    else list = [...list].sort((a, b) => groupOf(a) - groupOf(b) || Number(!!b.bestSeller) - Number(!!a.bestSeller) || Number(!!b.image) - Number(!!a.image) || Number(b.poa || b.priceNow !== null) - Number(a.poa || a.priceNow !== null) || Number(!!b.energyClass) - Number(!!a.energyClass));
    return list;
  }, [items, q, brand, cat, avail, energy, max, sort]);

  // Any filter change invalidates the current page number.
  useEffect(() => { setPage(1); }, [q, brand, cat, avail, energy, max, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  // A new page swaps the grid while the reader is down at the page buttons, so
  // page 2 opened on the footer and looked empty (Sachin, 30 Sept 2026): go
  // back to the top of the results, just below the sticky header.
  const resultsTop = useRef<HTMLParagraphElement>(null);
  const goTo = (n: number) => {
    setPage(n);
    const el = resultsTop.current;
    if (!el) return;
    const header = document.querySelector<HTMLElement>("[data-site-chrome]")?.offsetHeight ?? 0;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - header - 12 });
  };
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const dirty = q !== "" || brand !== initialBrand || cat !== initialCategory || avail !== "all" || energy !== "all" || max !== initialMax;

  // A category handed in from the homepage finder may be a sub-category name
  // that isn't in the department list — it still has to appear as the selected
  // option rather than silently reading "All categories".
  const catOptions = cat !== "all" && !categories.includes(cat) ? [cat, ...categories] : categories;

  const select = "rounded-sm border border-ink/15 bg-white px-3 py-2.5 text-[13px] outline-none focus:border-blue";

  return (
    <div>
      <div className="rounded-[4px] border border-ink/10 bg-card p-5">
        <div className="relative mb-3">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/70" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, brand or product code…"
            aria-label="Search products"
            className="w-full rounded-sm border border-ink/15 bg-white py-2.5 pl-10 pr-3 text-[13px] outline-none focus:border-blue"
          />
        </div>
        <div className="flex flex-wrap gap-2.5">
          {/* Hidden until the shop marks something: a filter that finds nothing would say the shop is empty. */}
          {inShop > 0 && (
            <button type="button" onClick={() => setAvail((a) => (a === "in_shop" ? "all" : "in_shop"))} aria-pressed={avail === "in_shop"}
              className={`inline-flex min-h-11 items-center gap-2 rounded-sm px-3.5 text-[14px] font-semibold transition-colors ${
                avail === "in_shop" ? "bg-navy text-white" : "border border-ink/15 bg-white text-ink hover:border-blue"
              }`}>
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: availabilityDot("in_shop") }} />
              In stock at our shop ({inShop})
            </button>
          )}
          {categories.length > 0 && (
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className={select}>
              <option value="all">All categories</option>
              {catOptions.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <select value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Brand" className={select}>
            <option value="all">All brands</option>
            {brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select value={String(max)} onChange={(e) => setMax(Number(e.target.value))} aria-label="Budget" className={select}>
            <option value="0">Any budget</option>
            {BUDGETS.map((b) => <option key={b} value={b}>Under £{b.toLocaleString("en-GB")}</option>)}
          </select>
          <select value={avail} onChange={(e) => setAvail(e.target.value)} aria-label="Availability" className={select}>
            {/* Wording matches the card and product page (lib/format.ts): the shop's
                own stock, the supplier's, and what nobody has checked are told apart. */}
            <option value="all">Any availability</option>
            {inShop > 0 && <option value="in_shop">In stock at our shop</option>}
            <option value="in_stock">In stock at our supplier</option>
            <option value="to_order">Available to order</option>
            <option value="limited">Low stock at our supplier</option>
            <option value="call_to_confirm">Call to check</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className={select}>
            <option value="featured">Featured</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="brand">Brand A–Z</option>
          </select>
          {energyLetters.length > 0 && (
            <div role="group" aria-label="Energy rating" className="flex flex-wrap items-center gap-1.5">
              <span className="pl-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">Energy</span>
              {energyLetters.map((l) => (
                <button key={l} onClick={() => setEnergy((cur) => (cur === l ? "all" : l))}
                  aria-pressed={energy === l}
                  className={`min-h-[41px] min-w-[36px] rounded-sm px-2 font-mono text-[12.5px] font-bold transition-colors ${
                    energy === l ? "bg-navy text-sky" : "border border-ink/15 bg-white hover:border-blue"
                  }`}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {dirty && (
            <button
              onClick={() => { setQ(""); setBrand("all"); setCat(initialCategory); setAvail("all"); setEnergy("all"); setMax(initialMax); }}
              className="inline-flex items-center gap-1.5 rounded-sm px-3 py-2.5 text-[12px] font-semibold text-blue-deep hover:underline"
            >
              <X size={13} /> Clear filters
            </button>
          )}
        </div>
      </div>

      <p ref={resultsTop} className="mt-5 text-[13.5px] text-muted">
        <strong className="text-ink">{filtered.length.toLocaleString("en-GB")}</strong>{" "}
        {filtered.length === 1 ? "appliance" : "appliances"}
        {pages > 1 && <span className="text-ink/70"> · page {current} of {pages}</span>}
      </p>

      {shown.length > 0 ? (
        <div className="mt-5 grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {/* safe cast: ProductCard only reads ProductCardItem fields */}
          {shown.map((p) => <ProductCard key={p.id} p={p as Product} energyClass={p.energyClass} />)}
        </div>
      ) : (
        <div className="mt-8 rounded-[4px] border border-dashed border-ink/20 p-20 text-center">
          <p className="mb-2 font-display text-[26px]">Nothing matches those filters</p>
          <p className="text-sm text-muted">Try widening your search, or call us — we carry more than we can list online.</p>
        </div>
      )}

      {pages > 1 && (
        <nav className="mt-12 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
          <button
            onClick={() => goTo(Math.max(1, current - 1))}
            disabled={current === 1}
            className="min-h-11 rounded-sm border border-ink/15 bg-white px-4 text-[12.5px] font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          {pageWindow(current, pages).map((n, i) =>
            n === "…" ? (
              <span key={`gap${i}`} className="px-1.5 text-ink/70">…</span>
            ) : (
              <button
                key={n}
                onClick={() => goTo(n as number)}
                aria-current={n === current ? "page" : undefined}
                className={`min-h-11 min-w-11 rounded-sm px-3 font-mono text-[12.5px] font-bold ${
                  n === current ? "bg-navy text-sky" : "border border-ink/15 bg-white hover:border-blue"
                }`}
              >
                {n}
              </button>
            )
          )}
          <button
            onClick={() => goTo(Math.min(pages, current + 1))}
            disabled={current === pages}
            className="min-h-11 rounded-sm border border-ink/15 bg-white px-4 text-[12.5px] font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}

/** 1 … 4 5 [6] 7 8 … 67 */
function pageWindow(current: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const from = Math.max(2, current - 2);
  const to = Math.min(pages - 1, current + 2);
  if (from > 2) out.push("…");
  for (let i = from; i <= to; i++) out.push(i);
  if (to < pages - 1) out.push("…");
  out.push(pages);
  return out;
}
