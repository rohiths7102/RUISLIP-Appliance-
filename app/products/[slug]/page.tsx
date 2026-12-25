import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Phone, MessageCircle, Check, Plus } from "lucide-react";
import { loadCatalog } from "@/lib/repo";
import { getProduct, relatedFor, toCardItem, poaNamesFrom, hidesPrice } from "@/lib/select";
import { isBestSeller } from "@/lib/best-sellers";
import PriceMatchPromise, { showsPriceMatch } from "@/components/PriceMatchPromise";
import AddToBasket from "@/components/basket/AddToBasket";
import { servicesFor } from "@/lib/order/services";
import PriceDropAlert from "@/components/PriceDropAlert";
import { gbp, formatPrice, PRICE_ON_APPLICATION, PRICE_MATCH_BRANDS, availabilityLabel, availabilityDot, telHref, waHref } from "@/lib/format";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import ProductCard from "@/components/ProductCard";
import ProductGallery from "@/components/ProductGallery";
import KeySpecs from "@/components/KeySpecs";
import { displayName } from "@/lib/product-name";
import Breadcrumbs from "@/components/Breadcrumbs";
import { breadcrumbJsonLd, jsonLdScript, SITE } from "@/lib/seo";
import { getPrisma } from "@/lib/prisma";
import { faqOk, faqJsonLd, type Faq } from "@/lib/geo-faq";
export const revalidate = 300; // ISR — admin writes purge instantly via revalidateStorefront

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { products } = await loadCatalog();
  const p = getProduct(products, slug);
  // notFound() here, not just in the page body: loading.tsx makes this route
  // stream, so the 200 headers are already sent by the time the body runs and
  // notFound() can no longer set the status. generateMetadata is awaited BEFORE
  // streaming starts, so this is the last place a real 404 can be returned.
  // Without it every dead product URL was a soft 404 — which matters most at
  // the domain cutover, when old URLs start arriving.
  if (!p) notFound();
  // Shoppers search model numbers, and without one 577 pages shared a title
  // with another (20 different "Bosch Standard Odor Filter"s). The same name
  // now heads the page itself — see lib/product-name.ts.
  return {
    title: displayName(p),
    description: p.seoDescription || p.shortDescription,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { title: p.title, description: p.seoDescription, images: p.image ? [p.image] : [] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products, business, categories, brands } = await loadCatalog();
  const p = getProduct(products, slug);
  if (!p) notFound();

  // Owner-flagged "call for price" category or brand — no price anywhere on this page.
  const poaSet = poaNamesFrom(categories, brands);
  const poa = hidesPrice(poaSet, p);
  const priceMatch = PRICE_MATCH_BRANDS.test(p.brand) && (poa || p.priceNow === null);
  const related = relatedFor(products, p);
  const enquiryHref = `/contact?product=${encodeURIComponent(p.title)}&code=${encodeURIComponent(p.productCode)}`;
  // DB rows carry meta: {} — resolve the category page from the catalogue by
  // name (subcategory first) so the breadcrumb and back-link never point at
  // the bare /categories index.
  const catRow = categories.find((c) => c.name === p.subcategory) || categories.find((c) => c.name === p.category);
  const catId = catRow?.id || String(p.meta?.leaf || "");
  // Buyer questions the GEO agent wrote (lib/geo-faq.ts). Optional: a missing table or row shows nothing.
  const faqRow = await getPrisma().then((db) => db.productFaq.findUnique({ where: { productId: p.id }, select: { items: true } })).catch(() => null);
  const faq: Faq[] = faqOk(faqRow?.items) ? faqRow!.items : [];

  // Marked up as a Product only when it has a published price: Google counts a
  // Product with no offer as an error, and 2,607 pages (spares with no price,
  // call-for-price lines) each reported one (Search Console, 24 Sept 2026).
  // Availability is InStoreOnly on purpose: the basket sends an order request, takes no payment, and the
  // shop confirms real stock by phone. No photo, no markup either: Google's
  // merchant listings reject a Product without an image (Search Console, 27 Sept).
  const schema = p.priceNow !== null && !poa && p.image ? {
    "@context": "https://schema.org", "@type": "Product",
    name: p.title, sku: p.productCode, mpn: p.productCode,
    ...(/^\d{8,14}$/.test(p.gtin || "") && { gtin: p.gtin }),
    brand: { "@type": "Brand", name: p.brand },
    // Google requires fully-qualified image URLs in structured data; catalogue
    // images are already absolute (Blob), uploads are root-relative.
    image: [/^https?:\/\//.test(p.image) ? p.image : SITE() + p.image],
    description: p.shortDescription || p.title,
    offers: {
      "@type": "Offer", url: `${SITE()}/products/${slug}`, priceCurrency: "GBP", price: p.priceNow,
      itemCondition: "https://schema.org/NewCondition",
      availability: p.availabilityNormalised === "to_order" ? "https://schema.org/BackOrder" : "https://schema.org/InStoreOnly",
      seller: { "@type": "Store", name: business.businessName, telephone: business.phone },
    },
  } : null;

  return (
    <div className="bg-paper pb-32">
      {schema && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(schema)} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(breadcrumbJsonLd([
        { name: "Home", url: "/" },
        { name: "Appliances", url: "/products" },
        { name: p.category, url: `/categories/${catId}` },
        { name: p.title, url: `/products/${slug}` },
      ]))} />
      {faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(faqJsonLd(faq))} />}

      {/* Sachin: "there is no easy way to go to homepage". The shop name in the
          header has linked home all along but nothing said so. This names it,
          and mirrors the trail already emitted as JSON-LD just above. */}
      <div className="container-x pt-7">
        <Breadcrumbs items={[
          { label: "Home", href: "/" },
          { label: "Appliances", href: "/products" },
          { label: p.category, href: `/categories/${catId}` },
          { label: p.title },
        ]} />
      </div>

      <div className="container-x grid items-start gap-14 pt-7 lg:grid-cols-2">
        <ProductGallery images={p.gallery} title={p.title} code={p.productCode} fallback={p.subcategory} warranty={p.warranty} />

        <div>
          <p className="mb-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-blue-deep">
            {p.brand} · {p.subcategory}
          </p>
          {/* The supplier title alone names neither brand nor model — WAN28255GB
              arrives as "Series 4 Washing machine, front loader 9 kg max. 1400
              rpm", which reads the same as the 8 kg beside it. */}
          <h1 className="mb-4 font-display text-display-2 font-normal leading-[1.08] text-balance">{displayName(p)}</h1>

          <KeySpecs specifications={p.specifications} />

          <div className="mb-2 flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold">
              <span className="h-2 w-2 rounded-full" style={{ background: availabilityDot(p.availabilityNormalised) }} />
              {availabilityLabel(p.availabilityNormalised)}
            </span>
            {p.warranty && <><span className="text-ink/70">·</span><span className="text-[12.5px] font-semibold text-blue-deep">{p.warranty}</span></>}
            {isBestSeller(p.productCode) && <span className="rounded-sm bg-navy px-2.5 py-1 text-[11px] font-bold text-white">Best seller</span>}
          </div>

          <div className="my-4 flex flex-wrap items-end gap-3.5">
            {p.priceNow !== null && !poa ? (
              <span className="font-display text-display-2 font-semibold leading-none tabular-nums">{formatPrice(p.priceNow)}</span>
            ) : (
              <span className="inline-flex items-center gap-2 text-lg font-semibold text-blue-deep">
                <Phone size={16} strokeWidth={2.4} /> {priceMatch ? "Call for best price" : PRICE_ON_APPLICATION}
              </span>
            )}
            {!poa && p.priceWas ? <span className="mb-1.5 text-lg text-muted line-through tabular-nums">{formatPrice(p.priceWas)}</span> : null}
            {!poa && p.saving ? (
              <span className="mb-1.5 rounded-sm bg-success-soft px-2.5 py-1.5 text-xs font-bold text-success tabular-nums">Save {formatPrice(p.saving)}</span>
            ) : null}
          </div>
          {!poa && <p className="mb-6 text-xs text-ink/70">Price shown excludes delivery and optional services</p>}
          {showsPriceMatch(p.category) && <PriceMatchPromise code={p.productCode} title={p.title} />}
          {p.priceNow !== null && !poa && <PriceDropAlert slug={slug} />}

          {/* The decision pair, directly under the price. The review asked for
              "check stock and get a fitted price" to be the main action and for
              the button to say what tapping it gets you — "WhatsApp us" did
              not. The model goes in the message, so the shop knows which
              appliance is being asked about before replying. */}
          <div className="mb-6 flex flex-col gap-3 sm:flex-row">
            <a href={`${waHref()}?text=${encodeURIComponent(`Hi, please could you check stock and give me a fitted price for ${p.productCode} — ${displayName(p)}?`)}`}
              target="_blank" rel="noopener noreferrer"
              className="inline-flex flex-1 basis-[270px] items-center justify-center gap-2.5 rounded-sm bg-[#25D366] px-6 py-4 text-center text-[15px] font-bold leading-tight text-white transition-colors hover:bg-[#1da851]">
              <WhatsAppIcon size={18} /> WhatsApp for stock &amp; fitted price
            </a>
            <a href={telHref(business.phone)}
              className="inline-flex flex-1 basis-[200px] items-center justify-center gap-2.5 rounded-sm bg-blue px-6 py-4 text-[15px] font-bold text-white transition-colors hover:bg-blue-deep">
              <Phone size={17} strokeWidth={2.2} /> Call {business.phone}
            </a>
          </div>

          <AddToBasket slug={slug} title={p.title} price={poa ? null : p.priceNow} options={servicesFor(p)} />

          <div className="mb-6 rounded-[4px] border border-blue/40 bg-blue/[.07] px-[18px] py-4">
            <p className="text-[13.5px] leading-relaxed text-[#44586f]">
              <strong className="text-ink">Please call to confirm live availability</strong> before visiting or
              arranging delivery. Quote product code{" "}
              <strong className="text-blue-deep">{p.productCode}</strong> and our team will check
              current stock for you.
            </p>
          </div>

          {/* Call and WhatsApp now sit with the price above; this stays as the
              quieter third option for a question that is not about stock. */}
          <div className="mb-7">
            <Link href={enquiryHref}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-sm border border-ink/20 px-6 py-3.5 text-[14.5px] font-semibold transition-colors hover:border-blue hover:text-blue-deep sm:w-auto">
              <MessageCircle size={17} /> Ask about this product
            </Link>
          </div>

          {p.descriptionText && p.descriptionText !== p.title && (
            <div className="border-t border-ink/10 pt-6">
              <h2 className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-blue-deep">Description</h2>
              <p className="text-[15px] leading-[1.75] text-[#44586f]">{p.descriptionText}</p>
            </div>
          )}
        </div>
      </div>

      {p.specifications.length > 0 && (
        <section className="container-x mt-16">
          <h2 className="mb-5 font-display text-display-3 font-normal">Specification</h2>
          <div className="max-w-4xl overflow-hidden rounded-[4px] border border-ink/10 bg-card">
            <table className="w-full text-sm">
              <tbody>
                {p.specifications.map((s, i) => (
                  <tr key={i} className="border-b border-ink/8 last:border-0">
                    <td className="w-1/2 px-5 py-3.5 align-top text-[13.5px] text-muted">{s.label}</td>
                    <td className="px-5 py-3.5 text-[13.5px] font-semibold text-ink">{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {faq.length > 0 && (
        <section className="container-x mt-16">
          <h2 className="mb-5 font-display text-display-3 font-normal">Questions buyers ask</h2>
          <div className="max-w-4xl divide-y divide-ink/8 overflow-hidden rounded-[4px] border border-ink/10 bg-card">
            {faq.map((x) => (
              <details key={x.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[14.5px] font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">{x.q}<Plus size={16} aria-hidden className="mt-0.5 shrink-0 text-blue transition-transform group-open:rotate-45" /></summary>
                <p className="mt-2 text-[14px] leading-relaxed text-[#44586f]">{x.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="container-x mt-16">
        <h2 className="mb-5 font-display text-display-3 font-normal">Delivery &amp; services</h2>
        <p className="mb-6 max-w-3xl text-[14.5px] leading-relaxed text-[#44586f]">
          Delivery is local. Add the appliance and any services to your basket to see what they come to, or call us;
          either way we check stock and confirm the date with you before you pay.
        </p>
        {/* What the owner typed for THIS appliance in the admin — a two-man lift,
            a longer lead time — outranks the standard wording above. */}
        {p.deliveryNotes && (
          <p className="mb-6 max-w-3xl rounded-[4px] border border-blue/25 bg-blue/[.06] px-4 py-3 text-[14.5px] leading-relaxed text-navy">
            {p.deliveryNotes}
          </p>
        )}
        <ul className="grid gap-3 sm:grid-cols-3">
          {[
            ["Connection & installation", "Fitted and tested by our team"],
            ["Disposal & recycling", "£30 (fridges and freezers £35), packaging taken away too"],
            ["Upstairs delivery", "£30, up to 2 flights of stairs"],
          ].map(([name, note]) => (
            <li key={name} className="rounded-[4px] border border-ink/10 bg-card p-5">
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><Check size={14} className="text-blue" /> {name}</p>
              <p className="text-[12.5px] text-muted">{note}</p>
            </li>
          ))}
        </ul>
        <Link href="/delivery-services#prices" className="mt-4 inline-block text-sm font-semibold text-blue-deep hover:text-blue">Delivery, fitting and disposal prices →</Link>
      </section>

      {related.length > 0 && (
        <section className="container-x mt-20">
          <h2 className="mb-7 font-display text-display-3 font-normal">You might also like</h2>
          <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-4">
            {/* energyClass rides alongside the DTO — the card DTO drops the specs
                array the card's own fallback would otherwise read, so without this
                the A-G chip vanishes from every related product. */}
            {related.map((r) => {
              const item = toCardItem(r, poaSet);
              return <ProductCard key={item.id} p={item as never} energyClass={item.energyClass} />;
            })}
          </div>
        </section>
      )}

      {/* Sticky call bar — the primary conversion action on every product. */}
      <div className="cta-up fixed inset-x-0 bottom-0 z-40 border-t border-blue/25 bg-navy/96 backdrop-blur-md">
        <div className="container-x flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-paper">{p.title}</p>
            <p className="text-[12px] text-sky">
              {p.productCode} · {priceMatch ? "Call for best price" : poa || p.priceNow === null ? PRICE_ON_APPLICATION : gbp(p.priceNow)}
            </p>
          </div>
          <a href={telHref(business.phone)}
            className="inline-flex shrink-0 items-center gap-2 rounded-sm bg-blue px-5 py-3 text-sm font-bold text-white hover:bg-blue-deep">
            <Phone size={15} strokeWidth={2.2} />
            <span className="hidden sm:inline">Call to confirm stock</span>
            <span className="sm:hidden">Call</span>
          </a>
        </div>
      </div>
    </div>
  );
}
