import { EMAIL_RE } from "../price-alerts";

/** Shared checks for the basket's public POST routes: both take untrusted JSON from anyone. */
const MAX_BODY_CHARS = 20_000;

/** A page on another site must not be able to post here from a visitor's browser. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // not a cross-site browser request: browsers always send it on those
  try { return new URL(origin).host === req.headers.get("host"); } catch { return false; }
}

/** The JSON object in the body, or null when it is too big, isn't JSON or isn't sent as JSON. */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if (!/^application\/json\b/i.test(req.headers.get("content-type") || "")) return null;
  const text = await req.text().catch(() => "");
  if (!text || text.length > MAX_BODY_CHARS) return null;
  try {
    const j: unknown = JSON.parse(text);
    return j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
  } catch { return null; }
}

/** One line of plain text: control characters and line breaks become spaces. */
const line = (v: unknown, max: number): string => (typeof v === "string" ? v : "").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

export type Customer = { name: string; email: string; phone: string; address: string; notes: string };
export type CustomerResult = { ok: true; customer: Customer } | { ok: false; field: string; error: string };

export function readCustomer(b: Record<string, unknown>): CustomerResult {
  const name = line(b.name, 120), email = line(b.email, 200).toLowerCase(), phone = line(b.phone, 30);
  const street = line(b.address1, 160), extra = line(b.address2, 160), town = line(b.town, 80);
  const digits = phone.replace(/\D/g, "");
  const bad = (field: string, error: string): CustomerResult => ({ ok: false, field, error });
  if (name.length < 2) return bad("name", "Please give your name.");
  if (digits.length < 10 || digits.length > 15 || !/^[+\d\s().-]+$/.test(phone)) return bad("phone", "Please give a phone number we can call.");
  if (!EMAIL_RE.test(email)) return bad("email", "Please give a valid email address.");
  if (street.length < 3) return bad("address1", "Please give the delivery address.");
  if (town.length < 2) return bad("town", "Please give the town.");
  return { ok: true, customer: { name, email, phone, address: [street, extra, town].filter(Boolean).join(", "), notes: line(b.notes, 1000) } };
}
