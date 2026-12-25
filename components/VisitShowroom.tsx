import { ArrowRight, Rotate3d } from "lucide-react";
import OpenNow from "@/components/OpenNow";
import type { Business } from "@/lib/types";

interface VisitShowroomProps { business: Business }

const LINK = "group flex min-h-12 items-center justify-center gap-2 px-2 transition-colors hover:bg-card hover:text-blue";

/**
 * The shop, near the top of the homepage: its floor, and a card with its front,
 * its address, whether it is open and how to get there. A real address is what
 * a local shop has that a national retailer does not.
 *
 * Both photos are stills from the shop's own tour video, cut clear of its
 * titles and of the shop next door. Newer photos from the shop can replace the
 * files in public/showroom; keep the names and sizes.
 */
export default function VisitShowroom({ business }: VisitShowroomProps) {
  const a = business.address;
  return (
    <div className="relative pb-8 lg:min-h-[520px] lg:pb-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/showroom/shop-floor-1200.webp" width={1200} height={815} decoding="async"
        srcSet="/showroom/shop-floor-800.webp 800w, /showroom/shop-floor-1200.webp 1200w, /showroom/shop-floor-1590.webp 1590w"
        sizes="(min-width: 1280px) 62vw, (min-width: 1024px) 82vw, 100vw"
        alt="Inside our South Ruislip showroom: a wall of washing machines, with cookers and fridge freezers on the floor"
        className="h-[210px] w-full object-cover object-[60%_62%] sm:h-[320px] lg:absolute lg:inset-0 lg:h-full" />
      <div className="relative mx-6 -mt-10 max-w-[420px] bg-white sm:-mt-28 shadow-[0_18px_40px_rgba(8,21,56,.28)] lg:absolute lg:bottom-8 lg:left-8 lg:mx-0 lg:mt-0 lg:w-[400px]">
        <div className="flex gap-4 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/showroom/shop-front-320.webp" width={320} height={480} decoding="async"
            alt="The front of the shop: a blue Euronics Jyotsna Electrical sign over glass doors"
            className="h-[122px] w-[96px] shrink-0 object-cover object-[50%_38%]" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[19px] leading-tight">Visit our South Ruislip showroom</h2>
            <p className="mt-1.5 text-[14px] leading-snug text-muted">{a.line1}, {a.line2}, <span className="whitespace-nowrap">{a.postcode}</span></p>
            {/* The opening line arrives with the visitor's clock; its space is kept so nothing jumps. */}
            <div className="mt-1.5 min-h-[30px] leading-none"><OpenNow business={business} tone="light" /></div>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-line border-t border-line text-[14.5px] font-semibold text-blue-deep">
          <a href={business.googleMapsDirectionsUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
            Get directions <ArrowRight size={15} aria-hidden className="transition-transform duration-300 group-hover:translate-x-[3px]" />
          </a>
          <a href="#showroom-tour" className={LINK}><Rotate3d size={16} aria-hidden /> See it in 3D</a>
        </div>
      </div>
    </div>
  );
}
