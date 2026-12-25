import type { ReactNode } from "react";
import { energyClassOf, energyTone } from "@/lib/energy";
import { keyFactsOf, type KeyFact } from "@/lib/key-specs";
import type { Product } from "@/lib/types";

// Same tone tokens the card's EU-label arrow uses (components/ProductCard.tsx).
const TONE_BG = { success: "bg-success", warning: "bg-warning", danger: "bg-danger" } as const;

interface FactProps { label: string; children: ReactNode }
const Fact = ({ label, children }: FactProps) => (
  <div className="min-w-[88px] flex-1 px-3 py-3 sm:px-4">
    <dt className="text-[13px] leading-tight text-muted">{label}</dt>
    <dd className="mt-1 text-[16px] font-semibold leading-tight tabular-nums text-ink">{children}</dd>
  </div>
);
const facts = (list: KeyFact[]) => list.map((f) => <Fact key={f.label} label={f.label}>{f.value}</Fact>);

interface KeySpecsProps { product: Pick<Product, "title" | "category" | "subcategory" | "specifications"> }

/**
 * Capacity, spin, energy and size, directly under the heading. They were only
 * in a table of up to eighty supplier rows further down.
 *
 * Shows what the catalogue has and nothing in place of what it hasn't: about
 * five in six products carry no specifications at all (lib/key-specs.ts).
 */
export default function KeySpecs({ product }: KeySpecsProps) {
  const { facts: main, size } = keyFactsOf(product);
  const energy = energyClassOf(product.specifications);
  if (!main.length && !size.length && !energy) return null;
  const row = "flex flex-wrap divide-x divide-ink/10";
  return (
    <div className="mb-5 divide-y divide-ink/10 rounded-[4px] border border-ink/15 bg-card">
      {(main.length > 0 || energy) && (
        <dl className={row}>
          {facts(main)}
          {energy && (
            <Fact label="Energy rating">
              <span className={`inline-block rounded-sm px-2 py-0.5 text-[14px] font-bold text-white ${TONE_BG[energyTone(energy)]}`}>{energy}</span>
            </Fact>
          )}
        </dl>
      )}
      {size.length > 0 && <dl className={row}>{facts(size)}</dl>}
    </div>
  );
}
