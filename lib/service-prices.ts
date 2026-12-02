/**
 * Delivery, installation and disposal prices — Sachin's list (email, 30 Sept
 * 2026). One list: the Delivery & Services page shows it in full, the town
 * pages under their delivery / fitting / recycling cards, the town × department
 * pages the lines for that department. `depts` names the departments a line
 * applies to (LOCAL_DEPARTMENTS ids in lib/areas.ts); no `depts` = every one.
 */
/**
 * The same list as pounds, for the basket (lib/order/services.ts). The text
 * prices below are built from these, so a price is changed in ONE place.
 */
export const SERVICE_AMOUNTS = {
  freestanding: 40, delivery: 20, upstairs: 30, dryer: 25, cold: 35,
  integrated: 120, singleOven: 95, doubleOven: 115, electricHob: 115, gasFrom: 150,
  disposal: 30, disposalCold: 35,
} as const;
const pounds = (id: keyof typeof SERVICE_AMOUNTS) => `£${SERVICE_AMOUNTS[id]}`;
/** Delivery is free to this many miles, charged beyond it, and not offered past the maximum (Sachin, 3 Dec 2026: 8 miles). */
export const FREE_DELIVERY_MILES = 3;
export const MAX_DELIVERY_MILES = 8;

export type ServicePrice = { what: string; price: string; depts?: string[] };

export const SERVICE_PRICES: { heading: string; items: ServicePrice[] }[] = [
  { heading: "Delivery & installation", items: [
    { what: "Ground-floor installation of a freestanding washing machine or dishwasher, with free local delivery up to 3 miles from HA4 0QP", price: pounds("freestanding"), depts: ["laundry", "dishwashers"] },
    { what: "Delivery more than 3 miles from HA4 0QP", price: pounds("delivery") },
    { what: "Upstairs delivery, up to 2 flights of stairs", price: pounds("upstairs") },
    { what: "Tumble dryer set-up", price: pounds("dryer"), depts: ["laundry"] },
    { what: "Fridge or freezer set-up", price: pounds("cold"), depts: ["refrigeration"] },
  ] },
  { heading: "Integrated & built-in", items: [
    { what: "Integrated washing machine, dishwasher, dryer, fridge freezer, fridge or freezer", price: pounds("integrated"), depts: ["laundry", "dishwashers", "refrigeration"] },
    { what: "Built-in single oven", price: pounds("singleOven"), depts: ["cooking"] },
    { what: "Built-in or built-under double oven", price: pounds("doubleOven"), depts: ["cooking"] },
    { what: "Built-in electric hob", price: pounds("electricHob"), depts: ["cooking"] },
    { what: "Gas appliances", price: `from ${pounds("gasFrom")}`, depts: ["cooking"] },
    { what: "American fridge freezers", price: "Call to discuss", depts: ["refrigeration"] },
  ] },
  { heading: "Taking the old one away", items: [
    { what: "Disposal of your old appliance, and the packaging taken away from the new one", price: pounds("disposal"), depts: ["laundry", "dishwashers", "cooking"] },
    { what: "Disposal of an old fridge or freezer", price: pounds("disposalCold"), depts: ["refrigeration"] },
  ] },
];

/** The list, or just the lines for one department. */
export const servicePricesFor = (dept?: string) =>
  SERVICE_PRICES.map((g) => ({ ...g, items: g.items.filter((i) => !dept || !i.depts || i.depts.includes(dept)) }))
    .filter((g) => g.items.length);
