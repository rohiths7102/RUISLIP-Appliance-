import assert from "node:assert";
import { gbp, availabilityLabel, telHref, waChatHref } from "../lib/format.js";
import { slugOf, poaNamesFrom, shownPriceWhere } from "../lib/select.js";
import { quotesPrice } from "../lib/hidden-price-sweep.js";
import { isPoaProduct } from "../lib/poa.js";
import { productDoc, buildDocuments, faqDocs } from "../lib/rag/documents.js";
import { retrieve } from "../lib/rag/retriever.js";
import { buildSystemPrompt, factsBlock, sourcesFor, plainReply } from "../lib/chat/prompt.js";
import * as seed from "../lib/data.js";
import { evaluateGuards } from "../lib/price-watch/guards.js";
import { changeBudget } from "../lib/price-watch/auto-apply.js";
import { parsePriceList } from "../lib/price-list.js";
import { NoSearchConsoleAccess, searchConsoleSite } from "../lib/search-console.js";
import { INDEXNOW_KEY, indexNow } from "../lib/indexnow.js";
import { classify, euronicsDepartment } from "../scripts/catalog/taxonomy.mjs";
import { oldAddressTarget } from "../lib/old-urls.js";
import { isBestSeller } from "../lib/best-sellers.js";
import { autoApplySource } from "../lib/price-watch/auto-apply.js";
import { readMakerPrice } from "../lib/maker-price.js";
import { syncPricewire, parseListSite, readPagePrice, pageUrlFor, checkSite, checkPassed, brandsForSite } from "../lib/price-watch/pricewire.js";
import { ruislipType } from "../scripts/catalog/ruislip-types.js";
import { compareWindows, verdictOf } from "../lib/price-watch/effects.js";
import { faqOk, parseFaq, faqJsonLd } from "../lib/geo-faq.js";
import { dropped, EMAIL_RE, alertEmail } from "../lib/price-alerts.js";
import { toHomepage, liveOffers, DEFAULT_OFFERS, HomepageError } from "../lib/homepage.js";
import { pickPage } from "../lib/offer-ai.js";
import { readFileSync } from "node:fs";
import { zipSync } from "fflate";
import { firstAndLast, promoteScore, visitorKind, seoOpportunity, labelFor } from "../lib/price-watch/market";
import { seoTextOk } from "../lib/seo-auto";
import { inDepartment, parseCategory } from "../lib/chat/shortlist.js";
import { servicesFor } from "../lib/order/services.js";
import { cleanPostcode, deliveryFor, checkDelivery } from "../lib/order/postcode.js";
import { cleanLines, leadValue, priceLines, snapshotOf } from "../lib/order/quote.js";
import { readCustomer, readJson, sameOrigin } from "../lib/order/request.js";
import { customerEmail, sendOrderAlerts, shopEmail, shopWhatsApp } from "../lib/order/alerts.js";
import { SERVICE_PRICES } from "../lib/service-prices.js";
import { providerOrder } from "../lib/chat/groq";

let n = 0; const ok = (c: boolean, m: string) => { assert.ok(c, m); console.log("  ✓", m); n++; };

// format helpers
ok(gbp(279.99) === "£279.99", "gbp formats currency");
// A missing price must never render as £0 / blank — it has to send them to the phone.
ok(/call/i.test(gbp(null)) && !/0/.test(gbp(null)), "gbp(null) is phone-first, never a number");
ok(availabilityLabel("call_to_confirm").toLowerCase().includes("call to confirm"), "availability label is phone-first");
ok(["in_stock", "limited", "awaiting_stock", "call_to_confirm", "unavailable", "unknown"]
  .every((a) => /call/i.test(availabilityLabel(a as any))), "every availability state still tells them to call");
ok(telHref("0208 864 5763") === "tel:02088645763", "telHref strips non-digits");
// slug
ok(slugOf({ newSlug: "/products/foo-bar" } as any) === "foo-bar", "slugOf strips prefix");
// call-for-price: category names and brand names share one set
const poaSet = poaNamesFrom([{ name: "Hobs", priceOnApplication: false }], [{ name: "Siemens", priceOnApplication: true }, { name: "Bosch", priceOnApplication: false }]);
ok(poaSet.has("Siemens") && !poaSet.has("Bosch"), "a flagged brand joins the call-for-price set; an unflagged one does not");
ok(isPoaProduct(poaSet, { category: "Hobs", subcategory: "", brand: "Siemens" }), "a Siemens product is call-for-price by brand alone");
ok(!isPoaProduct(poaSet, { category: "Hobs", subcategory: "", brand: "Bosch" }), "a Bosch hob keeps its price");
{
  const poa = new Set(["Accessories & Spare Parts", "Siemens"]);
  ok(isPoaProduct(poa, { category: "Accessories & Spare Parts", subcategory: "Hob Accessories", brand: "Smeg" })
    && !isPoaProduct(poa, { category: "Accessories & Spare Parts", subcategory: "Hob Accessories", brand: "Miele", pricewire: true })
    && isPoaProduct(poa, { category: "Accessories & Spare Parts", subcategory: "Hob Accessories", brand: "Miele" })
    && isPoaProduct(poa, { category: "Cooking", subcategory: "Hobs", brand: "Siemens", pricewire: true }),
    "call for price: a Pricewire price shows in a call-for-price category; other accessories stay hidden; a call-for-price brand still hides");
}
{
  const none = new Set<string>();
  ok(isPoaProduct(none, { category: "Small Appliances", subcategory: "Toasters", brand: "Bosch", pricewire: true })
    && isPoaProduct(none, { category: "Small Appliances", subcategory: "Kettles", brand: "Neff" })
    && !isPoaProduct(none, { category: "Small Appliances", subcategory: "Toasters", brand: "Ninja" })
    && !isPoaProduct(none, { category: "Laundry", subcategory: "Integrated Washing Machines", brand: "Bosch", pricewire: true }),
    "Bosch and Neff small appliances are call for price even when Pricewire priced them; other brands and Bosch laundry keep prices");
}
{
  const none = new Set<string>();
  ok(isPoaProduct(none, { category: "Accessories & Spare Parts", subcategory: "Spare Parts", brand: "Neff", pricewire: true })
    && isPoaProduct(none, { category: "Accessories & Spare Parts", subcategory: "Hood Filters & Accessories", brand: "Bosch", pricewire: true })
    && isPoaProduct(none, { category: "Floorcare", subcategory: "Cordless Vacuums", brand: "Bosch", pricewire: true })
    && isPoaProduct(none, { category: "Coffee Machines", subcategory: "Tassimo & Pod Machines", brand: "Bosch", pricewire: true })
    && !isPoaProduct(none, { category: "Cooking", subcategory: "Ovens", brand: "Neff", pricewire: true })
    && !isPoaProduct(none, { category: "Floorcare", subcategory: "Cordless Vacuums", brand: "Shark" }),
    "Bosch and Neff parts, accessories, vacuums and coffee machines are call for price even when Pricewire priced them; their ovens and other brands' vacuums keep prices");
}
{
  const none: any = shownPriceWhere([]), some: any = shownPriceWhere(new Set(["Siemens"]));
  ok(none.NOT.some((w: any) => w.brand === "Bosch" && w.category === "Floorcare") && !("OR" in none)
    && some.NOT.some((w: any) => w.brand?.in?.[0] === "Siemens") && some.NOT.some((w: any) => w.brand === "Neff" && w.subcategory === "Spare Parts") && Array.isArray(some.OR),
    "feed filter: the Bosch and Neff pairs are excluded even when nothing is flagged; flagged names add the brand and category rules");
}
ok(quotesPrice("The filter is £24.90 today.", 24.9) && quotesPrice("Price: £1,024.9", 1024.9) && quotesPrice("£ 53.2", 53.2)
  && !quotesPrice("I can do £22 for you.", 24.9) && !quotesPrice("Call us for a price.", 24.9) && !quotesPrice("£124.90", 24.9),
  "hidden-price sweep: a draft quoting the withheld price is caught; the owner's own figure or no figure is not");
ok(poaNamesFrom([], []).has("Siemens"), "with no brand information at all, Siemens stays masked");
ok(!poaNamesFrom([], [{ name: "Siemens", priceOnApplication: false }]).has("Siemens"), "the owner unticking Siemens wins over the fallback");
// rag documents
const pd = productDoc(seed.products[0]);
ok(pd.content.includes(seed.products[0].productCode), "productDoc includes product code");
// Take a product that HAS a published price: the seed leads with a call-for-price
// accessory whose price is deliberately scrubbed, so products[0] proves nothing here.
const priced = seed.products.find((p) => p.priceNow != null)!;
ok(/£/.test(productDoc(priced).content), "productDoc includes price when one is published");
// The other half of the owner's rule: a withheld price must never reach the bot.
ok(!/£/.test(productDoc(priced, { omitPrice: true }).content), "productDoc omits price for call-for-price products");
const docs = buildDocuments(seed as any);
// A brand the owner sells call-for-price reaches the bot with no number attached
// (data/brands.json flags Siemens; the seed still holds its prices, so this is not vacuous).
const siemensCodes = new Set(seed.products.filter((p) => p.brand === "Siemens").map((p) => p.productCode));
ok(seed.products.some((p) => p.brand === "Siemens" && p.priceNow != null), "seed still carries Siemens prices to mask");
const siemensDocs = docs.filter((d) => d.sourceType === "product" && siemensCodes.has(d.sourceId));
ok(siemensDocs.length > 0 && siemensDocs.every((d) => !/£\d/.test(d.content)), "Siemens product docs carry no price for the chatbot");
ok(docs.length > seed.products.length, "buildDocuments adds category/brand/business/faq docs");
ok(faqDocs(seed.business).some((f) => /call/i.test(f.content) && f.content.includes(seed.business.phone)), "how-to-buy FAQ is phone-first");
// retriever
const rdocs = docs as any;
ok(retrieve("WAN28258GB", rdocs, 5)[0]?.doc.metadata?.productCode === "WAN28258GB", "retrieve: exact product code ranks first");
ok(retrieve("opening hours", rdocs, 5).slice(0, 3).some((h: any) => h.doc.sourceId === "hours"), "retrieve: opening hours");
ok(retrieve("do you deliver", rdocs, 5).slice(0, 3).some((h: any) => h.doc.sourceId === "delivery"), "retrieve: delivery (prefix match)");
// chat prompt
const sp = buildSystemPrompt(seed.business);
ok(/never/i.test(sp) && sp.includes(seed.business.phone), "system prompt: no-fabrication + phone");
// chat facts and links (lib/chat/prompt.ts)
const fact = { code: "WAN28258GB", name: "Bosch Serie 4 washing machine", brand: "Bosch", department: "Washing Machines", price: 499, was: null, saving: null,
  callForPrice: false, availability: "", warranty: "", url: "/products/bosch-wan28258gb", specs: "", about: "", why: "exact code match" };
const found: any = { products: [fact], codes: [], range: null, knowledge: [], understood: {}, searched: true };
ok(factsBlock(found).includes("£499.00") && factsBlock(found).includes("WAN28258GB"), "facts carry the live price, to the penny, and the code");
ok(!/£/.test(factsBlock({ ...found, products: [{ ...fact, price: null, callForPrice: true }] })), "a call-for-price product reaches the model with no number");
ok(/closest listed codes: WGG254Z1GB/i.test(factsBlock({ ...found, codes: [{ asked: "WGG254Z0GB", status: "near", codes: ["WGG254Z1GB"] }] })), "an unlisted code is said so, with the nearest listed code");
ok(sourcesFor("Bosch Serie 4 — WAN28258GB — £499.00", found)[0]?.url === "/products/bosch-wan28258gb", "links: the product the reply named");
ok(sourcesFor("Hello, what are you looking for?", found).length === 0, "links: none when the reply names no product");
ok(plainReply(found, "0208 864 5763").includes("WAN28258GB — £499.00"), "the plain fallback reply is the facts");

// ---- catalogue integrity ----------------------------------------------------
// These lock in the properties the build script guarantees. If a future re-scrape
// breaks one, it should fail here rather than on the shop floor.
const all = seed.products as any[];
ok(all.length > 1500, `catalogue is fully loaded (${all.length} products)`);
ok(new Set(all.map((p) => p.id)).size === all.length, "every product slug is unique");
ok(all.every((p) => p.productCode), "every product has a product code to quote on the phone");
ok(all.every((p) => p.category && p.subcategory), "every product is filed under a category and subcategory");
ok(all.every((p) => p.priceNow === null || p.priceNow > 0), "no product has a zero or negative price");

// The same BSH part number ships under both the Bosch and Neff feeds; both twins
// must land in the same leaf or the catalogue contradicts itself.
const byCode = new Map<string, Set<string>>();
for (const p of all) {
  const k = p.productCode.toUpperCase();
  if (!byCode.has(k)) byCode.set(k, new Set());
  byCode.get(k)!.add(p.subcategory);
}
const divergent = [...byCode.entries()].filter(([, s]) => s.size > 1);
ok(divergent.length === 0, `cross-feed twins agree on category (${byCode.size} codes checked)`);

// No cart, ever.
ok(!all.some((p) => /add to basket|checkout|buy now/i.test(p.title)), "no checkout language in the catalogue");

// ---- price sync: Euronics is the member price --------------------------------
// A line Euronics sells follows Euronics, cost on file or not; any other source
// still needs a cost floor; the scraper sanity check still holds a wild move.
const guard = (sourceId: string, current: number, proposed: number) => evaluateGuards({
  proposal: { productId: "p", currentPrice: current, proposedPrice: proposed, sourceId, sourceKind: "authorised", sourceAllowsAutoApply: true,
    observation: { price: proposed, deliveryCost: null, inStock: true, includesVat: true, matchConfidence: 1, status: "ok", sourceUrl: "https://www.euronics.co.uk/x", observedAt: new Date() } },
  product: { costPrice: null, floorPrice: null, category: "Washing Machines", subcategory: "Washing Machines", isPoa: false },
});
ok(guard("euronics", 449, 529).blocking.length === 0, "a Euronics price applies to a line with no cost on file");
ok(guard("cih", 449, 529).blocking.includes("no_floor_data"), "any other source still needs a cost floor");
ok(guard("euronics", 449, 1049).blocking.includes("implausible_move"), "a move over 50% still waits for a person");
ok(changeBudget(3000) === 750 && changeBudget(200) === 100 && changeBudget(3000, 40) === 40, "the change budget is a quarter of the run, never under 100, lowered only on request");

// ---- the Euronics price list upload (lib/price-list.ts) ------------------------
// Columns found by header, not position: here they are shuffled, a decoy sheet
// comes first, and "Current"/"Previous" B2C columns sit beside the real one.
const sst = ["EAN", "Previous B2C Price", "Model Number", "B2B Price", "B2C Agency Price", "Current B2C Price", "Future B2C Agency Price",
  "Future B2C Agency Price Start Date", "Stock type (central or agency)", "ABC-123", "AGENCY", "XYZ9", "CENTRAL"];
const si = sst.map((s) => `<si><t>${s}</t></si>`).join("");
const cell = (ref: string, v: string | number) => (typeof v === "number" ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="s"><v>${sst.indexOf(v)}</v></c>`);
const sheetXml = (rows: (string | number | null)[][]) => `<worksheet><sheetData>${rows.map((r, i) =>
  `<row r="${i + 1}">${r.map((v, j) => (v === null ? "" : cell(`${String.fromCharCode(65 + j)}${i + 1}`, v))).join("")}</row>`).join("")}</sheetData></worksheet>`;
const enc = (s: string) => new TextEncoder().encode(s);
const book = zipSync({
  "xl/workbook.xml": enc(`<workbook><sheets><sheet name="Yday" sheetId="1" r:id="rId1"/><sheet name="Full Data" sheetId="2" r:id="rId2"/></sheets></workbook>`),
  "xl/_rels/workbook.xml.rels": enc(`<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>`),
  "xl/sharedStrings.xml": enc(`<sst>${si}</sst>`),
  "xl/worksheets/sheet1.xml": enc(sheetXml([["Model Number", "B2C Agency Price"], ["ABC-123", 1]])),
  "xl/worksheets/sheet2.xml": enc(sheetXml([
    ["EAN", "Previous B2C Price", "Model Number", "B2B Price", "B2C Agency Price", "Current B2C Price", "Future B2C Agency Price", "Future B2C Agency Price Start Date", "Stock type (central or agency)"],
    [5012345678900, 529, "ABC-123", 300, 499.99, null, 459.99, 46289, "AGENCY"],
    [null, null, "XYZ9", 180.5, null, null, null, null, "CENTRAL"],
  ])),
});
const listToday = parsePriceList("list.xlsx", book, 46289), listYesterday = parsePriceList("list.xlsx", book, 46288);
ok(listYesterday[0].model === "ABC-123" && listYesterday[0].price === 499.99, "price list: the B2C Agency Price column, found by its header on the Full Data tab");
ok(listToday[0].price === 459.99, "price list: a future B2C price takes over on its start date");
ok(listToday[0].ean === "5012345678900" && listToday[0].stockType === "AGENCY" && listToday[0].b2b === 300, "price list: EAN, stock type and trade price read");
ok(listToday[1].model === "XYZ9" && listToday[1].price === null && listToday[1].b2b === 180.5, "price list: a central line with no B2C price stays unpriced");
const csv = parsePriceList("list.csv", enc(`﻿"Model Number","Customer Price"\r\n"AB 12-3","£1,299.00"\r\nQ9,249\r\n`));
ok(csv.length === 2 && csv[0].model === "AB 12-3" && csv[0].price === 1299 && csv[1].price === 249, "price list: a CSV with quoted £1,299.00 prices");
let threw = false; try { parsePriceList("list.csv", enc("Name,Colour\nFridge,White\n")); } catch { threw = true; }
ok(threw, "price list: a file without model and price columns is refused, not guessed at");
// ---- WhatsApp reply (Sales & Leads)
ok(waChatHref("07906 592250", "Hi there") === "https://wa.me/447906592250?text=Hi%20there", "WhatsApp: a UK mobile becomes 447…, message typed in");
ok(waChatHref("+44 7906 592250", "x").startsWith("https://wa.me/447906592250?") && waChatHref("0044 7906 592250", "x").startsWith("https://wa.me/447906592250?"), "WhatsApp: +44 and 0044 forms too");

// ---- Search Console property: whichever of the shop's the connected account can see
process.env.NEXT_PUBLIC_SITE_URL = "https://www.kitchen-appliances.co.uk";
const realFetch = globalThis.fetch;
const sitesAre = (entries: [string, string][]) => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ siteEntry: entries.map(([siteUrl, permissionLevel]) => ({ siteUrl, permissionLevel })) }))) as any;
};
const gscDb = { googleConnection: { findUnique: async () => ({ email: "shop@example.com" }) } };
sitesAre([["https://www.kitchen-appliances.co.uk/", "siteOwner"], ["sc-domain:other-shop.co.uk", "siteOwner"]]);
ok((await searchConsoleSite(gscDb, "t1")) === "https://www.kitchen-appliances.co.uk/", "Search Console: the https://www property when that's all the account sees");
sitesAre([["https://www.kitchen-appliances.co.uk/", "siteFullUser"], ["sc-domain:kitchen-appliances.co.uk", "siteRestrictedUser"]]);
ok((await searchConsoleSite(gscDb, "t2")) === "sc-domain:kitchen-appliances.co.uk", "Search Console: the Domain property first when it can see both");
sitesAre([["sc-domain:kitchen-appliances.co.uk", "siteUnverifiedUser"], ["sc-domain:other-shop.co.uk", "siteOwner"]]);
const denied = await searchConsoleSite(gscDb, "t3").then(() => null, (e) => e);
ok(denied instanceof NoSearchConsoleAccess && denied.who === "shop@example.com" && /can't see kitchen-appliances\.co\.uk/.test(denied.message) && /other-shop/.test(denied.message),
  "Search Console: an unverified or unrelated property is refused, naming the account and what it can see");
ok((await searchConsoleSite(gscDb, null)) === null, "Search Console: not connected is null, not an error");
// ---- IndexNow (Bing): what Bing checks against the key file in public/
let sent: any = null;
globalThis.fetch = (async (_u: any, init: any) => { sent = JSON.parse(init.body); return new Response("", { status: 200 }); }) as any;
const nSent = await indexNow(Array.from({ length: 10_050 }, (_, i) => `https://www.kitchen-appliances.co.uk/products/p${i}`));
ok(nSent === 10_000 && sent.urlList.length === 10_000 && sent.host === "www.kitchen-appliances.co.uk" && sent.keyLocation === `https://www.kitchen-appliances.co.uk/${INDEXNOW_KEY}.txt`,
  "IndexNow: www host, key file on the same host, at most 10,000 pages a call");
ok(readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8").trim() === INDEXNOW_KEY, "IndexNow: the key file in public/ holds the key");
globalThis.fetch = realFetch;

// ---- catalogue classifier: where a new Euronics import is filed
const leafOf = (title: string) => classify({ name: title, description: title, source: "euronics", key: "t" }).leaf;
ok(leafOf("Sharp YC-MA262AE-B Classic Microwave Oven, 26L, Combi with Air Fryer - Black") === "microwaves"
  && leafOf("Russell Hobbs RHMAF2508B 25 Litres Combination Air Fryer Microwave - Black") === "microwaves",
  "classifier: a combination microwave with an air fryer is a microwave");
ok(leafOf("Ninja AF160UK Air Fryer Max - Grey") === "air-fryers-multi-cookers", "classifier: a plain air fryer is still an air fryer");
ok(euronicsDepartment("https://www.euronics.co.uk/catalogue/cooking/hobs/gas-hobs/hoover-hvg6k3b-60cm-gas-hob-black/p/HVRHVG6K3B") === "Cooking"
  && euronicsDepartment("https://www.euronics.co.uk/catalogue/refrigeration/larder-fridges/x/p/LBHURPD365I") === "Refrigeration",
  "Euronics department: read from the page URL");
ok(euronicsDepartment("https://www.euronics.co.uk/catalogue/cooking/cookware-and-bakeware/x/p/NINC10024UK") === ""
  && euronicsDepartment("https://www.euronics.co.uk/p/HOTSA2540HWH") === ""
  && euronicsDepartment("https://www.euronics.co.uk/catalogue/small-appliances/air-fryers/x/p/NINAF160UK") === "",
  "Euronics department: no verdict for cookware, a bare /p/ link or small appliances");

// ---- old-site addresses Google still sends people to
const oldCat = {
  products: [{ productCode: "KGN392LDFG", brand: "Bosch", newSlug: "/products/bosch-kgn392ldfg" }, { productCode: "Z5102X1", brand: "Neff", newSlug: "/products/neff-z5102x1" }],
  categories: ["washing-machines", "cooker-hoods", "vacuum-cleaners", "dishwashers", "integrated-dishwashers", "tv-audio"].map((id) => ({ id })),
  brands: [{ slug: "indesit" }],
};
ok(oldAddressTarget("/bosch-kgn392ldfg-60cm-7030-fridge-freezer---inox/p-7261", oldCat) === "/products/bosch-kgn392ldfg", "old address: the model code in it finds the product");
ok(oldAddressTarget("/indesit-7kg-1200-spin-washing-machine---white---a-energy-rated/p-4710", oldCat) === "/categories/washing-machines", "old address: no code, so the product type's department");
ok(oldAddressTarget("/cooking/cooker-hoods", oldCat) === "/categories/cooker-hoods" && oldAddressTarget("/dishwashing", oldCat) === "/categories/dishwashers",
  "old address: old department pages, plurals and renamed departments included");
ok(oldAddressTarget("/indesit-something-unnamed/p-99999", oldCat) === "/brands/indesit", "old address: only a brand left, so the brand page");
ok(oldAddressTarget("/zenith-integrated-dishwasher---a-energy-rated/p-4561", oldCat) === "/categories/integrated-dishwashers",
  "old address: a known mapping to a product no longer on the site falls through instead of sending anyone to a 404");
ok(oldAddressTarget("/wp-login.php", oldCat) === null && oldAddressTarget("/random-page", oldCat) === null && oldAddressTarget("/_shops/c/currys_28.htm", oldCat) === null,
  "old address: anything that names nothing stays a 404");

// ---- Pricewire prices reach the products that follow that site only
ok(isBestSeller("KIN96NSE0G") && isBestSeller("kin96nse0g") && !isBestSeller("KIN96NSEOG") && !isBestSeller("KGN39VLEBG"),
  "best sellers: listed codes only, case-insensitive, typos not accepted");
{
  const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000);
  // Reads newest first, as the query orders them.
  const read = (productId: string, price: number | null, d = 0) => ({ id: `o-${productId}-${d}`, productId, sourceId: "manufacturer-rrp", price, deliveryCost: null, inStock: price !== null, includesVat: true, sourceUrl: "https://www.bosch-home.co.uk/x", matchConfidence: 1, status: price === null ? "no_offer" : "ok", observedAt: daysAgo(d) });
  const product = (id: string, productCode: string, priceNow: number | null) => ({ id, productCode, title: productCode, brand: "Bosch", category: "Laundry", subcategory: "Washing Machines", priceNow, priceWas: null, saving: null, costPrice: null, floorPrice: null, agencyStock: false, adminOverrideFields: ["priceNow"] });
  const run = async (products: any[], reads: any[], opts: { follows?: string[]; approvedBy?: string; allowAutoApply?: boolean } = {}) => {
    const writes: { id: string; data: any }[] = [];
    const follows = opts.follows ?? products.map((p) => p.id);
    const fake: any = {
      priceSource: { findUnique: async () => ({ id: "manufacturer-rrp", label: "Manufacturer RRP", kind: "authorised", enabled: true, allowAutoApply: opts.allowAutoApply ?? true, priceIncludesVat: true }), update: async () => ({}) },
      priceSite: { findMany: async () => [] },
      brandPriceItem: { findMany: async ({ where }: any) => (where.siteId === "manufacturer-rrp" ? follows.map((productId) => ({ productId })) : []) },
      priceObservation: { findMany: async ({ where }: any) => (where.sourceId === "cih" ? [] : reads) },
      product: { findMany: async () => products, update: async ({ where, data }: any) => { writes.push({ id: where.id, data }); return {}; } },
      category: { findMany: async () => [] }, brand: { findMany: async () => [] },
      adminAuditLog: { create: async () => ({}) },
    };
    return { outcome: await autoApplySource(fake, { sourceId: "manufacturer-rrp", approvedBy: opts.approvedBy }), writes };
  };
  const a = await run([product("best", "WAN28259GB", 479), product("other", "WGG254Z1XX", null)], [read("best", 499), read("other", 649)], { follows: ["best"] });
  ok(a.outcome.considered === 1 && a.writes.length === 1 && a.writes[0].id === "best" && a.writes[0].data.priceNow === 499,
    "maker price: a product following the maker takes its price with no cost on file; one following Ruislip Appliances is never touched by a maker read");
  const b = await run([product("best", "WAN28259GB", 479)], [read("best", null), read("best", null, 1)]);
  ok(!b.writes.length && b.outcome.refused.maker_not_selling === 1,
    "maker price: the maker's shop not selling a best seller keeps Sachin's price and holds the row");
  const c = await run([product("best", "KIN96NSE0G", null)], [read("best", 899), read("best", 889, 1)]);
  const d = await run([product("best", "KIN96NSE0G", null)], [read("best", 899)]);
  ok(!c.writes.length && c.outcome.refused.keeps_call === 1 && !d.writes.length && d.outcome.refused.keeps_call === 1,
    "maker price: unattended, a product showing Call stays Call however many maker reads agree (owner, 14 Nov 2026)");
  const many0 = Array.from({ length: 130 }, (_, i) => product(`q${i}`, `D${i}`, i < 10 ? 100 : null));
  const h = await run(many0, many0.map((p) => read(p.id, 110)));
  ok(!h.outcome.halted && h.writes.length === 10 && h.outcome.refused.keeps_call === 120,
    "maker price: unattended, Call products do not count toward the change budget, so the priced ones still update");
  const e = await run([product("x", "KIN96NSE0G", null)], [read("x", 899)], { approvedBy: "sachin@example.com", allowAutoApply: false });
  ok(e.writes.length === 1 && e.writes[0].data.priceNow === 899, "brand prices: a person's Apply gives a first price from one read, even with the source on manual");
  const many = Array.from({ length: 130 }, (_, i) => product(`p${i}`, `C${i}`, 100));
  const f = await run(many, many.map((p) => read(p.id, 110)));
  const g = await run(many, many.map((p) => read(p.id, 110)), { approvedBy: "sachin@example.com" });
  ok(f.outcome.halted && !f.writes.length && g.writes.length === 130, "brand prices: unattended, 130 changes out of 130 trip the budget; a person's Apply has none");
}

// ---- the makers' own pages: the three shapes Bosch and Neff print (30 Sept 2026)
{
  const ld = (offers: unknown, mpn = "KIN96NSE0G") => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org/", "@type": "Product", name: "Series 6 Built-in fridge-freezer", mpn, offers })}</script>`;
  const retailers = { "@type": "AggregateOffer", offerCount: 2, offers: [{ "@type": "Offer", seller: { name: "Currys" }, price: 749 }, { "@type": "Offer", seller: { name: "AO" } }] };
  const bsh = (price: number) => ({ "@type": "Offer", seller: { "@type": "Organization", name: "BSH" }, price, priceCurrency: "GBP", availability: "https://schema.org/InStock" });
  const main = (p: string) => `<style data-emotion="css t6">.css-t6{font-weight:bold}</style><div data-testid="price-main-price" class="css-t6">£${p} </div><div data-testid="product-price-info">VAT included</div>`;
  const sale = (now: string, was: string) => `<div data-testid="price-reduced-price" class="c"><style>.x{}</style><div style="width:max-content">£${now}</div><div data-testid="price-standard-discount-section"><span>Old price £${was}</span><div data-testid="price-strikethrough-price">£${was}</div></div></div>`;
  const inShop = readMakerPrice(ld([bsh(449), retailers]) + main("449.00") + main("449.00"), "KIN96NSE0G");
  ok(inShop.price === 449 && inShop.price !== null && inShop.inStock && inShop.from === "offer", "maker page: on sale in their shop, the BSH offer is the price");
  const unavailable = readMakerPrice(ld(retailers) + main("899.00") + main("899.00"), "KIN96NSE0G");
  ok(unavailable.price === 899 && unavailable.price !== null && !unavailable.inStock && unavailable.from === "screen",
    "maker page: 'currently unavailable' has no BSH offer, so the on-screen price is read — never a retailer's (Currys' £749)");
  ok(readMakerPrice(ld(retailers) + sale("399.00", "449.00") + sale("399.00", "449.00"), "KIN96NSE0G").price === 399, "maker page: on promotion the reduced price is read, never the struck-through 'Old price'");
  const gone = readMakerPrice(ld(retailers) + "<p>Product is no longer available</p>", "KIN96NSE0G");
  ok(gone.price === null && gone.reason === "discontinued", "maker page: a dropped model gives no price (and says why)");
  const clash = readMakerPrice(ld([bsh(449)]) + main("499.00"), "KIN96NSE0G");
  const twoBoxes = readMakerPrice(ld(retailers) + main("899.00") + main("949.00"), "KIN96NSE0G");
  ok(clash.price === null && clash.reason === "prices_disagree" && twoBoxes.price === null, "maker page: two different prices on one page means the page is not understood, and nothing is read");
  const other = readMakerPrice(ld([bsh(529)], "S153HKX06G") + main("529.00"), "S153HKX03G");
  ok(other.price === null && other.reason === "other_model", "maker page: a page about another model (e.g. a successor) is never read as this one");

}

// ---- Pricewire: price lists, product pages, the owner's sites (Oct 2026)
{
  const list = [
    "# Ruislip Appliances - full product list", "## Washing Machines",
    "- [Bosch WGG254Z1GB 10kg Washing Machine](https://www.ruislipappliances.com/products/WGG254Z1GB.md): £499.00, In stock",
    "- [SIEMENSIQ500 80cm Venting Hob ED851HQ26E](https://www.ruislipappliances.com/products/ED851HQ26E.md): £1,999.00, Special order",
    "- [Neff N70 Hob T99NEW1](https://www.ruislipappliances.com/products/T99NEW1.md): £649.00, Special order",
    "- [SMEG Warming Drawer CPR315X](https://www.ruislipappliances.com/products/CPR315X.md): £529.00, Special order",
    "## Graded stock (discounted)",
    "- [Bosch WAN28259GB](https://www.ruislipappliances.com/products/WAN28259GB.htm?GrID=1): graded £49.00 (new £479.00), Grade 1",
  ].join("\n");
  const parsed = parseListSite(list);
  ok(parsed.get("WGG254Z1GB")?.price === 499 && parsed.get("WGG254Z1GB")?.inStock === true && parsed.get("ED851HQ26E")?.price === 1999
    && parsed.get("ED851HQ26E")?.brand === "Siemens" && parsed.get("CPR315X")?.brand === null && !parsed.has("WAN28259GB")
    && parsed.get("WGG254Z1GB")?.url === "https://www.ruislipappliances.com/products/WGG254Z1GB.htm",
    "price list: price, stock and brand per model; ex-display graded units are never a model's price");

  const bsh = (mpn: string, price = 899) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", mpn, offers: { "@type": "Offer", seller: { name: "BSH" }, price, availability: "InStock" } })}</script>`;
  const shop = (sku: string, price: number) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: `Bosch ${sku} washer`, sku, offers: { "@type": "Offer", price: String(price), priceCurrency: "GBP", availability: "https://schema.org/InStock" } })}</script>`;
  ok(readPagePrice(shop("WGG254Z1GB", 499).replace('type="application/ld+json"', "type=application/ld+json"), "WGG254Z1GB", "https://www.ruislipappliances.com/products/WGG254Z1GB.htm").price === 499,
    "product page: an unquoted type=application/ld+json tag (ruislipappliances.com) is read too");
  ok(readPagePrice(bsh("WGG254Z1GB"), "WGG254Z1GB", "https://www.bosch-home.co.uk/en/product/WGG254Z1GB").price === 899
    && readPagePrice(shop("WGG254Z1GB", 479), "WGG254Z1GB", "https://www.markselectrical.co.uk/x").price === 479
    && readPagePrice(shop("WGG254Z1GB", 479), "WGG254Z1GB", "https://www.markselectrical.co.uk/x").inStock === true
    && readPagePrice(shop("WGG254ZXGB", 479), "WGG254Z1GB", "https://www.markselectrical.co.uk/x").price === null
    && readPagePrice("<p>hello</p>", "WGG254Z1GB", "https://www.markselectrical.co.uk/x").price === null,
    "product page: a maker page goes through the maker reader; any other site must name the model in its product data, else nothing is read");
  ok(pageUrlFor("https://www.bosch-home.co.uk/en/product/{code}", "WGG254Z1GB") === "https://www.bosch-home.co.uk/en/product/WGG254Z1GB"
    && pageUrlFor("https://www.bosch-home.co.uk/en/product/{code}", "X", "https://www.bosch-home.co.uk/en/product/a/b/X") === "https://www.bosch-home.co.uk/en/product/a/b/X"
    && pageUrlFor("https://www.bosch-home.co.uk/en/product/{code}", "X", "https://www.ruislipappliances.com/products/X.htm") === "https://www.bosch-home.co.uk/en/product/X",
    "product page address: the product's own page when it is on that site, else the site's address with the model number");

  const make = (feeds: any[], opts: { listOk?: boolean; sites?: any[]; bshPrice?: number } = {}) => {
    const items = new Map<string, any>(); const obs: any[] = [];
    const siteRows = new Map<string, any>([
      { id: "ruislip-appliances", name: "Ruislip Appliances", kind: "list", url: "https://list", enabled: true },
      { id: "bosch-home", name: "Bosch", kind: "page", url: "https://www.bosch-home.co.uk/en/product/{code}", enabled: true },
      { id: "neff-home", name: "Neff", kind: "page", url: "https://www.neff-home.com/uk/en/product/{code}", enabled: true },
      { id: "siemens-home", name: "Siemens", kind: "page", url: "https://www.siemens-home.bsh-group.com/uk/en/mkt-product/{code}", enabled: true },
      ...(opts.sites || []),
    ].map((s) => [s.id, { lastReadSummary: "", notInCatalogue: "[]", ...s }]));
    const feedRows = new Map<string, any>(feeds.map((f) => [f.brand, { fallbackSiteId: "", enabled: true, ...f }]));
    const products = [
      { id: "listed", brand: "Bosch", productCode: "WGG254Z1GB", sourceUrl: "https://www.bosch-home.co.uk/en/product/x/WGG254Z1GB" },
      { id: "unlisted", brand: "BOSCH", productCode: "KIN96NSE0G", sourceUrl: "https://www.ruislipappliances.com/products/KIN96NSE0G.htm" },
      { id: "sie", brand: "Siemens", productCode: "ED851HQ26E", sourceUrl: "" },
    ];
    const fetched: string[] = [];
    const db: any = {
      priceSource: { upsert: async () => ({}) },
      priceSite: { upsert: async () => ({}), findMany: async () => [...siteRows.values()], update: async ({ where, data }: any) => Object.assign(siteRows.get(where.id), data) },
      brandPriceFeed: { upsert: async () => ({}), findMany: async () => [...feedRows.values()], update: async ({ where, data }: any) => Object.assign(feedRows.get(where.brand), data) },
      product: { findMany: async ({ where }: any) => products.filter((p) => where.brand.in.includes(p.brand)) },
      brandPriceItem: {
        findMany: async () => [...items.values()],
        createMany: async ({ data }: any) => data.forEach((d: any) => items.set(d.productId, { siteId: "", readAt: null, ...d })),
        update: async ({ where, data }: any) => Object.assign(items.get(where.productId), data),
        updateMany: async ({ where, data }: any) => [...items.values()].filter((i) => where.brand.in.includes(i.brand)).forEach((i) => Object.assign(i, data)),
      },
      priceObservation: { createMany: async ({ data }: any) => obs.push(...data) },
      $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
    };
    const fetcher = async (url: string) => {
      fetched.push(url);
      if (url === "https://list") { if (opts.listOk === false) throw new Error("timed out"); return { html: list }; }
      if (url.startsWith("https://other/")) return { html: shop(url.split("/").pop()!, 450) };
      return { html: bsh(decodeURIComponent(url.split("/").pop()!), opts.bshPrice) };
    };
    return { db, items, obs, fetched, fetcher, feedRows, siteRows };
  };
  const RA = { siteId: "ruislip-appliances" };

  const r = make([{ brand: "Bosch", ...RA, fallbackSiteId: "bosch-home" }, { brand: "Neff", ...RA, fallbackSiteId: "neff-home" }, { brand: "Siemens", ...RA }]);
  const t = await syncPricewire(r.db, { fetcher: r.fetcher });
  const ob = (id: string, src: string) => r.obs.find((o) => o.productId === id && o.sourceId === src);
  ok(r.items.get("listed").siteId === "ruislip-appliances" && r.items.get("listed").price === 499 && ob("listed", "ruislip-appliances")?.price === 499 && ob("listed", "bosch-home")?.price === 899
    && r.items.get("unlisted").siteId === "bosch-home" && r.items.get("unlisted").price === 899 && ob("unlisted", "bosch-home")?.price === 899
    && r.fetched.includes("https://www.bosch-home.co.uk/en/product/KIN96NSE0G") && r.items.get("sie").price === 1999 && r.items.get("sie").siteId === "ruislip-appliances",
    "Pricewire: a listed model follows the list site when it is cheaper; one it doesn't list is read from the backup site at its address");
  ok(t.brands.Bosch.priced === 2 && t.brands.Bosch.bySite["ruislip-appliances"] === 1 && t.brands.Bosch.bySite["bosch-home"] === 1 && t.sites["ruislip-appliances"].priced === 2,
    "Pricewire: the run says how many each brand got from each site");
  const missing = JSON.parse(r.siteRows.get("ruislip-appliances").notInCatalogue);
  ok(missing.length === 1 && missing[0].code === "T99NEW1" && missing[0].brand === "Neff",
    "Pricewire: models in a list that we don't have are kept per site, our brands only");

  const cheap = make([{ brand: "Bosch", ...RA, fallbackSiteId: "bosch-home" }], { bshPrice: 399 });
  await syncPricewire(cheap.db, { fetcher: cheap.fetcher });
  ok(cheap.items.get("listed").siteId === "bosch-home" && cheap.items.get("listed").price === 399,
    "Pricewire: when the backup site is cheaper than the main one, the product follows the backup (the lower price)");
  const notDue = await syncPricewire(cheap.db, { fetcher: async (url: string) => { if (url === "https://list") return { html: list }; throw new Error("must not be read"); } });
  ok(cheap.items.get("listed").siteId === "bosch-home" && cheap.items.get("listed").price === 399 && notDue.brands.Bosch.scheduled >= 1,
    "Pricewire: a product following the cheaper backup keeps it on nights the backup page isn't due, no flip back");

  const m = make([{ brand: "Bosch", siteId: "bosch-home" }]);
  await syncPricewire(m.db, { fetcher: m.fetcher });
  ok(m.items.get("listed").siteId === "bosch-home" && m.items.get("listed").price === 899 && m.fetched.includes("https://www.bosch-home.co.uk/en/product/x/WGG254Z1GB")
    && !m.fetched.includes("https://list") && !m.items.has("sie"),
    "Pricewire: a brand on a page site reads every model's page (its own page first), never a list it doesn't use; other brands untouched");

  const own = make([{ brand: "Bosch", siteId: "other-shop" }], { sites: [{ id: "other-shop", name: "Other shop", kind: "page", url: "https://other/{code}", enabled: true }] });
  await syncPricewire(own.db, { fetcher: own.fetcher });
  ok(own.items.get("listed").siteId === "other-shop" && own.items.get("listed").price === 450 && own.obs.some((o) => o.sourceId === "other-shop" && o.price === 450),
    "Pricewire: a site the owner added works like a built-in one, under its own price source");

  const srch = make([{ brand: "Bosch", siteId: "srch" }], { sites: [{ id: "srch", name: "Search shop", kind: "search", url: "https://other/search/{q}", enabled: true }] });
  const ts = await syncPricewire(srch.db, { fetcher: srch.fetcher });
  ok(srch.items.get("listed").siteId === "srch" && srch.items.get("listed").price === 450 && ts.brands.Bosch.found >= 1,
    "Pricewire: a search site finds each product with its own search and prices it the same night");

  const down = make([{ brand: "Bosch", ...RA, fallbackSiteId: "bosch-home" }], { listOk: false });
  await syncPricewire(down.db, { fetcher: down.fetcher });
  Object.assign(down.items.get("listed"), { siteId: "ruislip-appliances", price: 499 });
  const t2 = await syncPricewire(down.db, { fetcher: down.fetcher });
  ok(t2.sites["ruislip-appliances"].error && down.items.get("listed").siteId === "ruislip-appliances" && down.items.get("listed").price === 499
    && !down.obs.some((o) => o.productId === "listed" && o.sourceId === "bosch-home"),
    "Pricewire: with a list unreadable, its products keep their mapping; nothing flips to the backup for a night");

  const late = make([{ brand: "Bosch", siteId: "bosch-home" }]);
  const t3 = await syncPricewire(late.db, { fetcher: late.fetcher, deadlineMs: -1 });
  ok(t3.brands.Bosch.left === 2 && t3.sites["bosch-home"] === undefined, "Pricewire: pages not started by the deadline are counted for the next run, not dropped");

  const off = make([{ brand: "Bosch", ...RA }]);
  await syncPricewire(off.db, { fetcher: off.fetcher });
  off.feedRows.get("Bosch").enabled = false;
  await syncPricewire(off.db, { fetcher: off.fetcher });
  ok([...off.items.values()].every((i) => i.siteId === ""), "Pricewire: a brand switched off follows no site, so nothing is applied to it");

  const blocked = make([{ brand: "Bosch", siteId: "bosch-home" }]);
  await syncPricewire(blocked.db, { fetcher: blocked.fetcher });
  ok([...blocked.items.values()].every((i) => i.nextCheckAt && new Date(i.nextCheckAt).getTime() > Date.now()),
    "Pricewire scheduling: every page read gets a next-check date");
  const early = await syncPricewire(blocked.db, { fetcher: async (url: string) => { blocked.fetched.push(url); throw new Error("must not be read"); } });
  ok(early.brands.Bosch.scheduled === 2 && early.brands.Bosch.unread === 0 && blocked.items.get("listed").price === 899,
    "Pricewire scheduling: a page that isn't due yet isn't read again, and the product keeps its price");
  for (const i of blocked.items.values()) i.nextCheckAt = null; // the next day
  const t4 = await syncPricewire(blocked.db, { fetcher: async (url: string) => { blocked.fetched.push(url); throw new Error("That website blocked us"); } });
  ok(t4.brands.Bosch.unread === 2 && blocked.items.get("listed").siteId === "bosch-home" && blocked.items.get("listed").price === 899
    && blocked.obs.filter((o) => o.productId === "listed" && o.status === "parse_failed").length === 1,
    "Pricewire: a page that could not be read (blocked, slow) keeps the product's last mapping, and the failed read is on record");

  const wall = make([{ brand: "Bosch", siteId: "bosch-home" }]);
  const manyBosch = Array.from({ length: 40 }, (_, i) => ({ id: `b${i}`, brand: "Bosch", productCode: `WAN${i}`, sourceUrl: "" }));
  wall.db.product.findMany = async () => manyBosch;
  let hits = 0;
  const t5 = await syncPricewire(wall.db, { fetcher: async () => { hits++; throw new Error("blocked"); }, concurrency: 1 });
  ok(hits === 10 && t5.brands.Bosch.unread === 10 && t5.brands.Bosch.left === 30 && /blocking/.test(t5.sites["bosch-home"].error),
    "Pricewire: a site that fails 10 pages in a row is left alone for the rest of the run; the rest wait for tomorrow");

  const siteOff = make([{ brand: "Bosch", ...RA, fallbackSiteId: "bosch-home" }]);
  siteOff.siteRows.get("bosch-home").enabled = false;
  await syncPricewire(siteOff.db, { fetcher: siteOff.fetcher });
  ok(siteOff.items.get("unlisted").siteId === "" && !siteOff.fetched.some((u) => u.includes("bosch-home")),
    "Pricewire: a site switched off is never read, even as a backup");
}

// ---- Pricewire site checks: only a site that reads a brand correctly can price it
{
  const page = (sku: string, price: number) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: sku, sku, offers: { "@type": "Offer", price } })}</script>`;
  const ours = [
    ["A1", 500], ["A2", 400], ["A3", 300], ["A4", 800], ["A5", 1000], ["A6", 250],
  ].map(([code, priceNow]) => ({ id: code, productCode: code, sourceUrl: "", priceNow, brandPriceItem: null }));
  const make = () => {
    const saved: any[] = [];
    const db: any = {
      priceSite: { findUnique: async () => ({ id: "shop", kind: "page", url: "https://shop.example/{code}" }) },
      product: { findMany: async () => ours },
      priceSiteCheck: { upsert: async ({ create }: any) => { saved.push(create); }, findUnique: async () => saved.at(-1) ? { ...saved.at(-1), checkedAt: new Date() } : null },
    };
    return { db, saved };
  };
  const good = make();
  const r1 = await checkSite(good.db, "shop", "Bosch", async (url) => { const c = url.split("/").pop()!; return { html: page(c, ours.find((o) => o.productCode === c)!.priceNow * 0.9) }; });
  ok(r1.passed && r1.lines.filter((l) => l.status === "correct").length === 5 && await checkPassed(good.db, "shop", "Bosch"),
    "site check: a site reading 5 models within 35% of our price passes and can then be picked");
  const off = make();
  const r2 = await checkSite(off.db, "shop", "Bosch", async (url) => { const c = url.split("/").pop()!; return { html: page(c, c === "A1" || c === "A2" ? 9 : ours.find((o) => o.productCode === c)!.priceNow) }; });
  ok(!r2.passed && r2.lines.some((l) => l.status === "wrong_price") && !(await checkPassed(off.db, "shop", "Bosch")),
    "site check: two prices way off (a misreading site, £9 for a £500 model) fail the check");
  const wall = make();
  let tries = 0;
  const r3 = await checkSite(wall.db, "shop", "Bosch", async () => { tries++; throw new Error("blocked"); });
  ok(!r3.passed && tries === 5 && /blocking/.test(r3.summary), "site check: a site that won't answer stops after 5 pages and fails, saying it may be blocking us");
  const other = make();
  const r4 = await checkSite(other.db, "shop", "Bosch", async () => ({ html: page("ZZ999", 450) }));
  ok(!r4.passed && r4.lines.every((l) => l.status === "wrong_model"), "site check: pages about other models never count as correct");
}

ok(brandsForSite("siemens-home").join() === "Siemens" && brandsForSite("bosch-home").join() === "Bosch" && brandsForSite("ruislip-appliances").length === 3 && brandsForSite("my-new-shop").length === 3,
  "site brands: a maker's own site is for its own brand only; a shop (Ruislip, any added site) for all three");
{
  let threw = "";
  try { await checkSite({ priceSite: { findUnique: async () => ({ id: "siemens-home", name: "Siemens", kind: "page", url: "x/{code}" }) } } as any, "siemens-home", "Bosch"); } catch (e: any) { threw = e.message; }
  ok(/only sells Siemens/.test(threw), "site check: checking Siemens' own site for Bosch is refused, not run");
}

// ---- Ruislip import: the type comes from their section, words only choose within it
ok(ruislipType("Hobs", "Hobs (Built-In)", "iQ700 80cm FlexInduction Hob - TFT TouchControl") === "hobs"
  && ruislipType("Venting Hobs", "Venting Hobs (Built-In)", "IQ500 80cm Venting Hob") === "venting-hobs"
  && ruislipType("Hoods", "Hoods", "73cm, 3 speeds + intensive, LED lights. Optional recirculation kit") === "cooker-hoods"
  && ruislipType("Hoods", "Hoods", "Clean Air Plus recirculation filter kit") === "cooker-hood-accessories"
  && ruislipType("Refrigeration", "Refrigeration (Built-In)", "N50 Integrated Fridge Freezer 177x54 70/30") === "integrated-fridge-freezers"
  && ruislipType("Dishwashers", "Dishwashers (Built-In)", "N50 45cm slimline fully integrated") === "integrated-slimline-dishwashers"
  && ruislipType("Coffee Machines", "Coffee Machines", "Tassimo Hot Drinks Machine") === "tassimo"
  && ruislipType("Other Products", "", "Something") === null,
  "Ruislip import: hobs stay hobs whatever their spec words, hoods that mention a kit stay hoods, and an unknown section is not guessed");

// ---- homepage offers (Admin → Homepage → Offers)
{
  const o = (p: object) => ({ id: "x", enabled: true, href: "/brands/liebherr", alt: "Liebherr offer", wide: "/promo/a.png", mobile: "", bg: "#003058", start: "", end: "", ...p });
  ok(toHomepage(null).offers.length === DEFAULT_OFFERS.length && toHomepage({ offers: [] }).offers.length === 0,
    "offers: never saved = the strip as it was; saved empty = no strip");
  const live = liveOffers(toHomepage({ offers: [o({ id: "a" }), o({ id: "b", end: "2026-10-11" }), o({ id: "c", start: "2026-10-13" }), o({ id: "d", enabled: false })] }).offers, "2026-10-12");
  ok(live.map((x) => x.id).join() === "a", "offers: an ended, a not-yet-started and a hidden offer stay off the homepage");
  const refused = (raw: object) => { try { toHomepage({ offers: [o(raw)] }, true); return false; } catch (e) { return e instanceof HomepageError; } };
  ok(refused({ wide: "" }) && refused({ href: "javascript:alert(1)" }) && refused({ href: "//evil.example" }) && refused({ alt: " " }) && refused({ start: "2026-11-02", end: "2026-11-01" }),
    "offers: a save without a picture, a page or a description, or with a page that isn't ours/https, or ending before it starts is refused");
  const pages = [{ href: "/products", label: "All appliances" }, { href: "/brands/schonhaus", label: "Schönhaus" }, { href: "/brands/liebherr", label: "Liebherr" }, { href: "/categories/fridge-freezers", label: "Fridge Freezers" }];
  ok(pickPage("/brands/liebherr", "", pages) === "/brands/liebherr" && pickPage("/brands/made-up", "SCHONHAUS beautifully at home", pages) === "/brands/schonhaus"
    && pickPage("", "half price fridge freezers this week", pages) === "/categories/fridge-freezers" && pickPage("", "black friday", pages) === "/products",
    "offer AI: only our own pages — an invented page falls back to a brand/department named in the banner, else the whole range");
}

// Pricewire mapping: robots.txt, point-and-click prices, finding a product with a site's search, the schedule.
{
  const M = await import("../lib/price-watch/pricewire-map.js");
  const { readPagePrice } = await import("../lib/price-watch/pricewire.js");
  const rules = M.parseRobots("User-agent: *\nDisallow: /search\nAllow: /search/products\n\nUser-agent: OtherBot\nDisallow: /");
  ok(!M.robotsAllowsPath(rules, "/search?q=x") && M.robotsAllowsPath(rules, "/search/products/x") && M.robotsAllowsPath(rules, "/p/wgg"),
    "robots.txt: our group's rules are obeyed, the longest rule wins, another bot's block doesn't apply to us");

  const shop = `<html><body><h1>Bosch Series 6 WGG24409GB washing machine</h1><span class="was-price">£549.00</span>
    <div class="price-box"><span class="price now">£ 449.00</span></div><span class="delivery-cost">£30.00</span><span>£5</span></body></html>`;
  const cands = M.priceCandidates(shop);
  const now = cands.find((c) => c.selector === "span.price.now");
  ok(!!now && now.price === 449 && cands.some((c) => c.price === 549) && !cands.some((c) => c.selector === "span"),
    "point and click: every element showing a £ price is offered with a selector to pick; a bare tag that can't be found again isn't");
  const raPage = `<div class="pm">Crampton &amp; Moore: <span class="text-nowrap">£429</span></div><h2>£<span id="productprice" data-price="399.00">399.00</span></h2><span class="count">12.50</span>`;
  const ra = M.priceCandidates(raPage);
  ok(ra[0]?.selector === "span#productprice" && ra[0].price === 399 && ra.some((c) => c.price === 429) && !ra.some((c) => c.price === 12.5),
    "point and click: a bare 399.00 in a price element (the £ printed outside it) is found and listed first; a stray number isn't");
  ok(M.readBySelector(raPage, "span#productprice") === 399, "point and click: the learned location reads a bare price or its data-price");
  ok(M.readBySelector(shop, "span.price.now") === 449 && M.readBySelector(shop.replace("price now", "cost"), "span.price.now") === null,
    "point and click: the learned location reads the price, and finds nothing once the layout changes");
  ok(readPagePrice(shop, "WGG24409GB", "https://shop.example/p", "span.price.now").price === 449 && readPagePrice(shop, "WAN28258GB", "https://shop.example/p", "span.price.now").price === null,
    "point and click: the learned location is used only on a page that names the model");

  const ld = (o: object) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "Fridge", sku: "KGN39VWEAG", ...o })}</script>`;
  const rich = readPagePrice(ld({ offers: { "@type": "Offer", price: 599, availability: "https://schema.org/OutOfStock",
    priceSpecification: [{ "@type": "UnitPriceSpecification", priceType: "https://schema.org/StrikethroughPrice", price: 699 }], shippingDetails: { shippingRate: { value: 25 } } } }), "KGN39VWEAG", "https://shop.example/p");
  ok(rich.price === 599 && (rich as any).wasPrice === 699 && (rich as any).deliveryCost === 25 && (rich as any).inStock === false,
    "more than the price: was price, delivery cost and stock come with the price");
  const variants = { offers: [{ "@type": "Offer", sku: "KGN39VWEAG-BK", price: 649 }, { "@type": "Offer", sku: "KGN39VWEAG", price: 599 }] };
  const clash = { offers: [{ "@type": "Offer", sku: "KGN39VWEAG-BK", price: 649 }, { "@type": "Offer", sku: "KGN39VWEAG-WH", price: 599 }] };
  ok(readPagePrice(ld(variants), "KGN39VWEAG", "https://shop.example/p").price === 599 && (readPagePrice(ld(clash), "KGN39VWEAG", "https://shop.example/p") as any).status === "prices_disagree",
    "variants: the offer for this model's own code is taken; differently priced variants with no exact one give no price");

  const p = { code: "WGG24409GB", gtin: "4242005321234", title: "Bosch Series 6 9kg Washing Machine", brand: "Bosch" };
  ok(M.scorePage(ld({ sku: "WGG24409GB" }), p).matchedBy === "code" && M.scorePage(`<script type="application/ld+json">{"@type":"Product","gtin13":"4242005321234"}</script>`, p).matchedBy === "ean"
    && M.scorePage(shop, p).matchedBy === "code_on_page" && M.scorePage("<h1>Bosch Series 6 9kg Washing Machine White</h1>", p).status === undefined && M.scorePage("<h1>Bosch Series 6 9kg Washing Machine White</h1>", p).confidence === 0.6
    && M.scorePage("<h1>Hotpoint dryer</h1>", p).confidence === 0,
    "matching: model code or EAN in the data is certain, the code in the text nearly so, a matching title only needs a look");
  const results = `<a href="/cart">Cart</a><a href="/p/bosch-wgg24409gb">Bosch WGG24409GB</a><a href="/p/other">Hotpoint thing</a><a href="https://elsewhere.com/p/WGG24409GB">x</a>`;
  ok(M.searchResultLinks(results, "https://shop.example/search?q=WGG24409GB", p).join() === "https://shop.example/p/bosch-wgg24409gb",
    "matching: only the shop's own product links are followed from its search, never carts or other sites");
  const pages: Record<string, string> = {
    "https://shop.example/robots.txt": "User-agent: *\nDisallow: /admin",
    "https://shop.example/search?q=WGG24409GB": results,
    "https://shop.example/p/bosch-wgg24409gb": ld({ sku: "WGG24409GB", offers: { "@type": "Offer", price: 449 } }),
  };
  const fake = async (url: string) => { if (!(url in pages)) throw new Error("404"); return { html: pages[url] }; };
  const d = await M.discover("https://shop.example/search?q={q}", p, fake);
  ok(d.found && d.url === "https://shop.example/p/bosch-wgg24409gb" && d.status === "auto", "matching: the site's search finds the product page and it is followed automatically");
  const blockedSite = await M.discover("https://blocked.example/search?q={q}", p, async (url: string) => ({ html: url.endsWith("robots.txt") ? "User-agent: *\nDisallow: /" : "" }));
  ok(!blockedSite.found && /robots/.test(blockedSite.reason), "matching: a site whose robots.txt says no is not searched");

  const t0 = new Date("2026-11-06T05:00:00Z");
  const days = (d: Date) => Math.round((d.getTime() - t0.getTime()) / 86_400_000);
  ok(days(M.nextCheckAt(t0, { changed: true, priced: true, priceChanges: 1, lastChangeAt: t0 })) === 1
    && days(M.nextCheckAt(t0, { changed: false, priced: true, priceChanges: 0, lastChangeAt: null })) === 3
    && days(M.nextCheckAt(t0, { changed: false, priced: false, priceChanges: 0, lastChangeAt: null })) === 7,
    "scheduling: a price that just moved is read tomorrow, a steady one in 3 days, a model the site doesn't price in a week");
}

// Pricing rules: what our price should be from the other sources'.
{
  const R = await import("../lib/price-watch/pricing-rules.js");
  const base = R.checkRule({ name: "Bosch beat by £5", strategy: "beat_lowest", amount: 5, brand: "Bosch" }) as any;
  const src = (sourceId: string, price: number) => ({ sourceId, source: sourceId, price, at: "2026-11-06" });
  const s = [src("ruislip-appliances", 454), src("euronics", 469), src("bosch-home", 499)];
  const t1 = R.targetPrice(base, { ours: 469, sources: s, costExVat: null, floor: null });
  ok(t1.price === 448.99 && /lowest ruislip-appliances £454\.00 − £5\.00/.test(t1.reason), "rules: £5 under the lowest source, ending .99, with the reason in numbers");
  ok(R.targetPrice({ ...base, amount: 10, amountUnit: "pct", rounding: "00" }, { ours: 469, sources: s, costExVat: null, floor: null }).price === 408,
    "rules: a percentage discount and whole-pound rounding");
  const floored = R.targetPrice(base, { ours: 469, sources: s, costExVat: 380, floor: null });
  ok(floored.price === null && /cost \+ margin \(£501\.99\) is above the maker's price £499\.00/.test(floored.reason),
    "rules: when cost + margin is above the maker's price, the rule holds back rather than sell below cost");
  const floor2 = R.targetPrice({ ...base, capAtMaker: false }, { ours: 449, sources: s, costExVat: 350, floor: null });
  ok(floor2.price === 462.99 && /held at the floor £462\.99/.test(floor2.reason), "rules: a price under cost + 10% is raised to the floor, rounded up to .99");
  const capped = R.targetPrice({ ...base, strategy: "match_source", sourceIds: "euronics" }, { ours: 480, sources: [src("euronics", 529), src("bosch-home", 499)], costExVat: null, floor: null });
  ok(capped.price === 499 && /capped at the maker/.test(capped.reason), "rules: never above the maker's own price");
  ok(R.targetPrice(base, { ours: 600, sources: s, costExVat: null, floor: null }).price === null && (R.targetPrice(base, { ours: 600, sources: s, costExVat: null, floor: null }) as any).flag === "too_big"
    && R.targetPrice(base, { ours: 448.99, sources: s, costExVat: null, floor: null }).price === null
    && R.targetPrice({ ...base, strategy: "match_lowest" }, { ours: 454, sources: s, costExVat: null, floor: null }).price === null && R.targetPrice(base, { ours: 400, sources: [], costExVat: null, floor: null }).price === null,
    "rules: a move over the limit is held; an unchanged price, a move under £1 (just the .99 ending) or no source gives nothing");
  ok(R.targetPrice({ ...base, amount: 1 }, { ours: 20, sources: [src("x", 18.4)], costExVat: null, floor: null }).price === 17.4,
    "rules: prices under £50 keep their exact pence — no .99 rounding on accessories");
  ok(R.ruleFits({ brand: "Bosch", category: "Dishwashers" }, { brand: "BOSCH", category: "Dishwashers", subcategory: "Integrated Dishwashers" })
    && R.ruleFits({ brand: "", category: "Integrated Dishwashers" }, { brand: "Neff", category: "Dishwashers", subcategory: "Integrated Dishwashers" })
    && !R.ruleFits({ brand: "Neff", category: "" }, { brand: "Bosch", category: "Ovens", subcategory: "" }),
    "rules: a rule covers its brand and its category or sub-category");
  ok(typeof R.checkRule({ name: "", strategy: "beat_lowest" }) === "string" && typeof R.checkRule({ name: "x", strategy: "match_source" }) === "string" && typeof R.checkRule({ name: "x", strategy: "beat_lowest", amount: 80, amountUnit: "pct" }) === "string",
    "rules: a rule without a name, a source to follow, or with an absurd discount is refused");
}

// Pricewire AI: matching a document's rows to our products, and cleaning what the AI returns.
{
  const { makeMatcher, cleanRows, cleanPrice, readDocument } = await import("../lib/price-watch/pricewire-ai.js");
  const { validHistory } = await import("../lib/price-watch/pricewire-agent.js");
  const match = makeMatcher([
    { id: "a", productCode: "WGG24409GB", gtin: "4242005321234", brand: "Bosch" },
    { id: "b", productCode: "SMS2HVW67G/01", brand: "Bosch" },
    { id: "c", productCode: "N50ABC1234", brand: "Neff" }, { id: "d", productCode: "N50ABC1235", brand: "Siemens" },
  ]);
  ok(match({ model: "wgg 24409-gb", ean: "", brand: "" }).productIds.join() === "a" && match({ model: "X", ean: "4242005321234", brand: "" }).by === "ean",
    "AI import: a model code matches whatever its spacing, dashes or case; else the EAN");
  ok(match({ model: "SMS2HVW67G", ean: "", brand: "" }).by === "close" && match({ model: "N50ABC123", ean: "", brand: "" }).productIds.length === 0
    && match({ model: "N50ABC123", ean: "", brand: "Neff" }).productIds.join() === "c",
    "AI import: a short suffix difference matches only when ONE product fits (or the brand settles it)");
  ok(match({ model: "WGG2", ean: "", brand: "" }).productIds.length === 0, "AI import: a fragment of a code never matches");
  const rows = cleanRows([{ model: " WGG24409GB ", ean: "4242-0053-21234", brand: "Bosch", description: "Washer", price: 499, wasPrice: 449, priceType: "retail" },
    { model: "WGG24409GB", price: 499 }, { model: "A", price: 10 }, { model: "KGN39VWEAG", price: -5, priceType: "nonsense" }]);
  ok(rows.length === 2 && rows[0].model === "WGG24409GB" && rows[0].ean === "4242005321234" && rows[0].wasPrice === null && rows[1].price === null && rows[1].priceType === "unknown",
    "AI import: rows are trimmed, de-duplicated, a was-price below the price and a negative price are dropped, unknown types stay unknown");
  ok(cleanPrice("£1,299.99") === 1299.99 && cleanPrice(0) === null && cleanPrice(250000) === null, "AI import: prices are cleaned and implausible ones refused");
  const prevKey = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY;
  const cih = await readDocument("list.csv", new TextEncoder().encode("Model Number,B2C Agency Price\nWGG24409GB,499\n"));
  ok(cih.via === "table" && cih.rows[0].price === 499, "AI import: the Euronics price list is read directly, without the AI");
  let aiNeeded = ""; try { await readDocument("flyer.pdf", new Uint8Array([37, 80, 68, 70])); } catch (e) { aiNeeded = (e as Error).message; }
  ok(/ANTHROPIC_API_KEY/.test(aiNeeded), "AI import: without a key, a document that needs the AI says how to switch it on");
  if (prevKey !== undefined) process.env.ANTHROPIC_API_KEY = prevKey;
  ok(validHistory([]) && validHistory([{ role: "user", content: "hi" }, { role: "assistant", content: [{ type: "text", text: "hello" }] }])
    && !validHistory([{ role: "assistant", content: "x" }]) && !validHistory([{ role: "system", content: "x" }]) && !validHistory("x"),
    "assistant: only a conversation that starts with the user and has user/assistant turns is accepted back");
}

// ---- Pricewire market: trend and what to promote (14 Nov 2026)
{
  const fl = firstAndLast([{ price: 329 }, { price: 299 }, { price: 249 }]);
  ok(fl?.from === 249 && fl?.to === 329 && fl?.pct === 32.13 && firstAndLast([{ price: 100 }]) === null && firstAndLast([{ price: 100 }, { price: 100 }])?.pct === 0,
    "market: a trend is the oldest read in the window against the newest; one read is no trend");
  ok(firstAndLast([{ price: 100, includesVat: false }, { price: 120 }])?.pct === 0, "market: an ex-VAT read is compared inc VAT");
  const base = { views: 10, calls: 2, googleClicks: 1, googleImpressions: 500, price: 449, ruislip: 499 };
  ok(promoteScore({ ...base, ruislip: 399 }) === 0, "market: a product dearer than Ruislip is never promoted");
  ok(promoteScore(base) > promoteScore({ ...base, ruislip: 449 }) && promoteScore({ ...base, calls: 5 }) > promoteScore(base) && promoteScore({ ...base, ruislip: null }) > 0,
    "market: more under Ruislip or more call taps ranks higher; one Ruislip doesn't list can still be promoted on demand");
  ok(visitorKind({ source: "google-ads", referrer: "www.google.com" }) === "ads" && visitorKind({ referrer: "www.google.co.uk" }) === "google" && visitorKind({ referrer: "chatgpt.com" }) === "ai"
    && visitorKind({ source: "", referrer: "" }) === "direct" && visitorKind({ referrer: "www.facebook.com" }) === "other",
    "market: a paid click is Google Ads even though it came from Google; AI assistants, direct and other sites are told apart");
  ok(!!seoOpportunity({ googleImpressions: 40, googlePosition: 9.2, views30: 0, hasSeoTitle: true }) && !seoOpportunity({ googleImpressions: 40, googlePosition: 2.1, views30: 0, hasSeoTitle: true })
    && !!seoOpportunity({ googleImpressions: 0, googlePosition: null, views30: 4, hasSeoTitle: false }) && !seoOpportunity({ googleImpressions: 0, googlePosition: null, views30: 4, hasSeoTitle: true }),
    "market: SEO work is a page Google shows low down, or a visited page with no search title; a page already near the top is left alone");
  const L = (o: Partial<{ price: number; ruislip: number | null; views: number; calls: number; droppedTo: number | null }>) => labelFor({ price: 449, ruislip: 499, views: 3, calls: 0, droppedTo: null, ...o });
  ok(L({}).promote && L({}).cheaperThanRuislip && !L({ views: 0 }).promote && !L({ ruislip: 399 }).promote && L({ ruislip: null }).promote && !L({ ruislip: null }).cheaperThanRuislip && !L({ price: 6.76, ruislip: null }).promote,
    "feed labels: Promote needs interest, £100 or more and never a price above Ruislip; Cheaper than Ruislip needs Ruislip's price");
  ok(L({ droppedTo: 449 }).priceDrop && !L({ droppedTo: 399 }).priceDrop && !L({}).priceDrop, "feed labels: Price drop only while the product still sits at the dropped price");
  const T = "Neff Double Oven – Built-in, Stainless Steel – Ruislip", D = "We deliver and fit this Neff built-in electric double oven across HA, UB and W3–W6 postcodes.";
  ok(seoTextOk(T, D) && !seoTextOk(T + " and much more besides here", D) && !seoTextOk(T, D + " Only £799.") && !seoTextOk(T, D.replace("We deliver", "Free delivery")) && !seoTextOk("Oven", D),
    "SEO agent: only text within Google's lengths, with no price and no 'free', is published unattended");
  ok(providerOrder({ ANTHROPIC_API_KEY: "x", GROQ_API_KEY: "y", GEMINI_API_KEY: "z" }).join() === "claude,groq,gemini" && providerOrder({ GROQ_API_KEY: "y" }).join() === "groq" && !providerOrder({}).length,
    "AI: Claude Haiku answers first whenever its key is set; Groq, then Gemini, stand behind it");
}

{
  const D = 86_400_000, at = Date.UTC(2026, 10, 10), now = at + 10 * D;
  const ev = [...Array(7)].map((_, i) => ({ type: "page_view", at: at - (i + 1) * D + 1000 }))
    .concat([...Array(14)].map((_, i) => ({ type: "page_view", at: at + Math.floor(i / 2) * D + 1000 })), [{ type: "call_click", at: at + D }, { type: "page_view", at: at + 8 * D }]);
  const w = compareWindows(ev, at, now);
  ok(w.viewsBefore === 1 && w.viewsAfter === 2 && w.callsBefore === 0 && Math.abs(w.callsAfter - 0.1) < 0.01 && w.daysAfter === 7,
    "price effects: views and calls per day, 7 days before vs up to 7 days after; a visit after the window is not counted");
  ok(verdictOf(w) === "more" && verdictOf({ ...w, viewsAfter: 0.5, callsAfter: 0 }) === "fewer" && verdictOf({ ...w, viewsAfter: 1.1, callsAfter: 0 }) === "same"
    && verdictOf({ ...w, daysAfter: 1 }) === "too_soon" && verdictOf({ daysAfter: 7, viewsBefore: 0.1, viewsAfter: 0.1, callsBefore: 0, callsAfter: 0 }) === "quiet",
    "price effects: more/fewer need a 25% swing, under 2 days is too soon, a handful of visits is too quiet to judge");
  const good = [{ q: "Will the KIN85NSE0G fit a 177cm housing?", a: "Yes, the KIN85NSE0G is built for a 177.5cm niche and fits standard UK kitchen housings." },
    { q: "Is it frost free inside the freezer?", a: "It has NoFrost, so the freezer section never needs manual defrosting, per the specification." },
    { q: "Can you install it and take my old one?", a: "Yes, our team can fit it and take the old appliance away for recycling. Call the shop to arrange it." }];
  ok(faqOk(good) && !faqOk(good.map((x, i) => (i === 2 ? { ...x, a: x.a + " Free delivery too." } : x))) && faqOk(good.map((x, i) => (i === 1 ? { q: "Does the freezer need defrosting by hand?", a: "No, it has NoFrost, so the freezer section never needs manual defrosting, per the specification." } : x))),
    "GEO FAQ: 'frost free' is a feature and passes; any other 'free' is refused");
  const ok3 = good.map((x, i) => (i === 1 ? { q: "Does the freezer need defrosting by hand?", a: "No, it has NoFrost, so the freezer section never needs manual defrosting, per the specification." } : x));
  ok(!faqOk(ok3.slice(0, 2)) && !faqOk([...ok3.slice(0, 2), { q: "How much is it at the shop?", a: "It costs £649 at the moment, which is a great price for this model." }])
    && !faqOk([...ok3.slice(0, 2), { q: "No question mark here at all", a: "This answer is long enough to pass the length check on its own." }]),
    "GEO FAQ: 3-5 real questions with short answers; any price is refused");
  ok(parseFaq("```json\n" + JSON.stringify(ok3) + "\n```")?.length === 3 && parseFaq("no json") === null && faqJsonLd(ok3).mainEntity.length === 3,
    "GEO FAQ: the JSON array is read from a fenced reply; FAQPage data has one Question per item");
}

{
  ok(dropped(499, 479) && dropped(80, 79) && !dropped(499, 498.5) && !dropped(499, 499) && !dropped(499, 529) && !dropped(499, null) && !dropped(50, 49.5),
    "price alerts: a drop is at least £1 and 1% below the signup price; same, higher or no price is not");
  ok(EMAIL_RE.test("jo.smith+oven@gmail.com") && !EMAIL_RE.test("jo@") && !EMAIL_RE.test("a b@x.com") && !EMAIL_RE.test("<x>@y.com"),
    "price alerts: ordinary emails pass, junk is refused");
  const m = alertEmail({ title: "Bosch Series 4 washer", productCode: "WGG04409GB", slug: "bosch-wgg04409gb" }, 499, 449, "tok_123456789012345678", "020 8864 5763");
  ok(m.subject.includes("£449") && m.text.includes("£499 to £449") && m.text.includes("/products/bosch-wgg04409gb") && m.text.includes("/api/price-alert?stop=tok_123456789012345678"),
    "price alerts: the email names old and new price, links the product and has a stop link");
}

// --- the chat's everyday words and the finer product types (Oct 2026 split) ---
{
  const hit = (q: string, types: string[]) => types.filter((t) => inDepartment(parseCategory(q) ?? "", { subcategory: t, category: "X" })).join("|");
  ok(hit("a washing machine", ["Freestanding Washing Machines", "Integrated Washing Machines", "Freestanding Washer Dryers"]) === "Freestanding Washing Machines|Integrated Washing Machines"
    && hit("fridge freezers", ["Freestanding Fridge Freezers", "Integrated Fridge Freezers", "Integrated Fridges", "Freestanding Freezers", "American Style Fridge Freezers"]) === "Freestanding Fridge Freezers|Integrated Fridge Freezers"
    && hit("a freezer", ["Chest Freezers", "Integrated Freezers", "Freestanding Fridge Freezers"]) === "Chest Freezers|Integrated Freezers"
    && hit("a cooker", ["Range Cookers", "Freestanding Cookers", "Air Fryers & Multi Cookers"]) === "Range Cookers|Freestanding Cookers"
    && hit("integrated dishwasher", ["Fully Integrated Dishwashers", "Semi-integrated Dishwashers", "Integrated Slimline Dishwashers", "Freestanding Dishwashers"]) === "Fully Integrated Dishwashers|Semi-integrated Dishwashers|Integrated Slimline Dishwashers"
    && hit("a hob", ["Gas Hobs", "Induction Hobs", "Cooker Hoods & Extractors"]) === "Gas Hobs|Induction Hobs"
    && hit("an oven", ["Single Ovens", "Built-under Double Ovens", "Built-in Microwaves"]) === "Single Ovens|Built-under Double Ovens",
    "chat: an everyday word finds every finer type it covers, and nothing else");
  ok(inDepartment("Dishwashers", { subcategory: "Slimline Dishwashers", category: "Dishwashers" }) && inDepartment("Televisions", { subcategory: "Televisions", category: "TV & Audio" }) && !inDepartment("Televisions", { subcategory: "Soundbars & Speakers", category: "TV & Audio" }),
    "chat: a department or an unsplit type still matches by its own name");
}

// --- the basket (lib/order) -------------------------------------------------
{
  const svc = (subcategory: string, title = "Thing") => Object.fromEntries(servicesFor({ subcategory, title }).map((o) => [o.id, o.price]));
  ok(JSON.stringify([svc("Freestanding Washing Machines"), svc("Integrated Fridge Freezers"), svc("Single Ovens"), svc("Tumble Dryers")])
    === JSON.stringify([
      { install: 30, disconnect: 10, disposal: 25, packaging: 5, upstairs: 30, indiecare: null },
      { install: 115, disposal: 25, packaging: 5, upstairs: 30, indiecare: null },
      { install: 115, disposal: 25, packaging: 5, upstairs: 30, indiecare: null },
      { install: 15, disconnect: 10, disposal: 25, packaging: 5, upstairs: 30, indiecare: null },
    ]),
    "basket: services carry the Euronics store price for that product type");
  ok(svc("Freestanding Fridge Freezers").doorReversal === 40 && svc("Chest Freezers").doorReversal === undefined && svc("American Style Fridge Freezers").install === 40
    && svc("American Style Fridge Freezers").disposal === 30 && servicesFor({ subcategory: "American Style Fridge Freezers", title: "x" })[0].note === "£70 if the doors must come off",
    "basket: fridges get door reversal, an American fridge freezer its own fitting and recycling price");
  ok(svc("Induction Hobs").install === 110 && svc("Freestanding Cookers", "60cm Electric Cooker").install === 100 && svc("Freestanding Cookers", "60cm Cooker").install === null
    && svc("Double Ovens").install === null && svc("Ceramic & Electric Hobs").install === null,
    "basket: cooking fitting is priced only where Euronics shows it");
  ok(svc("Gas Hobs").install === null && svc("Single Ovens", "Built-in Gas Single Oven").install === null && svc("Freestanding Cookers", "60cm Dual Fuel Cooker").install === null
    && svc("Cooker Hoods & Extractors", "Hood for gas hobs").install === null && servicesFor({ subcategory: "Gas Hobs", title: "x" })[0].note === "from £150"
    && servicesFor({ subcategory: "Cooker Hoods & Extractors", title: "Hood for gas hobs" })[0].note === undefined,
    "basket: gas fitting, and any type not on the list, is confirmed by the shop and never guessed");
  ok(svc("Washing Machines").install === null && svc("Integrated Dishwashers").install === 115, "basket: an older, broader type name still offers fitting, priced only where it is certain");
  ok(svc("Tumble Dryers", "8kg Integrated Condenser Tumble Dryer").install === 115 && svc("Tumble Dryers", "8kg Integrated Condenser Tumble Dryer").disconnect === undefined,
    "basket: an integrated tumble dryer is an integrated install");
  ok(!servicesFor({ subcategory: "Kettles", title: "Kettle" }).length && !servicesFor({ subcategory: "Spare Parts", title: "Hinge" }).length && !servicesFor({ subcategory: "constructor", title: "x" }).length,
    "basket: a kettle or a spare part is offered no fitting");
  ok(SERVICE_PRICES.flatMap((g) => g.items.map((i) => i.price)).join() === "Free,£20,£30,£30,£15,£15,£40,£70,£40,£115,£115,£110,£100,from £150,£10,£25,£30,£5,Ask us",
    "basket: the published price list reads as the Euronics store pages and Sachin's delivery charges");

  ok(cleanPostcode(" ha40qp ") === "HA4 0QP" && cleanPostcode("W1A 1AA") === "W1A 1AA" && cleanPostcode("HA4") === "" && cleanPostcode("<script>") === "" && cleanPostcode(null) === "", "basket: only a full UK postcode is looked up");
  const st = (m: number) => { const d = deliveryFor("X", m); return d.status === "ok" ? d.price : d.status; };
  ok([0, 3, 3.01, 8, 8.01].map(st).join() === "0,0,20,20,outside", "basket: free to 3 miles, £20 to 8, not offered beyond");
  const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  const near = await checkDelivery("HA4 0QP", answer(200, { result: { latitude: 51.5609, longitude: -0.3813 } }));
  ok(near.status === "ok" && near.price === 0
    && (await checkDelivery("SW1A 1AA", answer(200, { result: { latitude: 51.501, longitude: -0.1416 } }))).status === "outside"
    && (await checkDelivery("JE2 3AB", answer(200, { result: { latitude: null, longitude: null } }))).status === "outside"
    && (await checkDelivery("ZZ9 9ZZ", answer(404, {}))).status === "unknown"
    && (await checkDelivery("HA4 0QP", answer(500, {}))).status === "unchecked"
    && (await checkDelivery("HA4 0QP", (async () => { throw new Error("down"); }) as unknown as typeof fetch)).status === "unchecked",
    "basket: near, far, off the map, unknown, and a lookup that fails are told apart");

  const row = (slug: string, o: Record<string, unknown> = {}) => ({ slug, productCode: slug.toUpperCase(), title: slug, brand: "Beko", category: "Laundry", subcategory: "Freestanding Washing Machines", mainImage: "", priceNow: 299.99 as number | null, pricewire: false, ...o });
  const lines = cleanLines([{ slug: "a", qty: 2, services: ["install", "hack"], price: 1 }, { slug: "b", qty: -5, services: "install" }, { slug: "a", qty: 9 }, { slug: "../x" }, { slug: 5 }, null, { slug: "c", qty: 999 }]);
  ok(JSON.stringify(lines) === JSON.stringify([{ slug: "a", qty: 2, services: ["install"] }, { slug: "b", qty: 1, services: [] }, { slug: "c", qty: 10, services: [] }]),
    "basket: the browser's lines are reduced to product, quantity 1-10 and known services; a price it sends is ignored");
  ok(cleanLines("x").length === 0 && cleanLines(Array.from({ length: 50 }, (_, i) => ({ slug: `s${i}` }))).length === 20, "basket: at most 20 lines");
  const q = priceLines(lines, [row("a"), row("b", { priceNow: 499, category: "Coffee Machines", subcategory: "" })], new Set(["Coffee Machines"]), { status: "ok", postcode: "UB5 5AA", miles: 4, price: 20 });
  ok(q.lines[0].total === 659.98 && q.lines[1].price === null && !JSON.stringify(q).includes("499") && q.total === 679.98 && q.toConfirm && q.missing.join() === "c",
    "basket: priced by the server, per item and service; a hidden price never leaves it; a gone product is named");
  const pair = priceLines([{ slug: "a", qty: 1, services: [] }], [row("a", { brand: "Bosch", category: "Small Appliances", subcategory: "Kettles", pricewire: true })], new Set(), null);
  ok(pair.lines[0].price === null && pair.total === 0, "basket: a Bosch small appliance stays call for price");

  const good = { name: "Jo Smith", email: "Jo@Example.com", phone: "07700 900123", address1: "1 High St", address2: "", town: "Ruislip", notes: "Hi\r\nBcc: x@y.com" };
  const c = readCustomer(good);
  ok(c.ok && c.customer.email === "jo@example.com" && c.customer.address === "1 High St, Ruislip" && c.customer.notes === "Hi Bcc: x@y.com", "order: details are trimmed and kept on one line");
  const badField = (o: object) => { const r = readCustomer({ ...good, ...o }); return r.ok ? "ok" : r.field; };
  ok([{ name: "J" }, { phone: "123" }, { phone: "07700900123<b>" }, { email: "nope" }, { address1: "" }, { town: 5 }].map(badField).join() === "name,phone,phone,email,address1,town", "order: each missing or malformed detail is named");
  const rq = (h: Record<string, string>, body = "{}") => new Request("https://shop.test/api/orders", { method: "POST", headers: { host: "shop.test", ...h }, body });
  ok(sameOrigin(rq({ origin: "https://shop.test" })) && !sameOrigin(rq({ origin: "https://evil.test" })) && !sameOrigin(rq({ origin: "null" })), "order: a page on another site is refused");
  ok((await readJson(rq({ "content-type": "application/json" }, '{"a":1}')))?.a === 1 && (await readJson(rq({ "content-type": "text/plain" }, '{"a":1}'))) === null
    && (await readJson(rq({ "content-type": "application/json" }, "[1]"))) === null && (await readJson(rq({ "content-type": "application/json" }, `{"a":"${"x".repeat(20001)}"}`))) === null,
    "order: only a JSON object of a sensible size is read");
  if (c.ok) {
    const snap = snapshotOf("KA-1", q, { status: "ok", postcode: "UB5 5AA", miles: 4, price: 20 });
    ok(leadValue({ quotedPrice: 500, order: snap }) === 500 && leadValue({ quotedPrice: null, order: snap }) === 679.98 && leadValue({ quotedPrice: null, order: null }) === 0, "order: its total counts as its value until the owner sets a price");
    const s = shopEmail(snap, c.customer), w = shopWhatsApp(snap, c.customer), m = customerEmail(snap, "020");
    ok(s.text.includes("1 High St, Ruislip, UB5 5AA") && s.text.includes("Installation: £30 each") && s.text.includes("price to be confirmed") && s.text.includes("£679.98 plus the items to be confirmed"), "order: the shop's email has every line, service, the total and the address");
    ok(w.includes("2 x A + installation") && w.includes("Jo Smith") && w.includes("UB5 5AA") && !w.includes("\n"), "order: the WhatsApp is one line with name, address, items and total");
    // The senders, against stand-in services: what is sent, to whom, and that a failure is written down.
    const realFetch = globalThis.fetch, env = { ...process.env }, calls: { url: string; body: any }[] = [];
    const answerWith = (status: (url: string) => number) => {
      globalThis.fetch = (async (url: any, init: any) => { calls.push({ url: String(url), body: JSON.parse(init.body) }); return new Response("{}", { status: status(String(url)) }); }) as typeof fetch;
    };
    try {
      Object.assign(process.env, { RESEND_API_KEY: "t", ENQUIRY_NOTIFY_TO: "shop@example.com", ENQUIRY_FROM_EMAIL: "orders@example.com", WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1", WHATSAPP_TO: "+44 7700 900999" });
      answerWith(() => 200);
      const sent = await sendOrderAlerts(snap, c.customer, "020");
      const toShop = calls.find((x) => x.body.to === "shop@example.com"), toCustomer = calls.find((x) => x.body.to === "jo@example.com"), wapp = calls.find((x) => x.url.includes("graph.facebook.com"));
      ok(sent === "Shop email: sent · WhatsApp: sent · Customer email: sent" && toShop?.body.reply_to === "jo@example.com" && toCustomer?.body.reply_to === "shop@example.com"
        && wapp?.body.to === "447700900999" && wapp.body.template.components[0].parameters[0].text.includes("KA-1"),
        "order: shop email, WhatsApp and customer copy each go to the right place, and Reply reaches the right person");
      answerWith((u) => (u.includes("facebook") ? 500 : 403));
      ok(/Shop email: failed \(resend 403\) · WhatsApp: failed .*Customer email: failed/.test(await sendOrderAlerts(snap, c.customer, "020")), "order: a refused email or WhatsApp is recorded as failed");
      globalThis.fetch = (async () => { throw new Error("down"); }) as typeof fetch;
      ok((await sendOrderAlerts(snap, c.customer, "020")).split("failed").length >= 4, "order: services that are down are recorded and never throw");
      calls.length = 0; answerWith(() => 200);
      ok((await sendOrderAlerts(snap, c.customer, "020", true)).startsWith("Shop email: sent") && calls.length === 1 && calls[0].body.to === "shop@example.com", "order: in a flood every order still reaches the shop's inbox; billed and customer messages stop");
    } finally { globalThis.fetch = realFetch; process.env = env; }
    ok(!/Jo|High St|Bcc|07700/.test(m.subject + m.text) && m.text.includes("Nothing has been charged"), "order: the customer's email repeats nothing that was typed into the form");
  }
}

console.log(`\n${n} unit assertions passed`);
