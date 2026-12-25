"use client";
import { useState } from "react";
import type { Lead } from "@/components/admin/SalesAdmin";
import { Button, Card, Notice } from "@/components/admin/ui";
import { BY_HAND, SOURCE_LABEL, type ByHand } from "@/lib/leads";

interface AddEnquiryProps { onAdded: (lead: Lead) => void; onClose: () => void }

/**
 * A WhatsApp or phone enquiry, added by the shop. The website counts taps on
 * those two buttons, but the conversation happens elsewhere: this is the only
 * way to see how many of them become orders.
 */
export default function AddEnquiry({ onAdded, onClose }: AddEnquiryProps) {
  const [source, setSource] = useState<ByHand>("whatsapp");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async (): Promise<void> => {
    setSaving(true); setError("");
    try {
      const r = await fetch("/api/admin/enquiries", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source, name, phone, message }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { onAdded(j as Lead); return; }
      setError(j.error || "That didn't save. Please try again.");
    } catch { setError("That didn't save. Check the connection and try again."); }
    finally { setSaving(false); }
  };

  const field = "mt-1 w-full rounded-xl border border-line px-3.5 py-2.5 text-[14px] font-normal text-ink outline-none focus:border-blue";
  const label = "block text-[13px] font-semibold text-muted";
  return (
    <Card className="mt-4 p-5">
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <h2 className="font-display text-lg font-semibold">Add a WhatsApp or phone enquiry</h2>
        <p className="mt-1 max-w-[640px] text-[13px] leading-relaxed text-muted">
          The website sees people tap those buttons, but not what they say. Add the enquiry here and mark it Won when they buy, to see how many become orders.
        </p>
        <fieldset className="mt-4 flex flex-wrap gap-2">
          <legend className="sr-only">How they got in touch</legend>
          {BY_HAND.map((s) => (
            <label key={s} className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[13px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${source === s ? "border-navy bg-navy text-white" : "border-line text-ink/70 hover:border-blue"}`}>
              <input type="radio" name="source" value={s} checked={source === s} onChange={() => setSource(s)} className="sr-only" />
              {SOURCE_LABEL[s]}
            </label>
          ))}
        </fieldset>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={label}>Customer&apos;s name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} autoComplete="off" className={field} />
          </label>
          <label className={label}>Phone number, if you have it
            <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" maxLength={60} autoComplete="off" className={field} />
          </label>
        </div>
        <label className={`${label} mt-3`}>What did they ask for?
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} required rows={3} maxLength={4000}
            placeholder="Paste their WhatsApp message, or write the model code. The product is found from the code." className={field} />
        </label>
        {error && <Notice tone="danger" className="mt-3">{error}</Notice>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save enquiry"}</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}
