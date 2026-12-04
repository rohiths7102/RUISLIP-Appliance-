/**
 * Delivery, installation and disposal prices.
 *
 * Sachin, 4 Dec 2026: use the services and prices his store shows on
 * euronics.co.uk (store 3548, Jyotsna Electrical Ltd). They were read from the
 * Euronics basket with the shop's postcode (HA4 0QP) on 4 Dec 2026, one or more
 * products per appliance type; each type had the same prices on every product
 * read. Delivery beyond 3 miles (£20) and upstairs (£30) are his own, from the
 * same message. Cooker hoods and electric range cookers had nothing addable to
 * a basket, so they say "Call to confirm" rather than a guessed figure.
 *
 * One list, three uses: the Delivery & Services page shows every group, the
 * town × department pages the groups for that department (`depts`, ids from
 * LOCAL_DEPARTMENTS in lib/areas.ts), and a product page the group that
 * matches the product (`servicesForProduct`).
 */
export type ServicePrice = { what: string; price: string };
export type ServiceGroup = { id: string; heading: string; depts: string[]; items: ServicePrice[] };

const recycle = (price = "£25"): ServicePrice => ({ what: "Remove and recycle your old appliance", price });
const packaging: ServicePrice = { what: "Remove all packaging", price: "£5" };
const disconnect: ServicePrice = { what: "Disconnect your old appliance", price: "£10" };

export const DELIVERY: ServiceGroup = {
  id: "delivery", heading: "Delivery", depts: [],
  items: [
    { what: "Delivery more than 3 miles from HA4 0QP", price: "£20" },
    { what: "Upstairs delivery, up to 2 flights of stairs", price: "£30" },
  ],
};

export const APPLIANCE_SERVICES: ServiceGroup[] = [
  { id: "freestanding-wash", heading: "Washing machine, washer dryer or dishwasher (freestanding)", depts: ["laundry", "dishwashers"],
    items: [{ what: "Installation", price: "£30" }, disconnect, recycle(), packaging] },
  { id: "tumble-dryer", heading: "Tumble dryer (freestanding)", depts: ["laundry"],
    items: [{ what: "Installation", price: "£15" }, disconnect, recycle(), packaging] },
  { id: "fridge-freezer", heading: "Fridge, freezer or fridge freezer (freestanding)", depts: ["refrigeration"],
    items: [{ what: "Installation", price: "£15" }, { what: "Door reversal, if needed", price: "£40" }, disconnect, recycle(), packaging] },
  { id: "american", heading: "American fridge freezer", depts: ["refrigeration"],
    items: [{ what: "Installation", price: "£40" }, { what: "Installation with door removal", price: "£70" }, disconnect, recycle("£30"), packaging] },
  { id: "wine-cooler", heading: "Wine cooler", depts: ["refrigeration"],
    items: [{ what: "Door reversal, if needed", price: "£40" }, disconnect, recycle(), packaging] },
  { id: "integrated", heading: "Integrated washing machine, dryer, dishwasher, fridge or freezer", depts: ["laundry", "dishwashers", "refrigeration"],
    items: [{ what: "Installation", price: "£115" }, recycle(), packaging] },
  { id: "built-in-cooking", heading: "Built-in oven, built-in microwave or warming drawer", depts: ["cooking"],
    items: [{ what: "Installation", price: "£115" }, recycle(), packaging] },
  { id: "electric-hob", heading: "Electric hob (ceramic or induction)", depts: ["cooking"],
    items: [{ what: "Installation", price: "£110" }, recycle(), packaging] },
  { id: "gas-hob", heading: "Gas hob", depts: ["cooking"],
    items: [{ what: "Installation by a Gas Safe engineer", price: "£120" }, recycle(), packaging] },
  { id: "electric-cooker", heading: "Electric cooker (freestanding)", depts: ["cooking"],
    items: [{ what: "Installation", price: "£100" }, recycle(), packaging] },
  { id: "gas-cooker", heading: "Gas cooker (freestanding)", depts: ["cooking"],
    items: [{ what: "Installation by a Gas Safe engineer", price: "£115" }, recycle(), packaging] },
  { id: "range-cooker", heading: "Range cooker", depts: ["cooking"],
    items: [{ what: "Installation, dual fuel or gas", price: "from £120" }, { what: "Installation, electric", price: "Call to confirm" }, recycle("from £25"), packaging] },
  { id: "cooker-hood", heading: "Cooker hood", depts: ["cooking"],
    items: [{ what: "Installation", price: "Call to confirm" }] },
  { id: "tv", heading: "Television", depts: ["tv-audio"],
    items: [{ what: "TV set-up", price: "£45" }, { what: "TV set-up and wall mounting", price: "£125" }, recycle("£15"), packaging] },
];

/** Delivery first, then every appliance group, or just those for one department. */
export const servicePricesFor = (dept?: string): ServiceGroup[] =>
  [DELIVERY, ...APPLIANCE_SERVICES.filter((g) => !dept || g.depts.includes(dept))];

const BUILT_IN = /\b(integrated|built[- ]?in|built[- ]?under)\b/i;

/**
 * The service group for one product, from its department and title. Under-counter
 * fridges and freezers are freestanding (Euronics prices them as such), so only
 * "integrated", "built in" or "built under" counts as built in. null = no fitting
 * service (small appliances, floorcare, accessories).
 */
export function servicesForProduct(p: { category?: string | null; subcategory?: string | null; title?: string | null }): ServiceGroup | null {
  const cat = p.category || "", sub = p.subcategory || "", t = p.title || "";
  const g = (id: string) => APPLIANCE_SERVICES.find((x) => x.id === id) || null;
  const builtIn = BUILT_IN.test(t) || sub === "Integrated Dishwashers";
  if (cat === "Laundry") return builtIn ? g("integrated") : sub === "Tumble Dryers" ? g("tumble-dryer") : g("freestanding-wash");
  if (cat === "Dishwashers") return builtIn ? g("integrated") : g("freestanding-wash");
  if (cat === "Refrigeration") {
    if (sub === "American Style Fridge Freezers") return g("american");
    if (sub === "Wine Coolers") return g("wine-cooler");
    return builtIn ? g("integrated") : g("fridge-freezer");
  }
  if (cat === "Cooking") {
    if (sub === "Cooker Hoods & Extractors") return g("cooker-hood");
    if (sub === "Hobs") return /\bgas\b/i.test(t) ? g("gas-hob") : g("electric-hob");
    if (sub === "Cookers") return /range/i.test(t) ? g("range-cooker") : /\bgas\b/i.test(t) ? g("gas-cooker") : g("electric-cooker");
    if (sub === "Ovens" || sub === "Warming Drawers") return g("built-in-cooking");
    if (sub === "Microwaves") return builtIn ? g("built-in-cooking") : null;
  }
  if (sub === "Televisions") return g("tv");
  return null;
}

/** One plain sentence of the main prices, for FAQ answers and the chatbot. */
export const SERVICE_SUMMARY =
  "Installation: freestanding washing machine, washer dryer or dishwasher £30; tumble dryer, fridge or freezer £15; " +
  "American fridge freezer £40 (£70 with door removal); integrated appliances and built-in ovens £115; electric hob £110; " +
  "gas hob £120; freestanding electric cooker £100, gas cooker £115; range cookers from £120; TV set-up £45, with wall mounting £125. " +
  "Disconnecting the old appliance £10, removing and recycling it £25 (American fridge freezers £30, TVs £15), removing all packaging £5. " +
  "Delivery more than 3 miles from HA4 0QP £20; upstairs delivery £30.";

/** IndieCare Monthly: the Euronics breakdown and accidental damage cover, underwritten by Domestic & General. */
export const INDIECARE = {
  name: "IndieCare Monthly",
  url: "https://www.euronics.co.uk/indieproductcare",
  blurb: "Breakdown and accidental damage cover for your appliance, paid monthly and provided by Domestic & General. " +
    "Ask us for a quote when you buy: we offer it at the same monthly rates as euronics.co.uk. It can be taken out within 45 days of buying.",
};
