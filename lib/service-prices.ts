/**
 * Delivery, installation and disposal prices. Sachin (WhatsApp, Dec 2026): use
 * the services and prices on his Euronics store pages (read from the Euronics
 * basket, 8 Dec 2026); delivery beyond 3 miles £20 and upstairs £30 are his own.
 * Gas "from £150" is from his 30 Sept list (Euronics shows no gas fitting).
 * One list: the Delivery & Services page shows it in full, the town
 * pages under their delivery / fitting / recycling cards, the town × department
 * pages the lines for that department. `depts` names the departments a line
 * applies to (LOCAL_DEPARTMENTS ids in lib/areas.ts); no `depts` = every one.
 */
/**
 * The same list as pounds, for the basket (lib/order/services.ts). The text
 * prices below are built from these, so a price is changed in ONE place.
 */
export const SERVICE_AMOUNTS = {
  freestanding: 30, delivery: 20, upstairs: 30, dryer: 15, cold: 15, american: 40, americanDoors: 70,
  integrated: 115, singleOven: 115, inductionHob: 110, cooker: 100, gasFrom: 150,
  disposal: 25, disposalAmerican: 30, disconnect: 10, packaging: 5, doorReversal: 40,
} as const;
const pounds = (id: keyof typeof SERVICE_AMOUNTS) => `£${SERVICE_AMOUNTS[id]}`;
/** Delivery is free to this many miles, charged beyond it, and not offered past the maximum (Sachin, 3 Dec 2026: 8 miles). */
export const FREE_DELIVERY_MILES = 3;
export const MAX_DELIVERY_MILES = 8;
/** How far up the crew carries. Said the same way everywhere a customer reads it. */
export const UPSTAIRS_LIMIT = "up to 2 flights of stairs";

export type ServicePrice = { what: string; price: string; depts?: string[] };

export const SERVICE_PRICES: { heading: string; items: ServicePrice[] }[] = [
  { heading: "Delivery & installation", items: [
    { what: `Free local delivery up to ${FREE_DELIVERY_MILES} miles from HA4 0QP`, price: "Free" },
    { what: `Delivery between ${FREE_DELIVERY_MILES} and ${MAX_DELIVERY_MILES} miles from HA4 0QP`, price: pounds("delivery") },
    { what: `Upstairs delivery, ${UPSTAIRS_LIMIT}`, price: pounds("upstairs") },
    { what: "Installation of a freestanding washing machine, washer dryer or dishwasher", price: pounds("freestanding"), depts: ["laundry", "dishwashers"] },
    { what: "Tumble dryer installation", price: pounds("dryer"), depts: ["laundry"] },
    { what: "Freestanding fridge or freezer installation", price: pounds("cold"), depts: ["refrigeration"] },
    { what: "American fridge freezer installation", price: pounds("american"), depts: ["refrigeration"] },
    { what: "American fridge freezer installation with the doors taken off to fit", price: pounds("americanDoors"), depts: ["refrigeration"] },
    { what: "Fridge or freezer door reversal, where it can be done", price: pounds("doorReversal"), depts: ["refrigeration"] },
  ] },
  { heading: "Integrated & built-in", items: [
    { what: "Integrated washing machine, dishwasher, fridge freezer, fridge or freezer", price: pounds("integrated"), depts: ["laundry", "dishwashers", "refrigeration"] },
    { what: "Built-in single oven", price: pounds("singleOven"), depts: ["cooking"] },
    { what: "Induction hob", price: pounds("inductionHob"), depts: ["cooking"] },
    { what: "Electric freestanding cooker", price: pounds("cooker"), depts: ["cooking"] },
    { what: "Gas appliances", price: `from ${pounds("gasFrom")}`, depts: ["cooking"] },
  ] },
  { heading: "Taking the old one away", items: [
    { what: "Disconnecting your old appliance", price: pounds("disconnect"), depts: ["laundry", "dishwashers", "refrigeration"] },
    { what: "Removing and recycling your old appliance", price: pounds("disposal"), depts: ["laundry", "dishwashers", "cooking", "refrigeration"] },
    { what: "Removing and recycling an old American fridge freezer", price: pounds("disposalAmerican"), depts: ["refrigeration"] },
    { what: "Taking all the packaging away from the new one", price: pounds("packaging"), depts: ["laundry", "dishwashers", "cooking", "refrigeration"] },
  ] },
  { heading: "Breakdown cover", items: [
    { what: "IndieCare Monthly product protection, at the same monthly rate as on Euronics for that model", price: "Ask us" },
  ] },
];

/** The list, or just the lines for one department. */
export const servicePricesFor = (dept?: string) =>
  SERVICE_PRICES.map((g) => ({ ...g, items: g.items.filter((i) => !dept || !i.depts || i.depts.includes(dept)) }))
    .filter((g) => g.items.length);

/** The whole list in sentences, for the chatbot and the questions Google reads. */
export const servicePricesText = (): string =>
  SERVICE_PRICES.flatMap((g) => g.items.map((i) => `${i.what}: ${i.price}.`)).join(" ") + ` Delivery is offered up to ${MAX_DELIVERY_MILES} miles from the shop.`;
