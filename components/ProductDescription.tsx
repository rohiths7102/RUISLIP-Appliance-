import { Check, Plus } from "lucide-react";
import type { Feature } from "@/lib/product-copy";

const FIRST = 6; // the rest open on request: some models have sixteen

const FeatureGrid = ({ features }: { features: Feature[] }) => (
  <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
    {features.map((f) => (
      <div key={f.title + f.text}>
        {f.title && <h3 className="mb-1 text-[16px] font-semibold leading-snug text-ink">{f.title}</h3>}
        <p className="text-[15px] leading-relaxed text-[#44586f]">{f.text}</p>
      </div>
    ))}
  </div>
);

interface ProductDescriptionProps { intro: string[]; features: Feature[] }

/** What the maker says about the product, as lib/product-copy.ts leaves it: whole sentences, headed. */
export default function ProductDescription({ intro, features }: ProductDescriptionProps) {
  const described = features.filter((f) => f.text), named = features.filter((f) => !f.text);
  if (!intro.length && !features.length) return null;
  const more = described.slice(FIRST);
  return (
    <section aria-labelledby="description" className="container-x pt-14">
      <h2 id="description" className="mb-5 font-display text-display-3 font-normal">Description</h2>
      <div className="max-w-4xl space-y-7">
        {intro.length > 0 && (
          <div className="space-y-3 text-[16px] leading-[1.7] text-[#44586f]">{intro.map((t) => <p key={t}>{t}</p>)}</div>
        )}
        {described.length > 0 && <FeatureGrid features={described.slice(0, FIRST)} />}
        {more.length > 0 && (
          <details className="group border-t border-ink/10 pt-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-semibold text-blue-deep hover:text-blue [&::-webkit-details-marker]:hidden">
              <Plus size={17} aria-hidden className="transition-transform group-open:rotate-45" />
              <span className="group-open:hidden">Show {more.length} more feature{more.length === 1 ? "" : "s"}</span>
              <span className="hidden group-open:inline">Show fewer</span>
            </summary>
            <div className="pt-4"><FeatureGrid features={more} /></div>
          </details>
        )}
        {named.length > 0 && (
          <ul className="grid gap-x-10 gap-y-2 text-[15px] text-ink md:grid-cols-2">
            {named.map((f) => (
              <li key={f.title} className="flex items-start gap-2.5"><Check size={16} aria-hidden className="mt-1 shrink-0 text-success" />{f.title}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
