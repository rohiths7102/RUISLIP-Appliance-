import { NextResponse, after } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getBusiness } from "@/lib/repo";
import { rateLimit, clientIp, tooMany } from "@/lib/rate-limit";
import { cleanLines, quoteBasket, snapshotOf } from "@/lib/order/quote";
import { checkDelivery } from "@/lib/order/postcode";
import { readCustomer, readJson, sameOrigin } from "@/lib/order/request";
import { sendOrderAlerts } from "@/lib/order/alerts";
export const dynamic = "force-dynamic";
export const maxDuration = 30; // the alerts run after the reply

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TRIES = 12; // per address per 10 minutes, mistakes in the form included
const CONTACT_LIMIT_PER_HOUR = 5;
const ALERT_LIMIT_PER_HOUR = 30; // all customers together; beyond it orders are still saved and still emailed to the shop
const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status });

/**
 * POST: an order REQUEST from the basket. No payment, no contract: it is saved as
 * an enquiry (source "basket"), the shop is alerted, and the owner checks stock,
 * gives a date and sends their own payment link. Prices, services and delivery are
 * all worked out again here; if they differ from what the customer was looking at
 * (`shownTotal`) nothing is saved and the new figures go back for them to see.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);
  const gate = rateLimit("order", clientIp(req), TRIES, 10 * 60_000);
  if (!gate.ok) return tooMany(gate.retryAfter, "Too many tries. Please call the shop, or try again shortly.");
  const b = await readJson(req);
  if (!b) return fail("Bad request");
  // Honeypot: bots fill the hidden field. Never a pretend success, in case a browser filled it for a real customer.
  if (b.extra) return fail("That didn't send. Please call the shop and we'll take it by phone.");

  const requestId = String(b.requestId || "");
  if (!UUID.test(requestId)) return fail("Bad request");
  const who = readCustomer(b);
  if (!who.ok) return fail(who.error, 400, { field: who.field });
  const lines = cleanLines(b.lines);
  if (!lines.length) return fail("Your basket is empty.");

  const delivery = await checkDelivery(b.postcode);
  if (delivery.status === "unknown") return fail("We don't recognise that postcode. Please check it, or call the shop.", 400, { field: "postcode" });
  if (delivery.status === "outside") return fail("That address is outside our delivery area. Please call the shop and we'll see what we can do.", 400, { field: "postcode" });

  // The browser makes the id, so a double click or a retry is the same order, not a second one.
  const id = `ord_${requestId.toLowerCase()}`;
  const ref = `KA-${requestId.slice(0, 8).toUpperCase()}`;
  const { customer } = who;
  try {
    const db = await getPrisma();
    if (await db.enquiry.findUnique({ where: { id }, select: { id: true } })) return NextResponse.json({ ok: true, ref });

    const quote = await quoteBasket(db, lines, delivery);
    if (quote.missing.length || quote.total !== Number(b.shownTotal)) {
      return fail("Something in your basket has changed. Please check it and send again.", 409, { quote });
    }
    // The in-memory limiter is per server instance; this one holds across all of them.
    const lastHour = { source: "basket", createdAt: { gte: new Date(Date.now() - 3_600_000) } };
    const recent = await db.enquiry.count({ where: { ...lastHour, OR: [{ email: customer.email }, { phone: customer.phone }] } });
    if (recent >= CONTACT_LIMIT_PER_HOUR) return tooMany(3600, "We already have several requests from you. Please call the shop.");

    const { phone } = await getBusiness();
    const order = snapshotOf(ref, quote, delivery);
    const first = order.lines[0];
    try {
      await db.enquiry.create({ data: {
        id, source: "basket", name: customer.name, email: customer.email, phone: customer.phone,
        address: customer.address, postcode: delivery.postcode, order,
        message: customer.notes || `Order request ${ref}`,
        productCode: first.code, productTitle: order.lines.length > 1 ? `${first.title} + ${order.lines.length - 1} more` : first.title,
        gclid: /^[A-Za-z0-9_-]{10,200}$/.test(String(b.gclid || "")) ? String(b.gclid) : "",
        adSource: /^[a-z0-9][a-z0-9._-]{0,39}$/.test(String(b.adSource || "")) ? String(b.adSource) : "",
      } });
    } catch (e) {
      if ((e as { code?: string })?.code === "P2002") return NextResponse.json({ ok: true, ref }); // the same click, twice at once
      throw e;
    }
    // Saved. Alerts go after the reply, and how they went is kept on the order.
    after(async () => {
      let alertNote = "Alerts failed (the site could not send them)";
      try {
        const flood = (await db.enquiry.count({ where: lastHour })) > ALERT_LIMIT_PER_HOUR;
        alertNote = await sendOrderAlerts(order, customer, phone, flood);
      } catch (e) { console.error("order: alerts failed", ref, e); }
      await db.enquiry.update({ where: { id }, data: { alertNote } }).catch((e: unknown) => console.error("order: alert note not saved", ref, e));
    });
    return NextResponse.json({ ok: true, ref });
  } catch (e) {
    console.error("order: could not save", e);
    return fail("We couldn't send your order request. Please call the shop and we'll take it by phone.", 500);
  }
}
