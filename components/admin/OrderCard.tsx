import { Notice } from "@/components/admin/ui";
import { formatPrice } from "@/lib/format";
import type { OrderSnapshot } from "@/lib/order/quote";

const money = (n: number | null): string => (n === null ? "to confirm" : formatPrice(n));

interface OrderCardProps { order: OrderSnapshot; address: string; postcode: string; alertNote: string }
/** A basket order request, as it was priced when the customer sent it. */
export default function OrderCard({ order, address, postcode, alertNote }: OrderCardProps) {
  const d = order.delivery;
  return (
    <section aria-label={`Order request ${order.ref}`} className="mt-3 rounded-xl border border-line p-4 text-[13.5px]">
      <h3 className="mb-2 font-semibold">Order request {order.ref}</h3>
      <ul className="divide-y divide-line">
        {order.lines.map((l) => (
          <li key={l.slug} className="py-2">
            <div className="flex justify-between gap-4">
              <a href={`/products/${l.slug}`} target="_blank" rel="noreferrer" className="hover:text-blue-deep">{l.qty} x {l.title} <span className="font-mono text-[11px] text-ink/70">({l.code})</span></a>
              <span className="shrink-0 tabular-nums">{money(l.price)}</span>
            </div>
            {l.services.map((s) => <div key={s.label} className="flex justify-between gap-4 pl-4 text-muted"><span>{s.label}</span><span className="tabular-nums">{money(s.price)}</span></div>)}
          </li>
        ))}
        <li className="flex justify-between gap-4 py-2"><span>Delivery{d.status === "ok" ? `, ${d.miles} miles` : ""}</span><span className="tabular-nums">{d.status === "ok" ? (d.price ? formatPrice(d.price) : "free") : "to confirm"}</span></li>
        <li className="flex justify-between gap-4 pt-2 font-semibold"><span>Total{order.toConfirm ? " so far" : ""}</span><span className="tabular-nums">{formatPrice(order.total)}</span></li>
      </ul>
      <p className="mt-3"><span className="text-muted">Deliver to:</span> {address}, {postcode}</p>
      <p className="mt-1 text-[12px] text-muted">Put the delivery date and your payment link in the notes below, then press Draft with AI to write the reply.</p>
      {/not set up|failed|^$/.test(alertNote) ? <Notice tone="warning" className="mt-3">{alertNote || "No alert is recorded for this order. Reload in a minute; if this stays, nobody was messaged about it."}</Notice> : <p className="mt-1 text-[12px] text-muted">{alertNote}</p>}
    </section>
  );
}
