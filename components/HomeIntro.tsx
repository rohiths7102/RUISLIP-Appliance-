import Link from "next/link";
import { ArrowRight } from "lucide-react";
import DeliveryPrice from "@/components/basket/DeliveryPrice";
import VisitShowroom from "@/components/VisitShowroom";
import type { Business } from "@/lib/types";

interface HomeIntroProps { business: Business }

/**
 * The top of the homepage: what the shop does, the two things a customer does
 * next, and the shop itself beside them. The words are from Sachin's site
 * review (Dec 2026). The postcode box is the product page's own, so the same
 * postcode gets the same answer in both places. data-home-intro keeps the chat
 * button off it on a phone (globals.css).
 */
export default function HomeIntro({ business }: HomeIntroProps) {
  return (
    <section data-home-intro aria-labelledby="home-heading" className="overflow-hidden bg-navy-3 lg:grid lg:grid-cols-[46fr_54fr]">
      {/* The left edge follows .container-x, so the words line up with the shop's name in the header. */}
      <div className="px-6 py-8 lg:flex lg:flex-col lg:justify-center lg:py-12 lg:pl-[max(clamp(1.5rem,4vw,3.5rem),calc(50vw-760px+3.5rem))] lg:pr-12">
        <h1 id="home-heading" className="text-balance font-display text-[clamp(32px,3.3vw,48px)] leading-[1.06] text-white">
          Kitchen appliances delivered and fitted in Ruislip
        </h1>
        <p className="mt-4 max-w-[540px] text-[16px] leading-relaxed text-white/85 lg:text-[17px]">
          Shop with Euronics Jyotsna Electrical. Our local team can check stock, confirm a delivery date and give you
          a price including fitting and <span className="whitespace-nowrap">old-appliance</span> removal.
        </p>
        <Link href="/products"
          className="group mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-sm bg-cta px-8 text-[16px] font-bold text-white transition-colors hover:bg-cta-deep sm:w-fit">
          Browse appliances
          <ArrowRight size={18} aria-hidden className="transition-transform duration-300 group-hover:translate-x-[3px]" />
        </Link>
        <div className="mt-5 max-w-[540px] bg-white p-5">
          <DeliveryPrice phone={business.phone} label="Check delivery to your postcode" />
        </div>
      </div>
      <VisitShowroom business={business} />
    </section>
  );
}
