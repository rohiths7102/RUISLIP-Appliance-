"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus, ShoppingBasket } from "lucide-react";
import { addToBasket, MAX_QTY } from "@/lib/basket";
import { formatPrice, gbp } from "@/lib/format";
import type { DeliveryCheck } from "@/lib/order/postcode";
import { extrasOf, type ServiceKind, type ServiceOption } from "@/lib/order/services";
import DeliveryPrice from "./DeliveryPrice";

interface QuantityProps { value: number; onChange: (n: number) => void; label: string }
export function Quantity({ value, onChange, label }: QuantityProps) {
  const button = "flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-blue disabled:opacity-30";
  return (
    <div className="inline-flex items-center rounded-sm border border-ink/20 bg-white" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" className={button} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="One fewer"><Minus size={15} /></button>
      <span className="w-7 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={button} onClick={() => onChange(value + 1)} disabled={value >= MAX_QTY} aria-label="One more"><Plus size={15} /></button>
    </div>
  );
}

export const servicePrice = (o: ServiceOption): string => (o.price !== null ? formatPrice(o.price) : o.note || "We'll confirm");

interface ServiceChoicesProps { options: ServiceOption[]; chosen: ServiceKind[]; onChange: (s: ServiceKind[]) => void; name: string; more?: boolean }
export function ServiceChoices({ options, chosen, onChange, name, more = false }: ServiceChoicesProps) {
  if (!options.length) return null;
  return (
    <fieldset className="divide-y divide-ink/10 border-y border-ink/10">
      <legend className="sr-only">{more ? "More services" : "Services"} for {name}</legend>
      {options.map((o) => {
        const on = chosen.includes(o.id);
        return (
          <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-[14px]">
            <input type="checkbox" checked={on} className="h-[18px] w-[18px] shrink-0 accent-[var(--color-blue)]"
              onChange={() => onChange(on ? chosen.filter((s) => s !== o.id) : [...chosen, o.id])} />
            <span className="flex-1 leading-snug">{o.label}</span>
            <span className="max-w-[45%] shrink-0 text-right font-semibold tabular-nums">{servicePrice(o)}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** What nearly everyone asks the price of. The rest open on request, so the box stays short. */
const FIRST: ServiceKind[] = ["install", "disposal", "upstairs"];

interface AddToBasketProps {
  slug: string; title: string; price: number | null; options: ServiceOption[]; phone: string;
  /** What the owner typed for this appliance in the admin: a two-man lift, a longer lead time. */
  notes: string;
}
/** Product page: what delivery, fitting, recycling and stairs cost, beside the price, and the button that orders them. */
export default function AddToBasket({ slug, title, price, options, phone, notes }: AddToBasketProps) {
  const [qty, setQty] = useState(1);
  const [chosen, setChosen] = useState<ServiceKind[]>([]);
  const [delivery, setDelivery] = useState<DeliveryCheck | null>(null);
  const [state, setState] = useState<"idle" | "added" | "full">("idle");
  const choose = (s: ServiceKind[]) => { setChosen(s); setState("idle"); };
  const more = options.filter((o) => !FIRST.includes(o.id));
  const each = [price, ...options.filter((o) => chosen.includes(o.id)).map((o) => o.price)];
  const goods = qty * each.reduce<number>((t, n) => t + (n ?? 0), 0);
  const van = delivery?.status === "ok" ? delivery.price : null;
  const vanNote = van === null ? "before delivery" : van ? `with ${formatPrice(van)} delivery` : "with free delivery";

  return (
    <section aria-label="Order this product" className="mb-6 rounded-[4px] border border-ink/15 bg-white p-5">
      <h2 className="mb-3 font-display text-[21px] font-semibold leading-tight">{extrasOf(options)}</h2>
      <DeliveryPrice slug={slug} phone={phone} onChecked={setDelivery} />
      {notes && <p className="mt-3 rounded-[4px] border border-blue/25 bg-blue/[.06] px-4 py-3 text-[14px] leading-relaxed text-navy">{notes}</p>}
      {options.length > 0 && (
        <div className="mt-4">
          <ServiceChoices options={options.filter((o) => FIRST.includes(o.id))} chosen={chosen} onChange={choose} name={title} />
          {more.length > 0 && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[14px] font-semibold text-blue-deep hover:text-blue [&::-webkit-details-marker]:hidden">
                <Plus size={15} aria-hidden className="transition-transform group-open:rotate-45" /> More services
              </summary>
              <ServiceChoices options={more} chosen={chosen} onChange={choose} name={title} more />
            </details>
          )}
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">Stairs, a lift or awkward parking can change the price, so please tell us about them.</p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Quantity value={qty} onChange={(n) => { setQty(n); setState("idle"); }} label={title} />
        <p className="text-[14px] text-muted" aria-live="polite">
          {price === null && !goods ? gbp(null)
            : <><strong className="text-[21px] text-ink tabular-nums">{formatPrice(goods + (van ?? 0))}</strong> {vanNote}{each.some((n) => n === null) ? ", plus prices we'll confirm" : ""}</>}
        </p>
      </div>
      <button type="button" onClick={() => setState(addToBasket(slug, qty, chosen.length ? chosen : undefined) ? "added" : "full")}
        className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-sm bg-cta px-6 text-[15px] font-bold text-white transition-colors hover:bg-cta-deep">
        <ShoppingBasket size={18} aria-hidden /> Add to basket
      </button>
      <p role="status" className={state === "idle" ? "sr-only" : "mt-3 flex flex-wrap items-center gap-2 text-[14px] text-success"}>
        {state === "added" && <><Check size={16} aria-hidden /> Added. <Link href="/basket" className="font-semibold underline underline-offset-2">View basket</Link></>}
        {state === "full" && <>Your basket is full. <Link href="/basket" className="font-semibold underline underline-offset-2">View basket</Link></>}
      </p>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
        Nothing to pay now. Send us your basket, we check stock and confirm a delivery date, then send you a payment link.{" "}
        <Link href="/delivery-services#prices" className="font-semibold text-blue-deep underline underline-offset-2 hover:text-blue">All delivery and fitting prices</Link>
      </p>
    </section>
  );
}
