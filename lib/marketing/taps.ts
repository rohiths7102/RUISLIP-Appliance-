/**
 * A customer getting in touch from the site, as components/CallTracker.tsx
 * records it. WhatsApp is the main button on a product page, so a report that
 * measured interest by call taps alone would read the move to WhatsApp as
 * customers going quiet.
 */
export const CONTACT_TAPS = ["call_click", "whatsapp_click"] as const;

export const isContactTap = (type: string): boolean => (CONTACT_TAPS as readonly string[]).includes(type);

/** When the first WhatsApp tap was counted; null before there is one. Calls had been counted for months by then. */
export async function whatsappCountedSince(db: any): Promise<Date | null> {
  const first = await db.trackedEvent.findFirst({ where: { type: "whatsapp_click" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }).catch(() => null);
  return first?.createdAt ?? null;
}

/**
 * Can taps since `from` be compared with each other? Not when WhatsApp was only
 * counted for part of that time: the new counting would read as new customers.
 * Comparing calls alone would mislead the other way, as people move to WhatsApp.
 */
export const tapsComparable = (countedSince: Date | null, from: Date): boolean => countedSince === null || countedSince <= from;
