import type { Metadata } from "next";
import { getBusiness } from "@/lib/repo";
import BasketView from "@/components/basket/BasketView";

export const revalidate = 3600;
export const metadata: Metadata = { title: "Your basket", robots: { index: false, follow: true }, alternates: { canonical: "/basket" } };

export default async function BasketPage() {
  const { phone } = await getBusiness();
  return (
    <div className="container-x py-12">
      <h1 className="mb-8 font-display text-display-2">Your basket</h1>
      <BasketView phone={phone} />
    </div>
  );
}
