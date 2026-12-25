# Site review, December 2026

What Sachin asked for, what the site does now, and what is left to decide.

| | |
|---|---|
| Preview | https://ruislip-appliance-git-sachin-review-rohiths7102-8116s-projects.vercel.app |
| Branch | `sachin-review` |
| Live site | Not changed. `main` is still the 2 December version. |
| Stripe | Not started. It waits for the API key. |

The preview shows the shop's real products and prices, because it shares the live site's database. So:

- **An order sent from the preview lands in the shop's real Sales list.** Please don't send test orders.
- Visits and button taps on the preview are not counted, so the shop's figures stay clean.

## What was asked for, and what the site does now

**1. WhatsApp for the exact product.** Every product page has "WhatsApp for stock & fitted price" under the price, with "Call the shop" beside it. The message already names the product and model, and leaves room for the postcode and any stairs, lift or parking. Both buttons stay at the foot of the screen as people read. Things nobody fits, such as a kettle or a filter, say "WhatsApp for stock & price".

**2. Delivery and fitting beside the price.** One box sits under those buttons: a postcode check (free within 3 miles, £20 up to 8), then fitting, recycling and upstairs with their prices. "More services" opens the rest. Where the shop has no set price, it says "We'll confirm". "Up to 2 flights of stairs" is now worded the same everywhere.

**3. Local stock.** The labels now say whose stock it is: "In stock at our shop", "In stock at our supplier", "Low stock at our supplier", "Available to order" or "Call to confirm". Before, 952 products said "In stock" or "Limited availability" for goods that were at the supplier. The "In stock at our shop" filter is built, and appears by itself once the shop marks its first product (see "Jobs for the shop").

**4. Homepage.** It uses the review's heading and wording. "Browse appliances", the postcode check, a showroom photo and "Get directions" come first, just under the seasonal banner when one is running. Then come the kinds of appliance, the featured products and the brand slideshow. The 3D tour keeps its own section further down, and "See it in 3D" beside the showroom photo goes to it.

**5. Top product pages.** The heading reads "Bosch Series 4 WAN28255GB 9 kg Washing Machine", with load, spin speed, energy rating, height, width and depth under it. All 72 best sellers on the live catalogue were checked on the preview:

- 66 show all three sizes. Six don't, because the supplier's data lacks them: Neff U1ACE2AN3B, U1ACE2AG3B, B2DCG7AK3B and B54CR71G0B, and the Bosch hoods DLN53AA70B and DUL63CC50B.
- None of the manufacturer's text stops mid-sentence any more. It is shortened to whole sentences or whole list items, and the wording stays the maker's.

**6. Enquiries that turn into orders.** WhatsApp taps are now counted with calls; before, nothing counted them. Admin → Sales has "Add enquiry" for what arrives by WhatsApp or phone, and shows how many of each kind became orders.

## What it is built on

| When | What | Where |
|---|---|---|
| Up to 2 December | The live site: finer product types, brand slideshow, price tracking, buyer questions, chat call-backs, price-drop alerts, the Christmas banner | Live |
| 3 to 8 December | The basket. Customers choose an appliance with fitting, recycling and delivery, then send an order request. The shop checks stock and sends a payment link. Services and prices follow the shop's Euronics pages. | Preview only |
| 25 December | This review | Preview only |

The basket and this review are now one branch. They share one price list and one postcode check, so the homepage, product page and basket always give the same answer.

## Where it differs from the review

- **The button and the delivery box are on every product**, not only the best sellers. All products share one page design, so a separate version would have been more work and less consistent.
- **The kinds of appliance stay above the featured products**, as Sachin asked in October. Both are above the slideshow.
- **The slideshow still repeats "delivered and fitted"** on seven of its nine slides. That text is the shop's own, kept in Admin → Homepage. Shorter lines are suggested below.
- **On a phone, the yellow "Ask us" button is only its round icon on the homepage and product pages.** The full button covered the postcode check on the first screen, and half of "WhatsApp for stock & fitted price". Other pages, and computers, still show the full button.
- **Buyer questions that say "you can't buy online" are left out.** They were written before the basket, and stood beside "Add to basket". The daily job rewrites them over time: the most viewed pages, once their answers are 90 days old.
- **The showroom photos are two stills from the shop's own tour video.** Better photos can replace them.

## Jobs for the shop

**Once this is live, not before** (the current site doesn't know this setting):

1. Mark what is in the shop: Admin → Products, tick the products, choose "In stock at our shop", press "Set stock". Start with washing machines, fridge freezers and dishwashers, and change it back when one sells. Nothing updates this by itself.
2. Type in WhatsApp and phone enquiries: Admin → Sales → "Add enquiry". Paste the message; the product is found from the model code. Mark it Won when they buy.

**Any time:**

3. Change the delivery radius in Admin → Settings from 7 miles to 8. Google reads it on the delivery page; the rest of the site already says 8.
4. Shorten the slides in Admin → Homepage:

| Slide | Suggested line |
|---|---|
| Bosch | Series 4, 6 and 8 across the kitchen. |
| Neff | Slide&Hide ovens and CircoTherm, built for the kitchen you've planned. |
| Miele | Made to last twenty years. |
| Samsung | Televisions, fridge freezers and laundry. |
| Beko | The everyday range, priced keenly. |
| Hisense | Big-screen televisions and American fridge freezers. |

5. Check these titles in Admin → Products. The first six name a different model from the product's own code:

| Product code | The title says |
|---|---|
| RHX1009NMK | RHX1009NWK |
| MDRB254FGE01 | MDRB202FGE01 |
| NV7B45205ASU4 | NV7B4430ZAS/U4 |
| NQ5B4553FBBU4 | NQ5B4553FBK/U4 |
| 75QNED87T6BAEK | 75QNED87T6A.AEK |
| V8CYCNEWKIT | V8CYCLONENEW |
| WW11DG6B25LBU1 | 9kg, though the code and its white version say 11kg |
| U1ACE2AN3B, U1ACE2AG3B, B2DCG7AK3B, B54CR71G0B | A long list of features. A short name would read better. |

## Questions for Sachin

Ready to paste into WhatsApp:

> 1. You said delivery is up to 8 miles, but the site also lists Slough, Radlett, Abbots Langley and Kings Langley, which are 9 to 11 miles away. Do you deliver there, or should it say "call us"?
> 2. Upstairs delivery says "up to 2 flights of stairs". Is that right, or do you mean up to the second floor?
> 3. We have no fitting price for some appliances, so the site says "We'll confirm". Your Euronics pages showed these on 4 December. Shall we use them? Double and compact ovens, built-in microwaves and warming drawers £115, ceramic hobs £110, gas hobs £120, gas cookers £115, gas range cookers from £120, TV set-up £45, TV wall mounting £125. (Your September list said gas from £150.)
> 4. What do you charge to fit cooker hoods, wine coolers, venting hobs and electric range cookers?
> 5. Who will mark what's in stock in the shop, and can your till export a list?
> 6. Which email address and WhatsApp number should get new orders?
> 7. We used two pictures from your shop tour video on the homepage. Are they OK, or will you send new ones?
> 8. These are on your best seller list but not on the site: KGN33NEBG, SMS2HVW67G, WAN28258GB and WAN28259GB. Do you still sell them?
> 9. On 8 December you chose to send a DNA Payments link. Will Stripe replace it, or do you want both?

## Before it goes live

1. **Order messages.** Orders are saved in Admin → Sales, but nobody is told. Vercel → Production needs `RESEND_API_KEY`, `ENQUIRY_FROM_EMAIL` and `ENQUIRY_NOTIFY_TO` for email, and `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TO` and an approved `WHATSAPP_TEMPLATE` for WhatsApp. None were set on 25 December.
2. **Google Ads.** The campaign counts calls and enquiry forms as results, not WhatsApp. With WhatsApp now the main button, the ads will look as if they work less well. A "WhatsApp tap" conversion is needed in Google Ads first, then a small change in `lib/google-ads.ts` and `components/CallTracker.tsx`.
3. **Merge `sachin-review` into `main`** once Rohit and Sachin agree.

Until then, avoid pushing other changes to `main`. The database already has the basket's order columns and `main` doesn't know them, so a build of `main` is expected to stop at the database step, as this branch's first build did. The live site itself is not affected.

## For the next developer

| What | Where |
|---|---|
| Heading | `lib/product-name.ts` |
| Key facts under it | `lib/key-specs.ts`, `components/KeySpecs.tsx` |
| Description and specification table | `lib/product-copy.ts`, `lib/clean-text.ts`, `components/ProductDescription.tsx` |
| WhatsApp and call buttons | `components/AskTheShop.tsx`, `components/ProductBar.tsx`, `waStockHref` in `lib/format.ts` |
| Delivery box and postcode check | `components/basket/AddToBasket.tsx`, `DeliveryPrice.tsx`, `lib/order/postcode.ts` |
| Service prices, mile limits, stairs wording | `lib/service-prices.ts` (the only place) |
| Stock labels and choices | `lib/format.ts` |
| Homepage top | `components/HomeIntro.tsx`, `components/VisitShowroom.tsx`, `public/showroom/` |
| Call and WhatsApp counting | `components/CallTracker.tsx`, `lib/marketing/taps.ts` |
| Enquiries typed in by the shop | `lib/leads.ts`, `components/admin/AddEnquiry.tsx`, `app/api/admin/enquiries/route.ts` |

**Tests.** `npm test` runs the unit tests and `tests/site-review.test.ts`. The browser tests are in `tests/e2e/`; Playwright is not a project dependency. On 25 December all 252 unit checks passed, and so did the 15 browser tests at desktop and at phone size.

**Traps**

- Never run `npm run build` on your own computer: its first step changes the production database. Use `npm run build:check`.
- Every Vercel build, previews included, runs that step. A branch without the basket's `prisma/` files fails there.
- The first WhatsApp tap ever counted will be after launch. Reports don't compare weeks across that date, because the new counting would look like new customers.
- Key facts match the supplier's labels exactly, never loosely. The supplier gives some hood sizes in centimetres and others in millimetres under similar names.
- Supplier stock levels date from when a product was imported. No job refreshes them.
- `docs/audits/` describes the site as first built, and is out of date.

**Noticed and left alone**

- The site says "Open now" on bank holidays, Christmas Day included, because opening hours are set by weekday only. To fix one day, type "Closed" for it in Admin → Settings and change it back afterwards. A list of closed dates would be a small job.
- "Draft with AI" in Admin → Sales sends the enquiry's text to the AI service. The privacy page mentions AI only for the website chat.
- The old homepage checker stored full postcodes. The new one keeps only the first half. The old records are still there.
- `/local-inventory-feed.xml` would tell Google that supplier stock is in the shop. It is off, and stays off while `MERCHANT_STORE_CODE` is not set.
- The branch `ccr-services-euronics-prices` holds the 4 December prices in question 3. Don't merge it: it replaces the basket's price list.
