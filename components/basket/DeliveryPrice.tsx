"use client";
import { useRef, useState } from "react";
import { beacon } from "@/components/CallTracker";
import { adSource } from "@/lib/ad-source";
import type { DeliveryCheck } from "@/lib/order/postcode";
import type { Quote } from "@/lib/order/quote";
import { FREE_DELIVERY_MILES, MAX_DELIVERY_MILES, SERVICE_AMOUNTS } from "@/lib/service-prices";
import DeliveryMessage from "./DeliveryMessage";
import PostcodeForm from "./PostcodeForm";

interface DeliveryPriceProps {
  phone: string;
  label?: string;
  /** The product being looked at; left out on the homepage. */
  slug?: string;
  onChecked?: (check: DeliveryCheck | null) => void;
}

/** What delivery costs, on the homepage and the product page: the rule, then the customer's own postcode priced by the server. */
export default function DeliveryPrice({ phone, label = "Your postcode", slug, onChecked }: DeliveryPriceProps) {
  const [postcode, setPostcode] = useState("");
  const [check, setCheck] = useState<DeliveryCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const asked = useRef(0);
  const show = (d: DeliveryCheck | null) => { setCheck(d); onChecked?.(d); };

  async function ask() {
    const turn = ++asked.current, typed = postcode.trim().toUpperCase();
    setChecking(true);
    const r = await fetch("/api/basket", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: [], postcode: typed }) }).catch(() => null);
    const quote: Quote | null = r?.ok ? await r.json().catch(() => null) : null;
    if (turn !== asked.current) return; // the postcode changed, or a newer check is on its way
    setChecking(false);
    const found = quote?.delivery ?? ({ status: "unchecked", postcode: typed } as const);
    show(found);
    if (found.status === "unknown") return;
    // The owner's demand map (Admin → Dashboard): which areas ask, and on a product page about which product.
    beacon(JSON.stringify({ type: "postcode_check", postcode: found.postcode, isLocal: found.status === "unchecked" ? undefined : found.status === "ok", path: location.pathname, productSlug: slug, source: adSource() }));
  }

  return (
    <PostcodeForm id="delivery-postcode" label={label} value={postcode} onCheck={() => void ask()} checking={checking}
      onChange={(p) => { asked.current++; setChecking(false); setPostcode(p); if (check) show(null); }}>
      {check ? <DeliveryMessage check={check} phone={phone} />
        : `Delivery is free within ${FREE_DELIVERY_MILES} miles of our shop and £${SERVICE_AMOUNTS.delivery} up to ${MAX_DELIVERY_MILES} miles.`}
    </PostcodeForm>
  );
}
