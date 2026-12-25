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
 * Phone-first wording. These states come from the manufacturer's own catalogue,
 * not from the shop's till, so nothing here ever states stock as fact — every
 * label still sends the customer to the phone.
 */
/**
 * Whose stock this is.
 *
 * The review (Dec 2026) asked for an "in stock at our shop" label. Nothing in
 * the catalogue knows that: `in_stock` and `limited` come from the Euronics
 * feed (scripts/catalog/build.mjs normAvail), and everything the shop adds
 * itself lands as `call_to_confirm` — 76% of the catalogue. A card reading a
 * bare "In stock" was therefore inviting someone to drive to HA4 0QP for a
 * machine sitting in a supplier warehouse. These say where it actually is.
 * Showroom stock would need a feed from the shop's own till, which does not
 * exist yet.
 */
export const availabilityLabel = (a: AvailabilityNormalised): string => {
  switch (a) {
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
    case "in_stock": return "At our supplier";
    case "limited": return "Low stock";
    case "to_order": return "To order";
    case "awaiting_stock": return "Awaiting stock";
    case "unavailable": return "Unavailable";
    default: return "Call to check";
  }
};

export const availabilityDot = (a: AvailabilityNormalised): string => {
  switch (a) {
    case "in_stock": return "#3f8f5b";
    case "limited": return "#b5651d";
    case "to_order": return "#2f6fb5";
    case "awaiting_stock": return "#c98a2e";
    case "unavailable": return "#9a3b1d";
    default: return "#9a8252";
  }
};

/** Phone-first: build tel: href from a display phone. */
export const telHref = (phone: string) => "tel:" + phone.replace(/[^0-9+]/g, "");

export const STORE_PHONE = "0208 864 5763";

/**
 * Sachin's WhatsApp Business number. Not the shop phone: that is a landline
 * with no WhatsApp on it, and every WhatsApp button used to be built from it,
 * so customers who tapped one reached nobody.
 */
export const WHATSAPP_NUMBER = "07941 378759";

/** wa.me link. WhatsApp wants the full international form, no punctuation. */
/** WhatsApp click-to-chat for a customer's number (07… or +44 7… -> 447…), with the message typed in. */
export const waChatHref = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^0/, "44")}?text=${encodeURIComponent(text)}`;
export const waHref = () => `https://wa.me/44${WHATSAPP_NUMBER.replace(/[^0-9]/g, "").replace(/^0/, "")}`;
