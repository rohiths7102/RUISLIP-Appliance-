import type { Tone } from "@/components/admin/ui";

/**
 * Lead pipeline stages, shared by Sales & Leads and the Dashboard so a stage
 * looks the same everywhere. "closed" is legacy data — shown as won.
 * "New" is the one that needs a reply, so it gets the attention colour.
 */
export const STAGES = ["new", "contacted", "quoted", "won", "lost"] as const;
export const stageOf = (s: string) => (s === "closed" ? "won" : s);
export const STAGE_TONE: Record<string, Tone> = { new: "warning", contacted: "info", quoted: "info", won: "success", lost: "neutral" };
export const STAGE_LABEL: Record<string, string> = { new: "New", contacted: "Contacted", quoted: "Quoted", won: "Won", lost: "Lost" };

/**
 * WhatsApp and phone enquiries never pass through the website, so the shop
 * types them into Sales & Leads. Without them nobody can say how many people
 * who tapped those buttons went on to buy.
 */
export const BY_HAND = ["whatsapp", "phone"] as const;
export type ByHand = (typeof BY_HAND)[number];
export const isByHand = (source: string): source is ByHand => (BY_HAND as readonly string[]).includes(source);

/** How each enquiry reached the shop (Enquiry.source), in words. */
export const SOURCE_LABEL: Record<string, string> = {
  whatsapp: "WhatsApp", phone: "Phone", basket: "Basket", product: "Product form", contact: "Contact form", chat: "Website chat",
};

export interface SourceResult { source: string; label: string; enquiries: number; orders: number }

/** How many enquiries became orders, for each way of getting in touch, busiest first. */
export function ordersBySource(leads: readonly { source: string; status: string }[]): SourceResult[] {
  const rows = new Map<string, SourceResult>();
  for (const { source, status } of leads) {
    const r = rows.get(source) ?? { source, label: SOURCE_LABEL[source] ?? source, enquiries: 0, orders: 0 };
    rows.set(source, { ...r, enquiries: r.enquiries + 1, orders: r.orders + Number(stageOf(status) === "won") });
  }
  return [...rows.values()].sort((a, b) => b.enquiries - a.enquiries);
}

export interface HandEnquiry { source: ByHand; name: string; phone: string; message: string }
export type HandEnquiryResult = { ok: true; enquiry: HandEnquiry } | { ok: false; error: string };

/** Checks an enquiry the shop typed in; the error is worded to be shown as it is. */
export function readHandEnquiry(raw: unknown): HandEnquiryResult {
  const fields = (raw ?? {}) as Record<string, unknown>;
  const text = (key: string, max: number): string => {
    const value = fields[key];
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  };
  const source = text("source", 20), name = text("name", 200), message = text("message", 4000);
  if (!isByHand(source)) return { ok: false, error: "Choose WhatsApp or phone." };
  if (!name) return { ok: false, error: "Add the customer's name." };
  if (!message) return { ok: false, error: "Add what they asked for." };
  return { ok: true, enquiry: { source, name, phone: text("phone", 60), message } };
}

/**
 * Every word of a message that could be a model code, first one first, so a
 * pasted WhatsApp message finds its own product. Codes are stored in capitals
 * bar a handful, so each word is offered as written and in capitals. A rating
 * plate adds a production number (WAN28255GB/12), offered without it as well.
 */
export function possibleCodes(message: string): string[] {
  const words = message.match(/[A-Za-z0-9][\w./-]{3,}[A-Za-z0-9]/g) ?? [];
  return [...new Set(words.flatMap((w) => [w, w.split("/")[0]]).flatMap((w) => [w, w.toUpperCase()]))].slice(0, 200);
}
