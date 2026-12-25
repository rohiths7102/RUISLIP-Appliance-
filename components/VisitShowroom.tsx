import { MapPin, ArrowRight } from "lucide-react";
import OpenNow from "@/components/OpenNow";
import type { Business } from "@/lib/types";

/**
 * Where the shop is, and whether it is open, near the top of the homepage.
 *
 * The review asked for the showroom and a "get directions" link up here rather
 * than only in the footer and the 3D tour far below: a real address is what a
 * local shop has that a national retailer does not. The 3D tour stays where it
 * is, under the showroom section.
 *
 * No photograph yet — the only showroom imagery the project holds is the store
 * tour video, which is a continuous crossfade, so every still comes out
 * double-exposed. A clean photo from the shop would belong here.
 */
export default function VisitShowroom({ business }: { business: Business }) {
  const a = business.address;
  return (
    <section className="border-b border-line bg-card">
      <div className="container-x flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-5">
        <div className="flex items-start gap-3.5">
          <MapPin size={19} className="mt-0.5 shrink-0 text-blue-deep" strokeWidth={2.1} />
          <div>
            <p className="font-display text-[17px] leading-tight">Visit the South Ruislip showroom</p>
            <p className="mt-1 text-[13.5px] text-muted">
              {a.line1}, {a.line2}, {a.postcode} · family-run since 1977
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <OpenNow business={business} tone="light" />
          <a href={business.googleMapsDirectionsUrl} target="_blank" rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-sm border border-ink/20 px-5 py-2.5 text-[14px] font-semibold transition-colors hover:border-blue hover:text-blue-deep">
            Get directions
            <ArrowRight size={16} className="transition-transform duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] group-hover:translate-x-[3px]" />
          </a>
        </div>
      </div>
    </section>
  );
}
