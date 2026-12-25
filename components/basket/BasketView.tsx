"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Phone, Trash2 } from "lucide-react";
import { clearBasket, removeLine, setLine, useBasket } from "@/lib/basket";
import { formatPrice, telHref } from "@/lib/format";
import type { BasketLine, Quote, QuotedLine } from "@/lib/order/quote";
import { MAX_DELIVERY_MILES } from "@/lib/service-prices";
import { Quantity, ServiceChoices } from "./AddToBasket";
import OrderForm from "./OrderForm";

type Status = "loading" | "ready" | "failed";

/** The basket page: the lines as the server prices them, the delivery check, the total, then the form. */
export default function BasketView({ phone }: { phone: string }) {
  const lines = useBasket();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [postcode, setPostcode] = useState("");
  const [checked, setChecked] = useState(""); // the postcode the quote was asked for
  const [ref, setRef] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false); // the basket lives in the browser, so nothing is known until it loads
  const asked = useRef(0);
  useEffect(() => setMounted(true), []);
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => { // the confirmation replaces a long page: bring it into view and have it read out
    if (ref === null) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    done.current?.focus({ preventScroll: true });
  }, [ref]);

  const reprice = useCallback(async () => {
    const turn = ++asked.current;
    const r = await fetch("/api/basket", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines, postcode: checked || undefined }),
    }).catch(() => null);
    const q: Quote | null = r?.ok ? await r.json().catch(() => null) : null;
    if (turn !== asked.current) return; // a newer change is already being priced
    if (q) setQuote(q);
    setStatus(q ? "ready" : "failed");
  }, [lines, checked]);
  useEffect(() => { if (mounted && lines.length) void reprice(); }, [mounted, lines, reprice]);

  if (ref !== null) return (
    <div role="status" tabIndex={-1} ref={done} className="max-w-2xl rounded-[4px] border border-success/40 bg-success-soft p-8">
      <h2 className="mb-2 font-display text-[28px]">We have your order request</h2>
      <p className="mb-3 text-[16px]">Your reference is <strong>{ref}</strong>.</p>
      <p className="text-[15px] leading-relaxed text-ink/80">
        Nothing has been charged. We check stock, contact you with a delivery date, and then send you a payment link.
        Any question, call <a href={telHref(phone)} className="font-semibold text-blue-deep underline underline-offset-2">{phone}</a>.
      </p>
    </div>
  );
  if (!mounted) return <p className="text-muted">Loading your basket…</p>;
  if (!lines.length) return (
    <div className="max-w-xl">
      <p className="mb-5 text-[15px] text-muted">Your basket is empty.</p>
      <Link href="/products" className="inline-flex min-h-11 items-center rounded-sm bg-blue px-6 text-[15px] font-bold text-white hover:bg-blue-deep">Browse appliances</Link>
    </div>
  );
  if (!quote && status === "loading") return <p role="status" className="text-muted">Pricing your basket…</p>;
  if (!quote) return (
    <div role="alert" className="max-w-xl">
      <p className="mb-4 text-[15px]">We couldn&apos;t price your basket just now. Your items are still here.</p>
      <button type="button" onClick={() => { setStatus("loading"); void reprice(); }} className="min-h-11 rounded-sm bg-blue px-6 text-[15px] font-bold text-white hover:bg-blue-deep">Try again</button>
    </div>
  );

  const d = quote.delivery;
  const known = new Map(quote.lines.map((l) => [l.slug, l]));
  const canOrder = quote.lines.length > 0 && !quote.missing.length && (d?.status === "ok" || d?.status === "unchecked");
  return (
    <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div>
        <ul className="divide-y divide-ink/10 border-y border-ink/10">
          {lines.map((l) => {
            const q = known.get(l.slug);
            if (q) return <Line key={l.slug} line={q} mine={l} />;
            return quote.missing.includes(l.slug) ? (
              <li key={l.slug} className="flex items-center justify-between gap-4 py-5 text-[14px]">
                <span>One item is no longer on the site.</span>
                <button type="button" onClick={() => removeLine(l.slug)} className="min-h-11 font-semibold text-blue-deep underline underline-offset-2">Remove it</button>
              </li>
            ) : <li key={l.slug} className="py-5 text-[14px] text-muted">Pricing…</li>;
          })}
        </ul>
        {status === "failed" && <p role="alert" className="mt-4 text-[14px] text-danger">We couldn&apos;t update the prices. Check your connection, or call {phone}.</p>}
      </div>

      <aside aria-label="Order summary" className="rounded-[4px] border border-ink/15 bg-card p-6 lg:sticky lg:top-44">
        <form onSubmit={(e) => { e.preventDefault(); const p = postcode.trim(); if (p) { if (p === checked) void reprice(); else setChecked(p); } }}>
          <label htmlFor="basket-postcode" className="mb-1.5 block text-[14px] font-semibold">Delivery postcode</label>
          <div className="flex gap-2">
            <input id="basket-postcode" value={postcode} onChange={(e) => setPostcode(e.target.value)} autoComplete="postal-code" placeholder="HA4 0QP" maxLength={10}
              aria-describedby="basket-delivery" className="min-w-0 flex-1 rounded-sm border border-ink/20 bg-white px-3 py-2.5 text-[15px] uppercase outline-none placeholder:normal-case focus:border-blue" />
            <button type="submit" className="min-h-11 rounded-sm bg-blue px-5 text-[14px] font-bold text-white hover:bg-blue-deep">Check</button>
          </div>
        </form>
        <p id="basket-delivery" role="status" className="mt-2 text-[13.5px] leading-relaxed text-muted">
          {!d && `We deliver within ${MAX_DELIVERY_MILES} miles of our shop.`}
          {d?.status === "ok" && <span className="text-success">We deliver to {d.postcode}, {d.miles} miles from our shop.</span>}
          {d?.status === "unchecked" && `We couldn't check ${d.postcode} just now. You can still send your request and we'll confirm delivery.`}
          {d?.status === "unknown" && <span className="text-danger">We don&apos;t recognise that postcode. Please check it.</span>}
          {d?.status === "outside" && (
            <span className="text-danger">
              {d.postcode} is {d.miles === null ? "" : `${d.miles} miles away, `}outside our {MAX_DELIVERY_MILES}-mile delivery area.{" "}
              <a href={telHref(phone)} className="font-semibold underline underline-offset-2">Call {phone}</a> and we&apos;ll see what we can do.
            </span>
          )}
        </p>
        <dl aria-live="polite" className="mt-5 space-y-2 border-t border-ink/10 pt-4 text-[14.5px]">
          <Row label="Items and services" value={formatPrice(quote.goods)} />
          <Row label="Delivery" value={d?.status === "ok" ? (d.price ? formatPrice(d.price) : "Free") : d?.status === "unchecked" ? "We'll confirm" : "Enter postcode"} />
          <div className="flex items-baseline justify-between border-t border-ink/10 pt-3">
            <dt className="text-[16px] font-semibold">Total</dt>
            <dd className="text-[24px] font-bold tabular-nums">{formatPrice(quote.total)}</dd>
          </div>
        </dl>
        {quote.toConfirm && <p className="mt-2 text-[13px] text-muted">Plus the prices we still have to confirm. We tell you those before you decide.</p>}
        <p className="mt-4 border-t border-ink/10 pt-4 text-[13px] leading-relaxed text-muted">
          Nothing to pay now. We check stock and confirm a delivery date, then send you a payment link.
        </p>
        <a href={telHref(phone)} className="mt-3 inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold text-blue-deep hover:text-blue"><Phone size={15} aria-hidden /> Rather talk? {phone}</a>
      </aside>

      {canOrder && d && (
        <div className="lg:col-start-1">
          <OrderForm phone={phone} lines={lines} postcode={d.postcode} shownTotal={quote.total}
            onSent={(r) => { setRef(r); clearBasket(); }} onChanged={setQuote} />
        </div>
      )}
    </div>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-4"><dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>
);

/** `mine` is what the customer has just chosen; `line` is the server's last price for it. */
function Line({ line: l, mine }: { line: QuotedLine; mine: BasketLine }) {
  return (
    <li className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-3 py-6 sm:grid-cols-[96px_minmax(0,1fr)]">
      <div className="relative h-[72px] bg-white sm:h-24">{l.image && <Image src={l.image} alt="" fill sizes="96px" className="object-contain" />}</div>
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link href={`/products/${l.slug}`} className="text-[15px] font-semibold leading-snug hover:text-blue">{l.title}</Link>
            <p className="mt-0.5 text-[13px] text-muted">Code <span className="font-bold text-ink">{l.code}</span></p>
          </div>
          <p className="shrink-0 text-right text-[15px] font-semibold tabular-nums">{l.price === null ? <span className="text-blue-deep">We&apos;ll confirm</span> : formatPrice(l.price)}</p>
        </div>
        <div className="mt-3"><ServiceChoices options={l.options} chosen={mine.services} onChange={(services) => setLine(l.slug, { services })} name={l.title} /></div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Quantity value={mine.qty} onChange={(n) => setLine(l.slug, { qty: n })} label={l.title} />
            <button type="button" onClick={() => removeLine(l.slug)} aria-label={`Remove ${l.title}`} className="flex h-11 w-11 items-center justify-center text-muted hover:text-danger"><Trash2 size={17} aria-hidden /></button>
          </div>
          <p className="text-[14px] text-muted">{l.total > 0 && <>Line total <strong className="text-ink tabular-nums">{formatPrice(l.total)}</strong></>}</p>
        </div>
      </div>
    </li>
  );
}
