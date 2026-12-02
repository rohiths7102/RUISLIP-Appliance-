import { SERVICE_AMOUNTS } from "../service-prices";

/**
 * Which services a product can be ordered with, and what each costs. Works from
 * the product's own type (subcategory), so a kettle is never offered fitting and
 * a fridge gets the fridge disposal price. `price: null` = the shop confirms it:
 * nothing on Sachin's list covers that type, and a price is never guessed.
 */
export type ServiceKind = "install" | "disposal" | "upstairs";
export type ServiceOption = { id: ServiceKind; label: string; price: number | null; note?: string };
type Typed = { title: string; subcategory: string };

const A = SERVICE_AMOUNTS;
/** Fitting price per product type; null = the shop confirms it. A type not listed here has no services at all. */
const INSTALL: Record<string, number | null> = {
  "Freestanding Washing Machines": A.freestanding, "Freestanding Dishwashers": A.freestanding, "Slimline Dishwashers": A.freestanding,
  "Freestanding Washer Dryers": null, "Integrated Washer Dryers": null,
  "Tumble Dryers": A.dryer,
  "Freestanding Fridge Freezers": A.cold, "Freestanding Fridges": A.cold, "Freestanding Freezers": A.cold, "Chest Freezers": A.cold,
  "American Style Fridge Freezers": null, "Wine Coolers": null,
  "Integrated Washing Machines": A.integrated, "Fully Integrated Dishwashers": A.integrated, "Semi-integrated Dishwashers": A.integrated,
  "Integrated Slimline Dishwashers": A.integrated, "Integrated Fridge Freezers": A.integrated, "Integrated Fridges": A.integrated, "Integrated Freezers": A.integrated,
  "Single Ovens": A.singleOven, "Double Ovens": A.doubleOven, "Built-under Double Ovens": A.doubleOven,
  "Ceramic & Electric Hobs": A.electricHob, "Induction Hobs": A.electricHob,
  "Gas Hobs": null, "Freestanding Cookers": null, "Range Cookers": null, "Compact Ovens": null, "Built-in Microwaves": null,
  "Warming Drawers": null, "Cooker Hoods & Extractors": null, "Venting Hobs": null,
  "Televisions": null,
  // Older, broader type names (an import can still use them) don't say freestanding or built-in, so the fitting is confirmed.
  "Integrated Dishwashers": A.integrated, "Washing Machines": null, "Washer Dryers": null, "Fridge Freezers": null, "Fridges": null, "Freezers": null,
  "Ovens": null, "Hobs": null, "Cookers": null,
};
const COLD = /fridge|freezer|wine cooler/i;
const GAS = /\b(gas|dual fuel|lpg)\b/i;
const GAS_TYPES = /\b(oven|hob|cooker)s?$/i; // "Single Ovens", "Range Cookers" — not "Cooker Hoods & Extractors"
const isGas = (p: Typed): boolean => p.subcategory === "Gas Hobs" || (GAS_TYPES.test(p.subcategory) && GAS.test(p.title));

export function servicesFor(p: Typed): ServiceOption[] {
  if (!Object.hasOwn(INSTALL, p.subcategory)) return [];
  const integratedDryer = p.subcategory === "Tumble Dryers" && /integrated|built.?in/i.test(p.title);
  const gas = isGas(p);
  const install: ServiceOption = {
    id: "install", label: "Installation",
    price: gas ? null : integratedDryer ? A.integrated : INSTALL[p.subcategory],
    ...(gas ? { note: `from £${A.gasFrom}` } : {}),
  };
  const upstairs: ServiceOption = { id: "upstairs", label: "Upstairs delivery, up to 2 flights", price: A.upstairs };
  // Disposal is on the list for laundry, dishwashers, cooking and refrigeration; TVs are not on it.
  if (p.subcategory === "Televisions") return [install, upstairs];
  return [install, { id: "disposal", label: "Take the old one away", price: COLD.test(p.subcategory) ? A.disposalCold : A.disposal }, upstairs];
}
