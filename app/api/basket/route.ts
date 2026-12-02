import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { rateLimit, clientIp, tooMany } from "@/lib/rate-limit";
import { cleanLines, quoteBasket } from "@/lib/order/quote";
import { checkDelivery } from "@/lib/order/postcode";
import { readJson, sameOrigin } from "@/lib/order/request";
export const dynamic = "force-dynamic";

/** POST { lines, postcode? }: the basket priced by the server, with delivery when a postcode is given. Saves nothing. */
export async function POST(req: Request) {
  const gate = rateLimit("basket", clientIp(req), 60, 60_000);
  if (!gate.ok) return tooMany(gate.retryAfter, "Too many requests; please try again in a minute.");
  if (!sameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const b = await readJson(req);
  if (!b) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    const delivery = b.postcode ? await checkDelivery(b.postcode) : null;
    return NextResponse.json(await quoteBasket(await getPrisma(), cleanLines(b.lines), delivery), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("basket: quote failed", e);
    return NextResponse.json({ error: "We couldn't price your basket just now. Please try again, or call the shop." }, { status: 500 });
  }
}
