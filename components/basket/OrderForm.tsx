"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { adClickId, adSource } from "@/lib/ad-source";
import { reportAdsConversion } from "@/lib/google-ads";
import type { BasketLine, Quote } from "@/lib/order/quote";

type Fields = { name: string; phone: string; email: string; address1: string; address2: string; town: string; notes: string; extra: string };
const BLANK: Fields = { name: "", phone: "", email: "", address1: "", address2: "", town: "", notes: "", extra: "" };
type Reply = { ok?: boolean; ref?: string; error?: string; field?: string; quote?: Quote };

/** A random v4 id; randomUUID needs a secure page, and an older phone may not have it. */
const newId = (): string => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));

interface OrderFormProps {
  phone: string; lines: BasketLine[]; postcode: string; shownTotal: number;
  onSent: (ref: string) => void; onChanged: (q: Quote) => void;
}

export default function OrderForm({ phone, lines, postcode, shownTotal, onSent, onChanged }: OrderFormProps) {
  const [f, setF] = useState<Fields>(BLANK);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string } | null>(null);
  // One id per order as filled in: a retry after a dropped connection is the same order, a changed one is not.
  const sent = useRef({ key: "", id: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    const order = { ...f, lines, postcode, shownTotal };
    const key = JSON.stringify(order);
    if (sent.current.key !== key) sent.current = { key, id: newId() };
    const r = await fetch("/api/orders", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...order, requestId: sent.current.id, gclid: adClickId(), adSource: adSource() }),
    }).catch(() => null);
    const j: Reply | null = await r?.json().catch(() => null) ?? null;
    setBusy(false);
    if (r?.ok && j?.ok) { reportAdsConversion("enquiry"); onSent(j.ref || ""); return; }
    if (j?.quote) onChanged(j.quote);
    setError({ text: j?.error || `That didn't send. Please try again, or call ${phone}.`, field: j?.field });
    if (j?.field) document.getElementById(j.field === "postcode" ? "basket-postcode" : `order-${j.field}`)?.focus();
  }

  const input = (k: keyof Fields, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, wide = false) => (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={`order-${k}`} className="mb-1.5 block text-[14px] font-semibold">{label}</label>
      <input id={`order-${k}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-invalid={error?.field === k || undefined} aria-describedby={error?.field === k ? "order-error" : undefined}
        className={`w-full rounded-sm border bg-white px-3 py-2.5 text-[15px] outline-none focus:border-blue ${error?.field === k ? "border-danger" : "border-ink/20"}`} {...props} />
    </div>
  );

  return (
    <form onSubmit={submit} aria-labelledby="order-heading" className="relative">
      <h2 id="order-heading" className="mb-5 font-display text-[28px]">Where shall we deliver?</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("name", "Your name", { required: true, autoComplete: "name", maxLength: 120 })}
        {input("phone", "Phone", { required: true, type: "tel", autoComplete: "tel", maxLength: 30 })}
        {input("email", "Email, for your confirmation and payment link", { required: true, type: "email", autoComplete: "email", maxLength: 200 }, true)}
        {input("address1", "House number and street", { required: true, autoComplete: "address-line1", maxLength: 160 }, true)}
        {input("address2", "Flat or building (optional)", { autoComplete: "address-line2", maxLength: 160 })}
        {input("town", "Town", { required: true, autoComplete: "address-level2", maxLength: 80 })}
        <p className="text-[14px] sm:col-span-2">Postcode <strong>{postcode}</strong> <span className="text-muted">(change it in the summary)</span></p>
        <div className="sm:col-span-2">
          <label htmlFor="order-notes" className="mb-1.5 block text-[14px] font-semibold">Anything we should know? (optional)</label>
          <textarea id="order-notes" rows={3} maxLength={1000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Best day, stairs, parking…"
            className="w-full resize-y rounded-sm border border-ink/20 bg-white px-3 py-2.5 text-[15px] outline-none focus:border-blue" />
        </div>
      </div>
      <input type="text" name="extra" value={f.extra} onChange={(e) => setF({ ...f, extra: e.target.value })} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
      {error && <p id="order-error" role="alert" className="mt-4 rounded-sm border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">{error.text}</p>}
      <button type="submit" disabled={busy} className="mt-5 flex min-h-[52px] w-full items-center justify-center rounded-sm bg-cta px-6 text-[16px] font-bold text-white transition-colors hover:bg-cta-deep disabled:opacity-50">
        {busy ? "Sending…" : "Send order request"}
      </button>
      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
        No payment is taken and this is not yet a contract. We use your details only to answer and arrange this order.{" "}
        <Link href="/privacy" className="underline underline-offset-2">Privacy</Link> · <Link href="/terms" className="underline underline-offset-2">Terms</Link>
      </p>
    </form>
  );
}
