import { energyClassOf, energyTone } from "@/lib/energy";
import { keyFactsOf } from "@/lib/key-specs";

// Same tone tokens the card's EU-label arrow uses (components/ProductCard.tsx).
const TONE_BG = { success: "bg-success", warning: "bg-warning", danger: "bg-danger" } as const;

/**
 * Load, spin, capacity, size and energy — directly under the heading.
 *
 * The review asked for these "just below" the product name, because today they
 * are buried in a specification table of eighty supplier rows. Only facts the
 * catalogue actually carries are shown (see lib/key-specs.ts for why the label
 * list is an exact allowlist); most products have no specifications at all, so
 * this renders nothing rather than a row of blanks.
 */
export default function KeySpecs({ specifications }: { specifications: unknown }) {
  const facts = keyFactsOf(specifications);
  const energy = energyClassOf(specifications);
  if (!facts.length && !energy) return null;

  return (
    <dl className="mb-5 flex flex-wrap items-center gap-x-7 gap-y-2.5">
      {facts.map((f) => (
        <div key={f.label} className="flex items-baseline gap-2">
          <dt className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">{f.label}</dt>
          <dd className="text-[14.5px] font-semibold tabular-nums text-ink">{f.value}</dd>
        </div>
      ))}
      {energy && (
        <div className="flex items-center gap-2">
          <dt className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">Energy</dt>
          <dd>
            <span className={`rounded-sm px-2 py-[3px] text-[11.5px] font-bold leading-none text-white ${TONE_BG[energyTone(energy)]}`}>
              {energy}
            </span>
          </dd>
        </div>
      )}
    </dl>
  );
}
