import { SERVICE_AMOUNTS, UPSTAIRS_LIMIT } from "../service-prices";

/**
 * Which services a product can be ordered with, and what each costs. Works from
 * the product's own type (subcategory), so a kettle is never offered fitting and
 * a fridge gets the fridge disposal price. `price: null` = the shop confirms it:
 * nothing on Sachin's list covers that type, and a price is never guessed.
 */
export type ServiceKind = "install" | "disconnect" | "disposal" | "packaging" | "doorReversal" | "upstairs" | "indiecare";
export type ServiceOption = { id: ServiceKind; label: string; price: number | null; note?: string };
type Typed = { title: string; subcategory: string };

const A = SERVICE_AMOUNTS;
/** Fitting price per product type; null = the shop confirms it. A type not listed here has no services at all. */
const INSTALL: Record<string, number | null> = {
  "Freestanding Washing Machines": A.freestanding, "Freestanding Dishwashers": A.freestanding, "Slimline Dishwashers": A.freestanding,
  "Freestanding Washer Dryers": A.freestanding, "Integrated Washer Dryers": A.integrated,
  "Tumble Dryers": A.dryer,
  "Freestanding Fridge Freezers": A.cold, "Freestanding Fridges": A.cold, "Freestanding Freezers": A.cold, "Chest Freezers": A.cold,
  "American Style Fridge Freezers": A.american, "Wine Coolers": null,
  "Integrated Washing Machines": A.integrated, "Fully Integrated Dishwashers": A.integrated, "Semi-integrated Dishwashers": A.integrated,
  "Integrated Slimline Dishwashers": A.integrated, "Integrated Fridge Freezers": A.integrated, "Integrated Fridges": A.integrated, "Integrated Freezers": A.integrated,
  "Single Ovens": A.singleOven, "Double Ovens": null, "Built-under Double Ovens": null,
  "Ceramic & Electric Hobs": null, "Induction Hobs": A.inductionHob,
  "Gas Hobs": null, "Freestanding Cookers": A.cooker, "Range Cookers": null, "Compact Ovens": null, "Built-in Microwaves": null,
  "Warming Drawers": null, "Cooker Hoods & Extractors": null, "Venting Hobs": null,
  "Televisions": null,
  // Older, broader type names (an import can still use them) don't say freestanding or built-in, so the fitting is confirmed.
  "Integrated Dishwashers": A.integrated, "Washing Machines": null, "Washer Dryers": null, "Fridge Freezers": null, "Fridges": null, "Freezers": null,
  "Ovens": null, "Hobs": null, "Cookers": null,
};
const AMERICAN = "American Style Fridge Freezers";
/** Euronics offers disconnecting the old one only where it unplugs from water or a socket: freestanding laundry, dishwashers and cold. */
const DISCONNECT = /^(freestanding (washing|washer|dishwasher|fridge|freezer)|slimline|tumble|chest|american|wine)/i;
/** Doors that can swap sides: upright fridges, freezers and wine coolers. */
const DOOR_REVERSAL = /^(freestanding (fridge|freezer)|wine coolers)/i;
const GAS = /\b(gas|dual fuel|lpg)\b/i;
const GAS_TYPES = /\b(oven|hob|cooker)s?$/i; // "Single Ovens", "Range Cookers" — not "Cooker Hoods & Extractors"
const isGas = (p: Typed): boolean => p.subcategory === "Gas Hobs" || (GAS_TYPES.test(p.subcategory) && GAS.test(p.title));
const integrated = (p: Typed): boolean => /integrated|built.?in/i.test(p.title);

/** What costs extra on this appliance, for a heading: recycling only where the shop takes the old one away. */
export function extrasOf(options: readonly ServiceOption[]): string {
  if (!options.length) return "Delivery";
  return options.some((o) => o.id === "disposal") ? "Delivery, fitting and recycling" : "Delivery and fitting";
}

export function servicesFor(p: Typed): ServiceOption[] {
  if (!Object.hasOwn(INSTALL, p.subcategory)) return [];
  const gas = isGas(p);
  const builtInDryer = p.subcategory === "Tumble Dryers" && integrated(p);
  const american = p.subcategory === AMERICAN;
  const install: ServiceOption = {
    id: "install", label: "Installation",
    price: gas || (p.subcategory === "Freestanding Cookers" && !/electric/i.test(p.title)) ? null : builtInDryer ? A.integrated : INSTALL[p.subcategory],
    ...(gas ? { note: `from £${A.gasFrom}` } : american ? { note: `£${A.americanDoors} if the doors must come off` } : {}),
  };
  const upstairs: ServiceOption = { id: "upstairs", label: `Upstairs delivery, ${UPSTAIRS_LIMIT}`, price: A.upstairs };
  const indiecare: ServiceOption = { id: "indiecare", label: "IndieCare Monthly breakdown cover", price: null, note: "Monthly, same rate as Euronics" };
  // TVs: no fitting price, nothing to take away.
  if (p.subcategory === "Televisions") return [install, upstairs, indiecare];
  return [
    install,
    ...(DISCONNECT.test(p.subcategory) && !builtInDryer ? [{ id: "disconnect" as const, label: "Disconnect your old one", price: A.disconnect }] : []),
    { id: "disposal", label: "Remove and recycle your old one", price: american ? A.disposalAmerican : A.disposal },
    { id: "packaging", label: "Take all the packaging away", price: A.packaging },
    ...(DOOR_REVERSAL.test(p.subcategory) ? [{ id: "doorReversal" as const, label: "Swap the door to open the other way", price: A.doorReversal }] : []),
    upstairs,
    indiecare,
  ];
}
