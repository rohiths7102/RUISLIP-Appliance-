import type { Metadata } from "next";
import { Phone, Truck, Wrench, ShieldCheck, Package, Users, Boxes } from "lucide-react";
import { getBusiness } from "@/lib/repo";
import { telHref } from "@/lib/format";
import PageHead from "@/components/PageHead";
import ServicePrices from "@/components/ServicePrices";
import { faqJsonLd, jsonLdScript } from "@/lib/seo";
export const revalidate = 300; // ISR — admin writes purge instantly via revalidateStorefront

export const metadata: Metadata = {
  title: "Delivery & Services",
  description: "Local delivery, installation, disposal and parts from Euronics Ruislip. Call 0208 864 5763 to confirm cost and date.",
  alternates: { canonical: "/delivery-services" },
};

const CARDS = [
  [Truck, "Local delivery", "Our own delivery around Ruislip and the surrounding HA postcodes, with same-day possible subject to stock and location."],
  [Wrench, "Installation & fitting", "Freestanding and built-in appliances installed and tested, with old units disconnected for you."],
  [ShieldCheck, "Gas appliances", "Gas work carried out through Gas Safe registered professionals where applicable — ask us and we'll arrange it."],
  [Package, "Disposal & recycling", "We take away your old appliance and all the packaging, leaving your kitchen clear."],
  [Users, "Upstairs delivery", "Delivery to upstairs rooms and flats where access allows — tell us about access when you call."],
  [Boxes, "Parts ordering", "Order genuine spare parts and accessories for collection from the shop."],
] as const;

export default async function DeliveryPage() {
  const business = await getBusiness();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(faqJsonLd([
        { q: "How do I buy?", a: `Add products and services to your basket and send us an order request, or call ${business.phone} quoting the product code. We confirm availability, price and a delivery date before you pay.` },
        { q: "Do you deliver?", a: `Delivery is local, within ${business.delivery.radius || "our local area"}, and is confirmed with the store. Same-day delivery is subject to stock and location.` },
        { q: "How is payment taken?", a: "Nothing is paid on the website. Once we confirm stock and a delivery date we send you a payment link, or you can pay by phone or in person." },
        { q: "Do you install appliances?", a: "Yes — installation and fitting are available, along with removal and recycling of your old appliance. Ask in store for details." },
        { q: "How much do delivery and installation cost?", a: "Ground-floor installation of a freestanding washing machine or dishwasher is £40, with free local delivery up to 3 miles from HA4 0QP (£20 beyond). Tumble dryer set-up £25, fridge or freezer set-up £35, integrated appliances £120, built-in ovens from £95, electric hobs £115, gas appliances from £150. Disposal of the old appliance £30 (fridges and freezers £35)." },
      ]))} />

      <PageHead
        eyebrow="Delivery & services"
        title="Delivered and fitted by people who live nearby."
        intro="Everything below is arranged directly with the shop. Call"
      />

      <section className="container-x max-w-[1080px] py-14">
        <div className="grid gap-[18px] md:grid-cols-2">
          {CARDS.map(([Icon, title, body]) => (
            <div key={title} className="flex items-start gap-5 rounded-[4px] border border-ink/10 bg-card p-7">
              <Icon size={22} className="mt-1 shrink-0 text-blue-deep" />
              <div>
                <h2 className="mb-2 font-display text-[25px] font-medium">{title}</h2>
                <p className="text-sm leading-relaxed text-muted">{body}</p>
              </div>
            </div>
          ))}
        </div>

        <div id="prices" className="mt-12 scroll-mt-28">
          <h2 className="mb-2 font-display text-[30px]">Delivery, fitting and disposal prices</h2>
          <p className="mb-6 text-[14.5px] text-muted">From our shop at {business.address.postcode}. Call {business.phone} to book a day.</p>
          <ServicePrices />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-6 rounded-[4px] border border-blue/40 bg-blue/[.07] px-8 py-9">
          <div className="max-w-[560px]">
            <h2 className="mb-2 font-display text-[28px]">Are we in your area?</h2>
            <p className="text-[14.5px] leading-relaxed text-[#44586f]">
              We deliver to the HA, UB, W3&ndash;W6 and WD3&ndash;WD24 postcodes from {business.address.postcode} —
              Ruislip, Greenford, Ealing, Southall, Watford and the towns between. Rather than overpromise,
              we&apos;d sooner you call — we&apos;ll tell you honestly whether we cover you, what it costs and
              when we can come.
            </p>
          </div>
          <a href={telHref(business.phone)}
            className="inline-flex shrink-0 items-center gap-2.5 rounded-sm bg-blue px-7 py-4 text-[15px] font-bold text-white hover:bg-blue-deep">
            <Phone size={17} /> Call to check coverage
          </a>
        </div>
      </section>
    </>
  );
}
