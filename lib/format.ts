import type { AvailabilityNormalised } from "./types";

/** Canonical price formatter — whole pounds drop the ".00" (£1,299), real pence keep it (£123.45). */
export const formatPrice = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency", currency: "GBP",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

/** Unpriced items: a label, not a number — callers style it distinctly from real prices. */
// The owner's own words ("just call to ask", "call for price in this section"),
// phrased as an invitation rather than a gap: an unpriced line should read as a
// reason to ring the shop, which is where he wins the sale.
export const PRICE_ON_APPLICATION = "Call for best pricing";
// Sachin, 30 Sept 2026: on Bosch and Neff, an unpriced line says why to ring.
export const PRICE_MATCH_BRANDS = /^(bosch|neff)$/i;

export const gbp = (n: number | null) =>
  n === null || Number.isNaN(n) ? PRICE_ON_APPLICATION : formatPrice(n);

/**
 * Whose stock it is, and always a reason to ring first.
 *
 * `in_shop` is the only state that says an appliance is in the shop, and only
 * the shop can set it (Admin → Products). `in_stock` and `limited` were read
 * from the supplier's list when the product was imported, so they name the
 * supplier: a bare "In stock" invited people to drive to HA4 0QP for a machine
 * in a warehouse. Most of the catalogue is `call_to_confirm`: nobody has said.
 */
export const availabilityLabel = (a: AvailabilityNormalised): string => {
  switch (a) {
    case "in_shop": return "In stock at our shop — call to confirm";
    case "in_stock": return "In stock at our supplier — call to confirm";
    case "limited": return "Low stock at our supplier — call to confirm";
    case "to_order": return "Available to order — usually a few days";
    case "awaiting_stock": return "Awaiting stock — call to confirm";
    case "unavailable": return "Currently unavailable — call the store";
    default: return "Call to confirm availability";
  }
};

/** The same fact, short enough for a card chip beside the brand logo. */
export const availabilityShort = (a: AvailabilityNormalised): string => {
  switch (a) {
    case "in_shop": return "In our shop";
    case "in_stock": return "At our supplier";
    case "limited": return "Low at our supplier";
    case "to_order": return "To order";
    case "awaiting_stock": return "Awaiting stock";
    case "unavailable": return "Unavailable";
    default: return "Call to check";
  }
};

export const availabilityDot = (a: AvailabilityNormalised): string => {
  switch (a) {
    case "in_shop": return "#1c7c3c";
    case "in_stock": return "#3f8f5b";
    case "limited": return "#b5651d";
    case "to_order": return "#2f6fb5";
    case "awaiting_stock": return "#c98a2e";
    case "unavailable": return "#9a3b1d";
    default: return "#9a8252";
  }
};

/** What the shop picks from in the admin, in the words customers see. */
export const STOCK_CHOICES: [AvailabilityNormalised, string][] = [
  ["in_shop", "In stock at our shop"],
  ["in_stock", "In stock at supplier"],
  ["limited", "Low stock at supplier"],
  ["to_order", "Available to order"],
  ["awaiting_stock", "Awaiting stock"],
  ["call_to_confirm", "Call to confirm"],
  ["unavailable", "Unavailable"],
];

/** Phone-first: build tel: href from a display phone. */
export const telHref = (phone: string) => "tel:" + phone.replace(/[^0-9+]/g, "");

export const STORE_PHONE = "0208 864 5763";

/**
 * Sachin's WhatsApp Business number. Not the shop phone: that is a landline
 * with no WhatsApp on it, and every WhatsApp button used to be built from it,
 * so customers who tapped one reached nobody.
 */
export const WHATSAPP_NUMBER = "07941 378759";

/** WhatsApp click-to-chat for a customer's number (07… or +44 7… -> 447…), with the message typed in. */
export const waChatHref = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^0/, "44")}?text=${encodeURIComponent(text)}`;
/** wa.me link to the shop. WhatsApp wants the full international form, no punctuation. */
export const waHref = () => `https://wa.me/44${WHATSAPP_NUMBER.replace(/[^0-9]/g, "").replace(/^0/, "")}`;

/** The same, asking about one product. What the shop needs for a price is asked for in the message, so the first reply can be the answer. */
export const waStockHref = (product: string, fitted: boolean): string => {
  const ask = fitted ? `Hi, please check stock and give me a fitted price for the ${product}.` : `Hi, is the ${product} in stock, and what's your price?`;
  return `${waHref()}?text=${encodeURIComponent(`${ask}\nMy postcode: ${fitted ? "\nStairs, lift or parking to know about: " : ""}`)}`;
};
