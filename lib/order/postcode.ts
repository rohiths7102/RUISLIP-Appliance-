import { milesBetween } from "../areas";
import { FREE_DELIVERY_MILES, MAX_DELIVERY_MILES, SERVICE_AMOUNTS } from "../service-prices";

/** The shop's own postcode, HA4 0QP, as postcodes.io places it: the point delivery miles are measured from. */
const SHOP_POINT = { lat: 51.560909, lng: -0.381267 };
const UK_POSTCODE = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/;
const LOOKUP_TIMEOUT_MS = 4000;

/** "ha40qp" -> "HA4 0QP"; "" when it isn't shaped like a full UK postcode. */
export function cleanPostcode(raw: unknown): string {
  const m = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10).match(UK_POSTCODE);
  return m ? `${m[1]} ${m[2]}` : "";
}

/**
 * ok = inside the delivery area; outside = too far; unknown = no such postcode;
 * unchecked = the lookup didn't answer, so the shop confirms delivery itself
 * rather than the customer being turned away.
 */
export type DeliveryCheck =
  | { status: "ok"; postcode: string; miles: number; price: number }
  | { status: "outside"; postcode: string; miles: number | null }
  | { status: "unknown"; postcode: string }
  | { status: "unchecked"; postcode: string };

export function deliveryFor(postcode: string, miles: number): DeliveryCheck {
  const shown = Math.round(miles * 10) / 10;
  if (miles > MAX_DELIVERY_MILES) return { status: "outside", postcode, miles: shown };
  return { status: "ok", postcode, miles: shown, price: miles <= FREE_DELIVERY_MILES ? 0 : SERVICE_AMOUNTS.delivery };
}

type Lookup = { result?: { latitude: number | null; longitude: number | null } };

/** Straight-line miles from the shop by postcodes.io (free, UK). Only the postcode is sent. */
export async function checkDelivery(raw: unknown, fetcher: typeof fetch = fetch): Promise<DeliveryCheck> {
  const postcode = cleanPostcode(raw);
  if (!postcode) return { status: "unknown", postcode: "" };
  try {
    const r = await fetcher(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS), next: { revalidate: 86_400 } } as RequestInit);
    if (r.status === 404) return { status: "unknown", postcode };
    if (!r.ok) return { status: "unchecked", postcode };
    const { result } = (await r.json()) as Lookup;
    if (!result) return { status: "unchecked", postcode };
    // Jersey, Guernsey and the Isle of Man have no coordinates: certainly not local.
    if (typeof result.latitude !== "number" || typeof result.longitude !== "number") return { status: "outside", postcode, miles: null };
    return deliveryFor(postcode, milesBetween(SHOP_POINT, { lat: result.latitude, lng: result.longitude }));
  } catch {
    return { status: "unchecked", postcode };
  }
}
