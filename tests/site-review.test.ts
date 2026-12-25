/**
 * What the December 2026 site review added: the heading, key facts and copy on a
 * product page, the stock wording, the WhatsApp message, and the count of which
 * enquiries became orders.
 *
 * Run: npx tsx tests/site-review.test.ts
 */
import assert from "node:assert";
import { cleanText } from "../lib/clean-text.js";
import { productHeading } from "../lib/product-name.js";
import { shownFaq } from "../lib/geo-faq.js";
import { keyFactsOf } from "../lib/key-specs.js";
import { productCopy, type SpecRow } from "../lib/product-copy.js";
import { availabilityLabel, availabilityShort, STOCK_CHOICES, waHref, waStockHref } from "../lib/format.js";
import { AVAILABILITY } from "../lib/admin-product.js";
import { SERVICE_AMOUNTS, SERVICE_PRICES, servicePricesText, UPSTAIRS_LIMIT } from "../lib/service-prices.js";
import { extrasOf, servicesFor } from "../lib/order/services.js";
import { isContactTap, tapsComparable } from "../lib/marketing/taps.js";
import { kpis } from "../lib/marketing/engine.js";
import { health } from "../lib/marketing/health.js";
import { liveSnapshot } from "../lib/marketing/live.js";
import { effectsBrief, priceEffects } from "../lib/price-watch/effects.js";
import { ordersBySource, possibleCodes, readHandEnquiry } from "../lib/leads.js";
import { telemetry } from "../lib/marketing/telemetry.js";
import { DEFAULT_SLIDES } from "../lib/homepage.js";

let n = 0; const ok = (c: boolean, m: string): void => { assert.ok(c, m); console.log("  ✓", m); n++; };
const same = (got: unknown, want: unknown, m: string): void => { assert.deepStrictEqual(got, want, m); console.log("  ✓", m); n++; };

// ---- supplier text
{
  same(cleanText("&amp;lt;p&amp;gt;Discover the Beko&lt;br/&gt;range&lt;/p&gt;"), "Discover the Beko range", "text: tags escaped once or twice are removed, not shown");
  same(cleanText("hyperFresh &lt;0°C&gt; drawer"), "hyperFresh <0°C> drawer", "text: a name in angle brackets is not a tag");
  same(cleanText("90cm â€¢ box design, CafÃ©"), "90cm • box design, Café", "text: garbled characters are repaired");
  same([cleanText(null), cleanText(undefined)], ["", ""], "text: nothing in, nothing out");
  same(cleanText("Quiet &#128164; &#55296;&#9999999;mode"), "Quiet 💤 mode", "text: a numbered character is shown, and half of one is dropped rather than breaking the WhatsApp link");
}

// ---- the heading
{
  const bosch = { title: "Series 4 Washing machine, front loader 9 kg max. 1400 rpm", brand: "Bosch", productCode: "WAN28255GB" };
  same(productHeading(bosch), "Bosch Series 4 WAN28255GB 9 kg Washing Machine", "heading: worded as the review asked");
  same(productHeading({ title: "Series 2 Free-standing fridge-freezer with freezer at bottom 182.4 x 55 cm White", brand: "Bosch", productCode: "KGN27NWEAG" }),
    "Bosch Series 2 KGN27NWEAG Free-standing fridge-freezer 182.4 x 55 cm White", "heading: a fridge-freezer's leaves out where the freezer is, which the photo shows");
  same(productHeading({ title: "Samsung DV80TA020TE 8kg Heat Pump Tumble Dryer", brand: "Samsung", productCode: "DV80TA020TEEU" }),
    "Samsung DV80TA020TEEU 8kg Heat Pump Tumble Dryer", "heading: a clipped model number is completed, not repeated");
  same(productHeading({ title: "", brand: "Beko", productCode: "B1" }), "Beko B1 appliance", "heading: a product with no title still has a name");
  const beko = productHeading({ title: "Beko BM3WT3841W 8kg Washing Machine", brand: "Beko", productCode: "BM3WT3841W" });
  same(beko.match(/BM3WT3841W/g)?.length, 1, "heading: the model number appears once");
}

// ---- the figures under it
{
  const machine = (specifications: SpecRow[], more: object = {}) => ({ title: "Washing machine", category: "Laundry", subcategory: "Washing Machines", specifications, ...more });
  const size: SpecRow[] = [{ label: "Dimensions height (mm)", value: "845" }, { label: "Dimensions width (mm)", value: "598" }, { label: "Dimensions depth (mm)", value: "590" }];
  const full = keyFactsOf(machine([{ label: "Load capacity", value: "9.0" }, { label: "Maximum spin speed", value: "1400 rpm" }, ...size]));
  same(full.facts, [{ label: "Load", value: "9 kg" }, { label: "Spin speed", value: "1400 rpm" }], "facts: load and spin speed are read from the table");
  same(full.size, [{ label: "Height", value: "845 mm" }, { label: "Width", value: "598 mm" }, { label: "Depth", value: "590 mm" }], "facts: each dimension is labelled");
  same(keyFactsOf(machine([{ label: "Noise Level (Spin) db", value: "70" }])).facts, [], "facts: spin noise is not spin speed");
  same(keyFactsOf(machine([], { title: "Washer dryer 9/5 kg max. 1400 rpm", subcategory: "Washer Dryers" })).facts,
    [{ label: "Wash load", value: "9 kg" }, { label: "Dry load", value: "5 kg" }, { label: "Spin speed", value: "1400 rpm" }], "facts: a washer dryer's two loads are read from its title");
  const sizeOf = (values: string[], subcategory: string) => keyFactsOf(machine(size.map((s, i) => ({ ...s, value: values[i] })), { subcategory, category: "Cooking" })).size.length;
  same([sizeOf(["520", "590", "51"], "Hobs"), sizeOf(["51", "590", "520"], "Hobs"), sizeOf(["60", "598", "500"], "Cooker Hoods")], [0, 3, 0],
    "facts: a size that cannot be right is left out, and so is every hood's");
  same(keyFactsOf(machine([{ label: "Dimensions of the packed product", value: "880 x 640 x 660" }])).size, [], "facts: the box is not the appliance");
  same(keyFactsOf(machine([], { specifications: null })), { facts: [], size: [] }, "facts: no table, no figures");
}

// ---- the description
{
  const product = { title: "Series 4 Washing machine", brand: "Bosch", productCode: "WAN28255GB" };
  const copy = (descriptionText: string, specifications: SpecRow[] = []) => productCopy({ ...product, descriptionText, specifications });
  // The import stopped at 200 characters, wherever that fell.
  const cutOff = (s: string): string => `${s} ${"It suits the load you have chosen and the time you want it to take, so that ".repeat(3)}`.slice(0, 200);
  const point = "Washes up to 65% faster at the touch of a button, without losing any of its washing performance.";
  const moved = copy("", [{ label: "SpeedPerfect", value: cutOff(point) }, { label: "VarioDrum: gentle washing", value: cutOff("Clothes used to be damaged in the wash.") }, { label: "Colour", value: "White" }]);
  same(moved.features[0], { title: "SpeedPerfect", text: point }, "copy: text cut off mid-sentence ends at its last whole one");
  same(moved.features[1], { title: "VarioDrum: gentle washing", text: "" }, "copy: when only an opening line survives, the feature's name says it alone");
  same(moved.rows, [{ label: "Colour", value: "White" }], "copy: selling points leave the table; plain figures stay");
  // Stored at the 200-character limit, but shorter once its double spaces are gone.
  const spaced = copy("", [{ label: "Washes up to 65%  faster  at the touch of a button when you are in a hurry and nee", value: cutOff(point.replaceAll(" ", "  ")) }]);
  same(spaced.features, [{ title: "", text: point }], "copy: a cut text is still known as cut after its spaces are tidied");
  const loose = "Keeps  food  fresh  for  longer.  ".repeat(8).slice(0, 250); // the feed's limit for a description
  same(copy(loose).intro, [Array(7).fill("Keeps food fresh for longer.").join(" ")], "copy: and so is a cut description");
  // Two makers' texts stop at 160 characters, and a whole list of features can be just as long.
  const lead = "Make light work of the washing with this quiet and reliable nine kilogram machine.";
  same(copy(`${lead} It has a programme for every kind of fabric you own, and a drum that is gentle on all of them`.slice(0, 160)).intro, [lead], "copy: a description cut at the shorter limit ends at its last whole sentence");
  const list = "60 cm, 5 zone, New touchSlider control, Home Connect, Favourite Button, cookConnect system, Intelligent hood automatic, 17 Power levels, Front bevel, 7.4kW";
  same([list.length, copy(list).intro], [155, [list]], "copy: a whole list of the same length is not mistaken for a cut one");
  same(copy("Bosch WAN28255GB Series 4 Washing machine").intro, [], "copy: a description that only repeats the heading is not shown");
  same(copy("A quiet machine for a busy home. Buy now with free and fast delivery.").intro, ["A quiet machine for a busy home."], "copy: another shop's delivery promise is left out");
  same(copy("").intro, [], "copy: no description, no paragraph");
}

// ---- answers written before the basket
{
  const answer = (a: string) => ({ q: "How do I order this oven?", a });
  const dated = [
    "You can't buy online, so call 0208 864 5763 or visit our shop.", "Call or visit to confirm stock, as we don’t take online orders.", "There is no online checkout for this model, so please call us.",
    "There is no online basket or checkout, so please call the shop.", "Online ordering is not available, so please call the shop or visit.", "We do not sell through the website; please call the shop instead.",
    "You cannot order online, so please call the shop.",
  ].map(answer);
  const current = [
    "Send an order request from the basket; there is no online payment.", "Add it to your basket on the website and order with no online payment.", "Yes, you can order it online and we confirm the date with you.",
    "It has no Wi-Fi, so you cannot control it online or from a phone.", "No, it need not be online: every programme runs from the front panel.",
    "Yes, order it on our website: no online payment is taken, and the shop confirms the price.", "You do not pay online when you order; the shop confirms stock first.",
    "There is no online checkout: send an order request from the website basket.", "It has no handle on the door. You can order it online and choose a date.",
  ].map(answer);
  // A page has three to five answers.
  same(dated.map((old) => shownFaq([old, ...current.slice(0, 3)]).length), dated.map(() => 3), "buyer answers: one that turns online orders away is left out, now that there is a basket");
  same(current.map((x) => shownFaq([x, ...current.slice(0, 2)])[0]), current, "buyer answers: how to order now, and what works without the internet, stay");
  same([shownFaq(dated.slice(0, 3)), shownFaq(null)], [[], []], "buyer answers: none left, or none written, shows no section");
}

// ---- whose stock it is
{
  ok(/our shop/i.test(availabilityLabel("in_shop")) && /supplier/i.test(availabilityLabel("in_stock")) && /supplier/i.test(availabilityLabel("limited")) && !/supplier|shop/i.test(availabilityShort("call_to_confirm")),
    "stock: the shop's own, the supplier's, and unchecked stock read differently");
  ok(/supplier/i.test(availabilityShort("limited")) && /supplier/i.test(availabilityShort("in_stock")), "stock: the short label on a card names the supplier too");
  ok(STOCK_CHOICES.every(([value]) => AVAILABILITY.includes(value)), "stock: every choice in the admin can be saved");
}

// ---- WhatsApp, with the model in the message
{
  const message = (href: string): string => new URL(href).searchParams.get("text") ?? "";
  const fitted = waStockHref("Bosch WAN28255GB", true), plain = waStockHref("Bosch kettle TWK3P423GB", false);
  ok(fitted.startsWith(`${waHref()}?text=`) && /check stock and give me a fitted price for the Bosch WAN28255GB\./.test(message(fitted)) && /My postcode:/.test(message(fitted)) && /Stairs, lift or parking/.test(message(fitted)),
    "WhatsApp: asks for stock and a fitted price for the model, with the postcode and access details");
  ok(/TWK3P423GB/.test(message(plain)) && !/fitted|Stairs/.test(message(plain)), "WhatsApp: something nobody fits only asks for stock and price");
  ok(possibleCodes(message(fitted)).includes("WAN28255GB"), "WhatsApp: the message names its own product when the shop pastes it in");
  ok(possibleCodes("have you got wan28255gb?").includes("WAN28255GB") && possibleCodes("hi, any news").every((w) => w.length >= 5), "WhatsApp: a code typed in small letters is found; short words are not tried");
  ok(possibleCodes("Rating plate says WAN28255GB/12").includes("WAN28255GB"), "WhatsApp: a code copied from the rating plate is found without its /12");
}

// ---- delivery and fitting
{
  const upstairs = servicesFor({ category: "Laundry", subcategory: "Washing Machines", title: "Washing machine" } as never).find((s) => s.id === "upstairs");
  const listed = SERVICE_PRICES.flatMap((g) => g.items).find((i) => /upstairs/i.test(i.what));
  ok([upstairs?.label, listed?.what, servicePricesText()].every((t) => t?.includes(UPSTAIRS_LIMIT)), "delivery: how far up the stairs is worded the same everywhere");
  ok(listed?.price === `£${SERVICE_AMOUNTS.upstairs}` && upstairs?.price === SERVICE_AMOUNTS.upstairs, "delivery: the price list and the product page charge the same");
  const extras = (subcategory: string): string => extrasOf(servicesFor({ subcategory, title: "" }));
  same(["Freestanding Washing Machines", "Televisions", "Kettles"].map(extras), ["Delivery, fitting and recycling", "Delivery and fitting", "Delivery"], "delivery: recycling is only named where the shop takes the old one away");
  ok(DEFAULT_SLIDES.filter((s) => s.brand).every((s) => !/deliver|fitted|install/i.test(s.sub)), "homepage: the brand slides don't repeat the delivery and fitting message");
}

// ---- from a tap to an order
{
  same(["call_click", "whatsapp_click", "page_view", ""].map(isContactTap), [true, true, false, false], "taps: a call and a WhatsApp both count as getting in touch");
  same(ordersBySource([
    { source: "whatsapp", status: "won" }, { source: "whatsapp", status: "contacted" }, { source: "whatsapp", status: "closed" }, { source: "basket", status: "new" },
  ]), [{ source: "whatsapp", label: "WhatsApp", enquiries: 3, orders: 2 }, { source: "basket", label: "Basket", enquiries: 1, orders: 0 }], "orders: counted for each way of getting in touch");
  const typed = { source: "whatsapp", name: " Jo ", phone: "07700 900123", message: "Price for WAN28255GB?" };
  same(readHandEnquiry(typed), { ok: true, enquiry: { source: "whatsapp", name: "Jo", phone: "07700 900123", message: "Price for WAN28255GB?" } }, "enquiry: what the shop typed is kept, trimmed");
  const problem = (o: unknown): string => { const r = readHandEnquiry(o); return r.ok ? "" : r.error; };
  same([problem({ ...typed, source: "basket" }), problem({ ...typed, name: "  " }), problem({ ...typed, message: 5 }), problem(null)],
    ["Choose WhatsApp or phone.", "Add the customer's name.", "Add what they asked for.", "Choose WhatsApp or phone."], "enquiry: each missing part is named");
}

// ---- the report, against a stand-in database
{
  const now = new Date(), at = { createdAt: now };
  const event = (type: string, productSlug = "", more: object = {}) => ({ type, path: "/", productSlug, postcode: "", source: "", referrer: "", landing: false, ...at, ...more });
  const views = (slug: string) => Array.from({ length: 5 }, () => event("page_view", slug));
  const rows = (r: unknown[]) => ({ findMany: async () => r, findFirst: async () => ({ createdAt: new Date(now.getTime() - 1000) }) });
  const enquiry = (source: string, status: string, quotedPrice: number | null) => ({ source, status, quotedPrice, order: null, adSource: "", productCode: "", ...at });
  const db = {
    trackedEvent: rows([...views("asked"), ...views("ignored"), event("whatsapp_click", "asked"), event("call_click")]),
    enquiry: rows([enquiry("whatsapp", "won", 449), enquiry("contact", "won", 100)]), adsCampaignDay: rows([]), product: rows([]),
  };
  const t = await telemetry(db, 7);
  const channels = t.byChannel.reduce((sum, c) => ({ sales: sum.sales + c.sales, whatsapp: sum.whatsapp + c.whatsapp }), { sales: 0, whatsapp: 0 });
  same([t.byHand, channels.sales, t.total.sales, t.total.salesValue], [{ enquiries: 1, sales: 1, salesValue: 449 }, 1, 2, 549], "report: a sale the shop typed in counts, but credits no channel");
  same([channels.whatsapp, t.total.calls, t.series.at(-1)?.calls], [1, 1, 2], "report: calls and WhatsApp are split, and added together by day");
  same(t.funnel.neverAsked.map((p) => p.slug), ["ignored"], "report: a product asked about on WhatsApp is not listed as never asked about");
}

// ---- WhatsApp taps are only counted from this release on
{
  const DAY = 86_400_000, now = Date.now(), ago = (days: number): Date => new Date(now - days * DAY);
  same([tapsComparable(null, ago(14)), tapsComparable(ago(20), ago(14)), tapsComparable(ago(3), ago(14))], [true, true, false], "comparison: only fair when WhatsApp was counted for all of it");
  const tap = (type: string, days: number) => ({ type, productSlug: "machine", source: "", createdAt: ago(days) });
  const stub = (events: ReturnType<typeof tap>[], firstTap: Date) => {
    const none = { findMany: async () => [], findFirst: async () => null };
    return {
      adsCampaignDay: none, enquiry: none,
      trackedEvent: { findMany: async () => events, findFirst: async () => ({ createdAt: firstTap }) },
      product: { findMany: async () => [{ id: "p1", productCode: "M1", slug: "machine", title: "Machine", brand: "Bosch" }] },
      adminAuditLog: { ...none, findMany: async () => [{ entityId: "p1", createdAt: ago(5), previousValue: { priceNow: 500 }, newValue: { priceNow: 450 } }] },
    };
  };
  // Steady interest: calls before the release, WhatsApp as well after it.
  const events = [...[6, 7, 8, 9, 10, 11].map((d) => tap("page_view", d)), tap("call_click", 8), ...[4, 3, 2, 1].map((d) => tap("page_view", d)), ...[4, 3, 2, 1].map((d) => tap("whatsapp_click", d))];
  const tapsKpi = async (firstTap: Date) => (await kpis(stub(events, firstTap))).items.find((k) => k.label === "Call and WhatsApp taps");
  same([(await tapsKpi(ago(4)))?.now, (await tapsKpi(ago(4)))?.before, (await tapsKpi(ago(60)))?.before], [4, NaN, 1], "dashboard: no rise is shown against a week that didn't count WhatsApp");
  const verdict = async (firstTap: Date) => (await priceEffects(stub(events, firstTap))).rows[0].verdict;
  same([await verdict(ago(4)), await verdict(ago(60))], ["same", "more"], "price changes: one made around the release isn't credited with the new counting");
  const none = async () => null;
  const quiet = { findMany: async () => [], findFirst: none, findUnique: none, count: async () => 0, groupBy: async () => [] };
  // 4 taps this week and 10 the week before, when those were calls alone or both kinds.
  const counted: Record<string, { now: number; before: number }> = { call_click: { now: 1, before: 4 }, whatsapp_click: { now: 3, before: 6 } };
  interface TapCount { where: { type: { in: string[] }; createdAt: { lt: Date } } }
  const calls = async (firstTap: Date) => (await health({
    adminAuditLog: quiet, priceObservation: quiet, adsSnapshot: quiet, googleConnection: quiet, enquiry: quiet, product: quiet, chatTurn: quiet, brand: quiet, category: quiet,
    trackedEvent: { ...quiet, findFirst: async () => ({ createdAt: firstTap }), count: async ({ where }: TapCount) => where.type.in.reduce((sum, type) => sum + counted[type][Date.now() - where.createdAt.lt.getTime() < DAY ? "now" : "before"], 0) },
  })).find((c) => /WhatsApp/.test(c.name));
  const early = await calls(ago(4)), later = await calls(ago(60));
  ok(early?.status === "ok" && !/week before|%/.test(early.detail) && later?.status === "warn" && /taps 4 this week vs 10 the week before/.test(later.detail), "dashboard: the health check raises no alarm, and claims no rise, until both weeks counted WhatsApp");
  // A call and a WhatsApp just now, and the same this time yesterday. (The page's other query is for searches.)
  const seen = [0, 1].flatMap((days) => ["call_click", "whatsapp_click"].map((type) => ({ ...tap(type, days), path: "/", referrer: "", landing: false, isLocal: null })));
  const live = async (firstTap: Date) => {
    const r = await liveSnapshot({ enquiry: quiet, product: quiet, trackedEvent: { findFirst: async () => ({ createdAt: firstTap }), findMany: async ({ where }: { where: { type?: string } }) => (where.type ? [] : seen) } });
    return [r.today.taps, r.hours.at(-1)?.taps, r.yesterday.taps];
  };
  same([await live(ago(0)), await live(ago(60))], [[2, 2, null], [2, 2, 2]], "live page: calls and WhatsApp are added up, and today isn't set against a yesterday that didn't count WhatsApp");
  const cuts = async (firstTap: Date) => effectsBrief(await priceEffects(stub(events, firstTap))).split("\n")[0];
  ok(/calls\/day not comparable yet/.test(await cuts(ago(4))) && /calls\/day [\d.]+→[\d.]+/.test(await cuts(ago(60))), "price changes: the summary says so too, rather than 0 calls before and after");
}

console.log(`\n${n} site review assertions passed`);
