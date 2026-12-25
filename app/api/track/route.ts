import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { ADMIN_PATH } from "@/lib/admin-config";
import { cleanPostcode } from "@/lib/order/postcode";
export const dynamic = "force-dynamic";

/**
 * First-party analytics beacon. Records what the owner asked to see:
 *   page_view       — a page was shown (with, on arrival, the referring host)
 *   call_click      — someone pressed a "Call" button (with the page / product)
 *   whatsapp_click  — someone pressed a WhatsApp button (with the page / product)
 *   postcode_check  — someone checked delivery to their postcode; only its first
 *                     half is kept (HA4), as a whole one can be a single house
 *   search          — a search-box term (in `path`), whether anything matched
 *                     (in `isLocal`), and the product picked (in `productSlug`)
 *
 * Deliberately anonymous: no cookies, no IP stored, no user agent. Analytics
 * must NEVER break the customer experience, so every path out of here is a
 * quiet 204 — including when the database is down.
 */
const TYPES = new Set(["call_click", "whatsapp_click", "postcode_check", "page_view", "search"]);

/** A search term as stored: lower case, one line, short — and never a phone
 *  number or email address someone typed into the box by mistake. */
const searchTerm = (raw: unknown): string => {
  const s = String(raw || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 80);
  if (s.length < 2 || s.includes("@") || /\d{10,}/.test(s.replace(/[\s()+.-]/g, ""))) return "";
  return s;
};

/**
 * Traffic tags the site itself stamps (lib/ad-source): the literal "google-ads"
 * for a paid click — the only value the Ads page counts — or the campaign's
 * utm_source. This beacon is public, so a free-text field would let anyone
 * invent channels in the owner's numbers, and he steers real ad spend by them.
 * Anything that isn't shaped like a tag we issue is stored as unattributed
 * rather than taken at its word.
 */
const AD_SOURCE = /^[a-z0-9][a-z0-9._-]{0,39}$/;
const normaliseSource = (raw: unknown): string => {
  const s = String(raw || "").trim().toLowerCase();
  return AD_SOURCE.test(s) ? s : "";
};

/** The owner's own back-office pages aren't traffic, whatever the admin's public path. */
const isBackOffice = (p: string) => ["/admin", `/${ADMIN_PATH}`].some((a) => p === a || p.startsWith(`${a}/`));

/** Crawlers, headless browsers and scripts: not visitors, so never counted. */
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|python|curl|wget|playwright|puppeteer|phantom|selenium|httpclient|axios|node-fetch|go-http|java\/|scrapy|preview/i;

/** A Vercel preview shares the live database, and whoever is trying one out is not a customer. */
const IS_PREVIEW = process.env.VERCEL_ENV === "preview";

export async function POST(req: Request) {
  if (IS_PREVIEW) return new NextResponse(null, { status: 204 });
  // Analytics never surfaces errors — over-limit is a silent 204, not a 429.
  if (!rateLimit("track", clientIp(req), 60, 60_000).ok) return new NextResponse(null, { status: 204 });
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOT_UA.test(ua)) return new NextResponse(null, { status: 204 });

  const b = await req.json().catch(() => null);
  if (!b || !TYPES.has(b.type) || isBackOffice(String(b.path || ""))) return new NextResponse(null, { status: 204 });
  const term = b.type === "search" ? searchTerm(b.query) : "";
  if (b.type === "search" && !term) return new NextResponse(null, { status: 204 });

  try {
    const db = await getPrisma();
    await db.trackedEvent.create({
      data: {
        type: b.type,
        path: b.type === "search" ? term : String(b.path || "").slice(0, 200),
        productSlug: String(b.productSlug || "").slice(0, 120),
        postcode: cleanPostcode(b.postcode).split(" ")[0],
        isLocal: b.type === "search" ? (typeof b.found === "boolean" ? b.found : null) : typeof b.isLocal === "boolean" ? b.isLocal : null,
        source: normaliseSource(b.source),
        referrer: /^[a-z0-9.-]{1,100}$/i.test(String(b.referrer || "")) ? String(b.referrer).toLowerCase() : "",
        landing: b.type === "page_view" && b.landing === true,
      },
    });
  } catch { /* analytics never surfaces errors */ }
  return new NextResponse(null, { status: 204 });
}
