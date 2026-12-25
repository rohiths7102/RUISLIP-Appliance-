import { formatPrice } from "../format";
import { sendEmail } from "../notify";
import { sendWhatsApp } from "../whatsapp";
import type { Customer } from "./request";
import type { OrderSnapshot } from "./quote";

/** What the shop and the customer are sent about an order request. Wording is pure; only sendOrderAlerts sends. */
const money = (n: number | null): string => (n === null ? "price to be confirmed" : formatPrice(n));

export function orderLines(o: OrderSnapshot): string[] {
  return o.lines.flatMap((l) => [
    `${l.qty} x ${l.title} (${l.code}): ${money(l.price)}${l.qty > 1 && l.price !== null ? " each" : ""}`,
    ...l.services.map((s) => `   + ${s.label}: ${money(s.price)}${l.qty > 1 && s.price !== null ? " each" : ""}`),
  ]);
}

export function deliveryText(o: OrderSnapshot): string {
  const d = o.delivery;
  return d.status === "ok" ? `${d.price ? formatPrice(d.price) : "free"} (${d.postcode}, ${d.miles} miles)` : `to be confirmed (${d.postcode})`;
}

export const totalText = (o: OrderSnapshot): string => `${formatPrice(o.total)}${o.toConfirm ? " plus the items to be confirmed" : ""}`;

export function shopEmail(o: OrderSnapshot, c: Customer): { subject: string; text: string } {
  return {
    subject: `Order request ${o.ref} from ${c.name}`,
    text: [
      `Order request ${o.ref}. No payment has been taken.`, "",
      ...orderLines(o), `Delivery: ${deliveryText(o)}`, `Total: ${totalText(o)}`, "",
      `Name:    ${c.name}`, `Phone:   ${c.phone}`, `Email:   ${c.email}`, `Address: ${c.address}, ${o.delivery.postcode}`,
      ...(c.notes ? ["", "Customer's note:", c.notes] : []), "",
      "Next: check stock, tell them the delivery date, then send your payment link. The order is in Admin, Sales & Leads.",
    ].join("\n"),
  };
}

/** Who, where and how much come first: WhatsApp cuts the message at 1,000 characters. */
export function shopWhatsApp(o: OrderSnapshot, c: Customer): string {
  return `Order request ${o.ref}: ${c.name}, ${c.phone}, ${c.address}, ${o.delivery.postcode}. Total ${totalText(o)}. ${o.lines.map((l) => `${l.qty} x ${l.code}${l.services.length ? ` + ${l.services.map((s) => s.label.toLowerCase()).join(" + ")}` : ""}`).join("; ")}.`;
}

/**
 * The customer's copy. Nothing they typed is in it: anyone can enter anyone
 * else's address in the form, so this must never carry a stranger's words.
 */
export function customerEmail(o: OrderSnapshot, phone: string): { subject: string; text: string } {
  return {
    subject: `We have your order request ${o.ref}`,
    text: [
      "Thank you. We have your order request. Nothing has been charged and nothing is booked yet.", "",
      ...orderLines(o), `Delivery: ${deliveryText(o)}`, `Total: ${totalText(o)}`, "",
      `What happens next: we check stock, contact you with a delivery date, and only then send a link to pay. Any question, call ${phone} and quote ${o.ref}.`, "",
      "If you didn't ask for this, you can ignore this email.",
    ].join("\n"),
  };
}

type Sent = { sent: boolean; reason?: string };
const outcome = (label: string, r: Sent): string => `${label}: ${r.sent ? "sent" : /not-configured|isn't set up/.test(r.reason || "") ? "not set up" : `failed (${r.reason || "unknown"})`}`;

/**
 * Sends what is set up and says how each went; never throws, because the order is already saved.
 * In a flood the shop's own email still goes for every order; WhatsApp (billed) and the customer's copy (anyone's address) stop.
 */
export async function sendOrderAlerts(o: OrderSnapshot, c: Customer, shopPhone: string, flood = false): Promise<string> {
  const shop = shopEmail(o, c), mine = customerEmail(o, shopPhone);
  const to = process.env.ENQUIRY_NOTIFY_TO;
  const off: Sent = { sent: false, reason: "not-configured" };
  const held: Sent = { sent: false, reason: "too many order requests this hour" };
  const safe = (p: Promise<Sent>): Promise<Sent> => p.catch((): Sent => ({ sent: false, reason: "request-failed" }));
  const [email, wa, copy] = await Promise.all([
    to ? safe(sendEmail(to, shop.subject, shop.text, c.email)) : off,
    flood ? held : safe(sendWhatsApp(shopWhatsApp(o, c))),
    // Customers' emails need a sender on the shop's own verified domain.
    flood ? held : process.env.ENQUIRY_FROM_EMAIL ? safe(sendEmail(c.email, mine.subject, mine.text, to)) : off,
  ]);
  return [outcome("Shop email", email), outcome("WhatsApp", wa), outcome("Customer email", copy)].join(" · ");
}
