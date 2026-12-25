import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Phone, Plus } from "lucide-react";
import { loadCatalog } from "@/lib/repo";
import { getProduct, relatedFor, toCardItem, poaNamesFrom, hidesPrice } from "@/lib/select";
import { isBestSeller } from "@/lib/best-sellers";
import PriceMatchPromise, { showsPriceMatch } from "@/components/PriceMatchPromise";
import AddToBasket from "@/components/basket/AddToBasket";
import { extrasOf, servicesFor } from "@/lib/order/services";
import PriceDropAlert from "@/components/PriceDropAlert";
import { gbp, formatPrice, PRICE_ON_APPLICATION, PRICE_MATCH_BRANDS, availabilityLabel, availabilityDot } from "@/lib/format";
import AskTheShop from "@/components/AskTheShop";
import ProductBar from "@/components/ProductBar";
import ProductDescription from "@/components/ProductDescription";
import ProductCard from "@/components/ProductCard";
import ProductGallery from "@/components/ProductGallery";
import KeySpecs from "@/components/KeySpecs";
import { productHeading } from "@/lib/product-name";
import { productCopy } from "@/lib/product-copy";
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
  // with another (20 different "Bosch Standard Odor Filter"s): add the code
  // after the brand when the title doesn't carry it.
  const named = p.seoTitle || p.title;
  const squash = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const title = !p.productCode || squash(named).includes(squash(p.productCode)) ? named
    : named.toLowerCase().startsWith(`${p.brand.toLowerCase()} `) ? `${p.brand} ${p.productCode}${named.slice(p.brand.length)}`
    : `${p.brand} ${p.productCode} ${named}`;
  return {
    title,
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
  const heading = productHeading(p);
  const copy = productCopy(p);
  const services = servicesFor(p);
  const price = poa ? null : p.priceNow;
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
  const schema = price !== null && p.image ? {
    "@context": "https://schema.org", "@type": "Product",
    name: p.title, sku: p.productCode, mpn: p.productCode,
    ...(/^\d{8,14}$/.test(p.gtin || "") && { gtin: p.gtin }),
    brand: { "@type": "Brand", name: p.brand },
    // Google requires fully-qualified image URLs in structured data; catalogue
    // images are already absolute (Blob), uploads are root-relative.
    image: [/^https?:\/\//.test(p.image) ? p.image : SITE() + p.image],
    description: p.shortDescription || p.title,
    offers: {
      "@type": "Offer", url: `${SITE()}/products/${slug}`, priceCurrency: "GBP", price,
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
        { name: heading, url: `/products/${slug}` },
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
          { label: heading },
        ]} />
      </div>

      <div className="container-x grid grid-cols-1 items-start gap-8 pt-5 lg:grid-cols-2 lg:gap-14 lg:pt-7">
        <ProductGallery images={p.gallery} title={p.title} code={p.productCode} fallback={p.subcategory} warranty={p.warranty} />

        <div>
          <p className="mb-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-blue-deep">
            {p.brand} · {p.subcategory}
          </p>
          {/* Brand, model and what it is: the supplier's own title often has none of the three (lib/product-name.ts). */}
          <h1 className="mb-4 font-display text-display-2 font-normal leading-[1.08] text-balance">{heading}</h1>

          <KeySpecs product={p} />

          <div className="mb-2 flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: availabilityDot(p.availabilityNormalised) }} />
              {availabilityLabel(p.availabilityNormalised)}
            </span>
            {p.warranty && <><span className="text-ink/70">·</span><span className="text-[14px] font-semibold text-blue-deep">{p.warranty}</span></>}
            {isBestSeller(p.productCode) && <span className="rounded-sm bg-navy px-2.5 py-1 text-[11px] font-bold text-white">Best seller</span>}
          </div>

          <div className="my-4 flex flex-wrap items-end gap-3.5">
            {price !== null ? (
              <span className="font-display text-display-2 font-semibold leading-none tabular-nums">{formatPrice(price)}</span>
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
          {price !== null && <p className="mb-5 text-[14px] text-muted">{extrasOf(services)} {services.length ? "are" : "is"} extra, priced below.</p>}

          <AskTheShop heading={heading} code={p.productCode} phone={business.phone} fitted={services.length > 0} questionHref={enquiryHref} />
          <AddToBasket slug={slug} title={heading} price={price} options={services} phone={business.phone} notes={p.deliveryNotes} />
          {showsPriceMatch(p.category) && <PriceMatchPromise code={p.productCode} title={p.title} />}
          {price !== null && <PriceDropAlert slug={slug} />}
        </div>
      </div>

      <ProductDescription intro={copy.intro} features={copy.features} />

      {copy.rows.length > 0 && (
        <section className="container-x pt-14">
          <h2 className="mb-5 font-display text-display-3 font-normal">Specification</h2>
          <div className="max-w-4xl overflow-hidden rounded-[4px] border border-ink/10 bg-card">
            <table className="w-full text-sm">
              <tbody>
                {copy.rows.map((s, i) => (
                  <tr key={i} className="border-b border-ink/8 last:border-0">
                    <th scope="row" className="w-1/2 px-5 py-3.5 text-left align-top text-[14px] font-normal text-muted">{s.label}</th>
                    <td className="px-5 py-3.5 align-top text-[14px] font-semibold text-ink">{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {faq.length > 0 && (
        <section className="container-x pt-14">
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

      {related.length > 0 && (
        <section className="container-x pt-16">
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

      <ProductBar heading={heading} code={p.productCode} phone={business.phone} fitted={services.length > 0}
        price={price !== null ? gbp(price) : priceMatch ? "Call for best price" : PRICE_ON_APPLICATION} />
    </div>
  );
}
