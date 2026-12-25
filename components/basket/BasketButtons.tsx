"use client";
import { useRef } from "react";
import Link from "next/link";
import { Check, ShoppingBasket } from "lucide-react";
import { addToBasket, countItems, MAX_LINES, useBasket } from "@/lib/basket";

/** The header's basket, with how many items are in it. */
export function BasketLink() {
  const n = countItems(useBasket());
  return (
    <Link href="/basket" aria-label={n ? `Basket, ${n} item${n === 1 ? "" : "s"}` : "Basket, empty"}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-blue/30 text-blue transition-colors hover:border-blue hover:bg-blue hover:text-white">
      <ShoppingBasket size={19} aria-hidden />
      {n > 0 && <span aria-hidden className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white tabular-nums">{n}</span>}
    </Link>
  );
}

interface QuickAddProps { slug: string; code: string; compact?: boolean }
/** One tap from a product card or the chat; services are chosen in the basket. */
export function QuickAdd({ slug, code, compact = false }: QuickAddProps) {
  const lines = useBasket();
  const justAdded = useRef(false); // the button becomes a link: keep the keyboard where it was
  const inBasket = lines.some((l) => l.slug === slug);
  const full = !inBasket && lines.length >= MAX_LINES;
  const shape = compact ? "min-h-6 rounded-full px-2 py-0.5 text-[11px]" : "min-h-11 w-full justify-center px-3 text-[13px]";
  if (inBasket || full) return (
    <Link href="/basket" ref={(el) => { if (el && justAdded.current) { justAdded.current = false; el.focus({ preventScroll: true }); } }} className={`inline-flex items-center gap-1.5 border border-success/40 font-semibold text-success hover:bg-success-soft ${shape}`}>
      {full ? "Basket is full" : <><Check size={compact ? 11 : 15} aria-hidden /> In basket</>}
    </Link>
  );
  return (
    <button type="button" onClick={() => { justAdded.current = addToBasket(slug); }} aria-label={`Add ${code} to basket`}
      className={`inline-flex items-center gap-1.5 bg-blue font-bold text-white transition-colors hover:bg-blue-deep ${shape}`}>
      <ShoppingBasket size={compact ? 11 : 15} aria-hidden /> {compact ? `Add ${code}` : "Add to basket"}
    </button>
  );
}
