"use client";
import { useSyncExternalStore } from "react";
import type { BasketLine } from "./order/quote";
import type { ServiceKind } from "./order/services";

/**
 * The basket, kept in the customer's own browser: which products, how many,
 * which services. No prices and nothing personal; the server prices it every
 * time (/api/basket). Kept in memory too, so it still works when storage is blocked.
 */
const KEY = "ka_basket";
export const MAX_LINES = 20; // MAX_LINES / MAX_QTY in lib/order/quote.ts are the ones that count
export const MAX_QTY = 10;
const EMPTY: BasketLine[] = [];
let lines: BasketLine[] | null = null;
const listeners = new Set<() => void>();

const isLine = (l: unknown): l is BasketLine => {
  const x = l as Partial<BasketLine> | null;
  return !!x && typeof x.slug === "string" && /^[^\s/\\<>]{1,300}$/.test(x.slug) && typeof x.qty === "number" && Array.isArray(x.services);
};
const clampQty = (n: number): number => Math.min(MAX_QTY, Math.max(1, Math.trunc(n) || 1));
function load(): BasketLine[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw.filter(isLine).slice(0, MAX_LINES).map((l) => ({ ...l, qty: clampQty(l.qty) })) : EMPTY;
  } catch { return EMPTY; }
}
const current = (): BasketLine[] => (lines ??= load());
function save(next: BasketLine[]): void {
  lines = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: kept in memory */ }
  listeners.forEach((l) => l());
}
function onOtherTab(e: StorageEvent): void {
  if (e.key !== KEY && e.key !== null) return;
  lines = load();
  listeners.forEach((l) => l());
}
function subscribe(l: () => void): () => void {
  if (!listeners.size) window.addEventListener("storage", onOtherTab);
  listeners.add(l);
  return () => { listeners.delete(l); if (!listeners.size) window.removeEventListener("storage", onOtherTab); };
}

export const useBasket = (): BasketLine[] => useSyncExternalStore(subscribe, current, () => EMPTY);
export const countItems = (ls: BasketLine[]): number => ls.reduce((t, l) => t + l.qty, 0);

/** Adds the product, or raises its quantity; services given replace those chosen before. False when the basket is full. */
export function addToBasket(slug: string, qty = 1, services?: ServiceKind[]): boolean {
  const ls = current();
  const had = ls.find((l) => l.slug === slug);
  if (!had && ls.length >= MAX_LINES) return false;
  save(had
    ? ls.map((l) => (l === had ? { ...l, qty: clampQty(l.qty + qty), services: services ?? l.services } : l))
    : [...ls, { slug, qty: clampQty(qty), services: services ?? [] }]);
  return true;
}
export const setLine = (slug: string, change: Partial<Pick<BasketLine, "qty" | "services">>): void =>
  save(current().map((l) => (l.slug === slug ? { ...l, ...change, qty: clampQty(change.qty ?? l.qty) } : l)));
export const removeLine = (slug: string): void => save(current().filter((l) => l.slug !== slug));
export const clearBasket = (): void => save([]);
