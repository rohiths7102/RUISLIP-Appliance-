import { poaNamesFromDb } from "../poa";
import { hidesPrice } from "../select";
import { servicesFor, type ServiceKind, type ServiceOption } from "./services";
import type { DeliveryCheck } from "./postcode";

/**
 * The basket, priced by the server. The browser only ever says WHICH products
 * and services; every price comes from here, so an edited page cannot change
 * what the shop is told, and a price the shop hides never leaves it.
 */
export const MAX_LINES = 20;
export const MAX_QTY = 10;
const KINDS: ServiceKind[] = ["install", "disconnect", "disposal", "packaging", "doorReversal", "upstairs", "indiecare"];

export type BasketLine = { slug: string; qty: number; services: ServiceKind[] };
export type QuotedLine = {
  slug: string; code: string; title: string; brand: string; image: string; qty: number;
  /** Per item; null = call for price, the shop confirms it. */
  price: number | null;
  options: ServiceOption[];
  services: ServiceOption[];
  /** The priced part of this line, all quantities. */
  total: number;
  /** True when something on the line still needs the shop's price. */
  toConfirm: boolean;
};
export type Quote = { lines: QuotedLine[]; missing: string[]; goods: number; delivery: DeliveryCheck | null; total: number; toConfirm: boolean };
/** What is kept with the order: the quote as it stood, without the choices not taken. */
export type OrderSnapshot = {
  ref: string;
  lines: { code: string; title: string; slug: string; qty: number; price: number | null; services: { label: string; price: number | null }[]; total: number }[];
  delivery: DeliveryCheck; total: number; toConfirm: boolean;
};

const pence = (n: number): number => Math.round(n * 100) / 100;

/** Whatever the browser sent, reduced to lines we understand; a product appears once. */
export function cleanLines(raw: unknown): BasketLine[] {
  if (!Array.isArray(raw)) return [];
  const bySlug = new Map<string, BasketLine>();
  for (const item of raw.slice(0, MAX_LINES)) {
    const r = (item ?? {}) as Record<string, unknown>;
    const slug = typeof r.slug === "string" ? r.slug : "";
    if (!slug || slug.length > 300 || /[\s/\\<>]/.test(slug)) continue;
    const qty = Math.min(MAX_QTY, Math.max(1, Math.trunc(Number(r.qty)) || 1));
    const chosen = Array.isArray(r.services) ? r.services : [];
    if (!bySlug.has(slug)) bySlug.set(slug, { slug, qty, services: KINDS.filter((k) => chosen.includes(k)) });
  }
  return [...bySlug.values()];
}

type Row = { slug: string; productCode: string; title: string; brand: string; category: string; subcategory: string; mainImage: string; priceNow: number | null; pricewire: boolean };

/** Pure half of the quote: rows in, prices out. */
export function priceLines(lines: BasketLine[], rows: Row[], poa: Set<string>, delivery: DeliveryCheck | null): Quote {
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const quoted = lines.flatMap((l): QuotedLine[] => {
    const p = bySlug.get(l.slug);
    if (!p) return [];
    const price = hidesPrice(poa, p) ? null : p.priceNow;
    const options = servicesFor(p);
    const services = options.filter((o) => l.services.includes(o.id));
    const each = [price, ...services.map((s) => s.price)];
    return [{
      slug: l.slug, code: p.productCode, title: p.title, brand: p.brand, image: p.mainImage, qty: l.qty, price, options, services,
      total: pence(l.qty * each.reduce<number>((t, n) => t + (n ?? 0), 0)),
      toConfirm: each.some((n) => n === null),
    }];
  });
  const goods = pence(quoted.reduce((t, l) => t + l.total, 0));
  return {
    lines: quoted, missing: lines.filter((l) => !bySlug.has(l.slug)).map((l) => l.slug), goods, delivery,
    total: pence(goods + (delivery?.status === "ok" && quoted.length ? delivery.price : 0)),
    toConfirm: quoted.some((l) => l.toConfirm) || delivery?.status === "unchecked",
  };
}

// The shared Prisma handle is untyped across this codebase (lib/prisma.ts).
export async function quoteBasket(db: any, lines: BasketLine[], delivery: DeliveryCheck | null): Promise<Quote> {
  if (!lines.length) return priceLines([], [], new Set(), delivery);
  const [rows, poa] = await Promise.all([
    db.product.findMany({
      where: { slug: { in: lines.map((l) => l.slug) }, isVisible: true },
      select: { slug: true, productCode: true, title: true, brand: true, category: true, subcategory: true, mainImage: true, priceNow: true, pricewire: true },
    }) as Promise<Row[]>,
    poaNamesFromDb(db),
  ]);
  return priceLines(lines, rows, poa, delivery);
}

export const snapshotOf = (ref: string, q: Quote, delivery: DeliveryCheck): OrderSnapshot => ({
  ref, delivery, total: q.total, toConfirm: q.toConfirm,
  lines: q.lines.map((l) => ({ code: l.code, title: l.title, slug: l.slug, qty: l.qty, price: l.price, total: l.total, services: l.services.map((s) => ({ label: s.label, price: s.price })) })),
});

/** What a lead is worth: the owner's own price, else the order's total. */
export const leadValue = (e: { quotedPrice: number | null; order?: unknown }): number => e.quotedPrice ?? (e.order as OrderSnapshot | null)?.total ?? 0;
