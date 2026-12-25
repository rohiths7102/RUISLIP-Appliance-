import { leadValue } from "@/lib/order/quote";
import { NextResponse } from "next/server";
import { adsApiConfigured, uploadSale } from "@/lib/google-ads-api";
import { getAdmin, requireAdminApi } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { isByHand, possibleCodes, readHandEnquiry } from "@/lib/leads";
import { readJson } from "@/lib/order/request";
export const dynamic = "force-dynamic";

const pick = (o: any, ks: string[]) => Object.fromEntries(ks.map((k) => [k, o?.[k]]));

export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getPrisma();
  return NextResponse.json(await db.enquiry.findMany({ orderBy: { createdAt: "desc" } }));
}

/** What the audit log keeps of a typed-in enquiry: nothing about the customer. */
const HAND_AUDIT = ["source", "productCode", "status"];

/** A WhatsApp or phone enquiry, typed in by the shop: the website never sees those conversations. */
export async function POST(req: Request): Promise<Response> {
  const gate = await requireAdminApi(req);
  if ("response" in gate) return gate.response;
  const read = readHandEnquiry(await readJson(req));
  if (!read.ok) return NextResponse.json({ error: read.error }, { status: 400 });

  const db = await getPrisma();
  const codes = possibleCodes(read.enquiry.message);
  const named: { productCode: string; title: string }[] = codes.length
    ? await db.product.findMany({ where: { productCode: { in: codes } }, select: { productCode: true, title: true } })
    : [];
  const product = [...named].sort((a, b) => codes.indexOf(a.productCode) - codes.indexOf(b.productCode))[0];
  // "Contacted", not "new": the shop has spoken to them, so nothing should nag it to reply.
  const lead = await db.enquiry.create({
    data: { ...read.enquiry, status: "contacted", productCode: product?.productCode ?? "", productTitle: product?.title ?? "" },
  });
  await writeAudit(db, {
    entityType: "enquiry", entityId: lead.id, action: "create", changedFields: ["source", "status"],
    previousValue: {}, newValue: pick(lead, HAND_AUDIT), changedBy: gate.admin.email,
  });
  return NextResponse.json(lead, { status: 201 });
}

/** Takes out an enquiry the shop typed in twice or by mistake: it would skew "became orders". What a customer sent stays. */
export async function DELETE(req: Request): Promise<Response> {
  const gate = await requireAdminApi(req);
  if ("response" in gate) return gate.response;
  const db = await getPrisma();
  const lead = await db.enquiry.findUnique({ where: { id: new URL(req.url).searchParams.get("id") ?? "" } });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isByHand(lead.source)) return NextResponse.json({ error: "Only an enquiry added by the shop can be deleted." }, { status: 403 });
  await db.enquiry.delete({ where: { id: lead.id } });
  await writeAudit(db, {
    entityType: "enquiry", entityId: lead.id, action: "delete", changedFields: ["*"],
    previousValue: pick(lead, HAND_AUDIT), newValue: {}, changedBy: gate.admin.email,
  });
  return NextResponse.json({ ok: true });
}

/** Pipeline stages. "closed" is the legacy value — kept readable, mapped to won in the UI. */
const STATUSES = ["new", "contacted", "quoted", "won", "lost", "closed"];

export async function PATCH(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!b.id) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (b.status !== undefined) {
    if (!STATUSES.includes(b.status)) return NextResponse.json({ error: "Bad status" }, { status: 400 });
    data.status = b.status;
  }
  if (b.notes !== undefined) data.notes = String(b.notes).slice(0, 4000);
  if (b.quotedPrice !== undefined) {
    if (b.quotedPrice === null || b.quotedPrice === "") data.quotedPrice = null;
    else {
      const n = Number(b.quotedPrice);
      if (!Number.isFinite(n) || n < 0) return NextResponse.json({ error: "Quoted price must be a number" }, { status: 400 });
      data.quotedPrice = n;
    }
  }
  // The mailto/copy path can't observe the send, so the UI reports it explicitly.
  if (b.markEmailed) {
    data.lastEmailedAt = new Date();
  }
  if (b.aiDraftSubject !== undefined) data.aiDraftSubject = String(b.aiDraftSubject).slice(0, 300);
  if (b.aiDraftBody !== undefined) data.aiDraftBody = String(b.aiDraftBody).slice(0, 8000);
  if (!Object.keys(data).length) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  const db = await getPrisma();
  const existing = await db.enquiry.findUnique({ where: { id: b.id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // What was quoted, and when it was said, has to be reconstructable if a customer
  // disputes it months later — so a real change is never written without a log row.
  const changed = Object.keys(data).filter((k) => !Object.is(data[k], existing[k]));
  if (!changed.length) return NextResponse.json(existing);

  const updated = await db.enquiry.update({ where: { id: b.id }, data });
  await writeAudit(db, {
    entityType: "enquiry", entityId: b.id, action: "update", changedFields: changed,
    previousValue: pick(existing, changed), newValue: pick(updated, changed), changedBy: admin.email,
  });

  // Won, and it came from a Google Ads click: tell Google Ads it became a sale,
  // with its value, once (saleReportedAt). A failed report retries on the next
  // save. Best-effort — the pipeline update has already saved.
  if (updated.status === "won" && updated.gclid && !updated.saleReportedAt && adsApiConfigured()) {
    try {
      const value = leadValue(updated);
      await uploadSale(db, { gclid: updated.gclid, value });
      const reported = await db.enquiry.update({ where: { id: b.id }, data: { saleReportedAt: new Date() } });
      await writeAudit(db, {
        entityType: "google-ads", entityId: "6099368375", action: "ads:sale_reported", changedFields: ["conversion"],
        previousValue: {}, newValue: { enquiryId: b.id, value }, changedBy: admin.email,
      });
      return NextResponse.json(reported);
    } catch (e) {
      console.error("sale upload", e);
    }
  }
  return NextResponse.json(updated);
}
