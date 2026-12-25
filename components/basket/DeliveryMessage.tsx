import { formatPrice, telHref } from "@/lib/format";
import type { DeliveryCheck } from "@/lib/order/postcode";
import { MAX_DELIVERY_MILES } from "@/lib/service-prices";

interface DeliveryMessageProps { check: DeliveryCheck; phone: string }

/** What a postcode check found, in the same words on the homepage, the product page and in the basket. */
export default function DeliveryMessage({ check: d, phone }: DeliveryMessageProps) {
  if (d.status === "ok") return (
    <span className="text-success">We deliver to {d.postcode} {d.price ? `for ${formatPrice(d.price)}` : "free of charge"} ({d.miles} miles from our shop).</span>
  );
  if (d.status === "outside") return (
    <span className="text-danger">
      {d.postcode} is {d.miles === null ? "" : `${d.miles} miles away, `}outside our {MAX_DELIVERY_MILES}-mile delivery area.{" "}
      <a href={telHref(phone)} className="font-semibold underline underline-offset-2">Call {phone}</a> and we&apos;ll see what we can do.
    </span>
  );
  // An empty postcode came back because what was typed isn't a whole one ("HA4").
  if (d.status === "unknown") return (
    <span className="text-danger">{d.postcode ? "We don't recognise that postcode. Please check it." : "Please enter your full postcode, for example HA4 0QP."}</span>
  );
  return <>We couldn&apos;t check {d.postcode} just now. You can carry on, and we&apos;ll confirm delivery with you.</>;
}
