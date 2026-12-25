import Link from "next/link";
import { Truck } from "lucide-react";
import { SERVICE_PRICES } from "@/lib/service-prices";

/**
 * Delivery, fitting and recycling costs, beside the price.
 *
 * The site review (Dec 2026) found these scattered: delivery and fitting named
 * at the top of a product page, recycling and the upstairs charge only below a
 * long specification table. A customer deciding whether to ring the shop was
 * reading half the cost. This puts the lines that apply to THIS appliance where
 * the decision is made; the full list stays on /delivery-services.
 *
 * With no department matched, only the lines that apply to everything are
 * shown — a television must not be quoted a washing-machine fitting price.
 */
export default function FittedPrice({ dept }: { dept?: string }) {
  const items = SERVICE_PRICES.flatMap((g) => g.items)
    .filter((i) => (i.depts ? dept !== undefined && i.depts.includes(dept) : true));
  if (!items.length) return null;

  return (
    <div className="mb-6 overflow-hidden rounded-[4px] border border-ink/12 bg-card">
      <div className="flex items-center gap-2.5 border-b border-ink/10 px-[18px] py-3">
        <Truck size={16} className="shrink-0 text-blue-deep" strokeWidth={2.1} />
        <h2 className="font-display text-[15.5px] leading-none">Delivery, fitting and recycling</h2>
      </div>

      <dl className="divide-y divide-ink/8 px-[18px]">
        {items.map((i) => (
          <div key={i.what} className="flex items-baseline justify-between gap-5 py-2.5">
            <dt className="text-[13px] leading-snug text-[#44586f]">{i.what}</dt>
            <dd className="shrink-0 text-[13.5px] font-semibold tabular-nums text-ink">{i.price}</dd>
          </div>
        ))}
      </dl>

      {/* The charge that cannot be printed: it depends on where they are and
          how the appliance gets in. Asking for both is what turns this into a
          real quote rather than a price list. */}
      <p className="border-t border-ink/10 bg-paper px-[18px] py-3 text-[12.5px] leading-relaxed text-muted">
        Tell us your postcode and how we get in — stairs, lift, parking — and we&apos;ll confirm the
        fitted total before you commit.{" "}
        <Link href="/delivery-services#prices" className="font-semibold text-blue-deep underline underline-offset-2 hover:text-blue">
          All our service prices
        </Link>
      </p>
    </div>
  );
}
