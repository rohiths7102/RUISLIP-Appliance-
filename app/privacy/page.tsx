import type { Metadata } from "next";
import Link from "next/link";
import { getBusiness } from "@/lib/repo";
import { telHref } from "@/lib/format";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Privacy & Cookies",
  description:
    "How Jyotsna Electrical (Euronics Ruislip) uses the personal details you give us through the enquiry form or over the phone, how long we keep them, and what cookies this site sets.",
  alternates: { canonical: "/privacy" },
};

/**
 * UK GDPR Article 13 notice for the only personal data this site collects: the
 * enquiry form (name, phone, optional email, message — see ContactForm.tsx and
 * app/api/enquiries/route.ts, stored on the Enquiry table).
 *
 * The cookie section describes the site as actually built: ConsentAnalytics
 * shows its banner for Google Analytics (NEXT_PUBLIC_GA_ID) and Google Ads
 * measurement (lib/google-ads.ts), and the gtag scripts are gated behind an
 * explicit "granted" choice — so a visitor who declines gets no cookies
 * beyond the admin session. Keep this page honest if that
 * component changes.
 */

const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mb-3 mt-10 font-display text-[22px] text-navy">{children}</h2>
);
const P = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-3.5 text-[15px] leading-[1.75] text-[#44586f]">{children}</p>
);

export default async function PrivacyPage() {
  const b = await getBusiness();
  const addr = `${b.address.line1}, ${b.address.line2}, ${b.address.county}, ${b.address.postcode}`;
  return (
    <div className="container-x max-w-[820px] py-14">
      <p className="mb-3 font-mono text-[10.5px] uppercase tracking-[0.22em] text-blue-deep">Legal</p>
      <h1 className="mb-4 font-display text-[clamp(30px,4vw,42px)] leading-tight text-navy">Privacy &amp; Cookies</h1>
      <P>
        This notice explains what {b.businessName} does with your personal information. We keep it short
        because we collect very little: we take no payment online, so we never take card details through this site.
      </P>

      <H>Who is responsible</H>
      <P>
        {b.businessName}, {addr}, is the data controller. Contact us on{" "}
        <a href={telHref(b.phone)} className="font-semibold text-blue-deep underline underline-offset-4">{b.phone}</a>
        {b.email ? <> or <a href={`mailto:${b.email}`} className="font-semibold text-blue-deep underline underline-offset-4">{b.email}</a></> : null}.
        {b.companyNumber ? ` Company number ${b.companyNumber}.` : ""}
      </P>

      <H>What we collect, and why</H>
      <P>
        <strong className="text-ink">Enquiries.</strong> When you use the enquiry form we collect your name and
        phone number, your email address if you give one, your message, and the product you were looking at. We
        use it only to answer you and to arrange any sale, delivery or service that follows. The lawful basis is
        our legitimate interest in responding to a request you made of us, and performance of a contract once
        you order.
      </P>
      <P>
        <strong className="text-ink">Order requests.</strong> When you send us your basket we collect your name, phone
        number, email and delivery address, any note you add, and the products and services you chose. We use them
        only to check stock, arrange delivery and send you a payment link. The lawful basis is taking the steps you
        asked for before a contract. Your basket itself stays in your own browser until you send it. To work out the
        distance, we send your postcode, and nothing else, to postcodes.io.
      </P>
      <P>
        <strong className="text-ink">Delivery checks.</strong> When you check delivery to your postcode, we send it, and
        nothing else, to postcodes.io to work out the distance. We record only its first half (HA4, for example), to see
        which areas people ask about.
      </P>
      <P>
        <strong className="text-ink">Price-drop alerts.</strong> If you ask us to email you when a product's price
        drops, we keep your email address, the product and its price that day. We send one email if the price
        falls and then delete your address; if it hasn't fallen after 180 days we delete it anyway. Every alert
        email has a link to stop it. The lawful basis is your consent, which you can withdraw at any time.
      </P>
      <P>
        <strong className="text-ink">Phone calls and WhatsApp.</strong> If you call or message us we may note the same
        details so we can quote, order a part or book a delivery.
      </P>
      <P>
        We do not use your details for marketing unless you ask us to, we do not sell or share them with anyone
        for their own marketing, and there is no automated decision-making.
      </P>

      <H>Who else sees it</H>
      <P>
        Only our staff, and the suppliers who run the systems behind this site: our website host and database
        provider, the services that deliver our order alerts (Resend for email, Meta for WhatsApp), the AI services that write the chat assistant&apos;s answers (Groq, with Google as a back-up),
        and — where an appliance is delivered or installed by a supplier or manufacturer — that
        company, so they can complete your order. Each is bound to keep your data confidential and to use it
        only on our instructions.
      </P>

      <H>How long we keep it</H>
      <P>
        Chat assistant conversations are kept for 12 months and then deleted.
        Enquiries that do not lead to a sale are kept for up to 24 months and then deleted. Where you buy from
        us, we keep the sale record for six years, which is the period HMRC requires and which matches the
        guarantee and statutory-rights window.
      </P>

      <H>Your rights</H>
      <P>
        You can ask us for a copy of the information we hold about you, ask us to correct or delete it, object
        to our using it, or ask us to restrict how we use it. Just call or email — we will respond within one
        month and there is no charge. If you are not satisfied you can complain to the Information
        Commissioner&apos;s Office at ico.org.uk or on 0303 123 1113.
      </P>

      <H>Cookies</H>
      <P>
        This site asks before setting any Google cookies. They let us see which pages help customers and
        whether a visit came from one of our Google ads (so we know if a call or enquiry followed); they are
        never used to show you adverts elsewhere. Google's measurement tag loads on every page in Google&apos;s
        &quot;consent mode&quot;: until you choose &quot;Accept&quot; it sets no cookies and sends Google only anonymous,
        cookieless signals (for example that a page was viewed or the call button pressed), with ad-click
        identifiers removed, which Google uses to estimate how well our ads work. Choosing &quot;No thanks&quot; keeps it
        that way — the site then sets no cookies apart from the sign-in cookie used by shop staff in the admin
        area, which is strictly necessary and needs no consent.
      </P>

      <P>
        Separately, the site counts visits anonymously: which page was shown and, when you arrive, which website
        sent you (for example Google or ChatGPT). It also counts taps on our call and WhatsApp buttons, and the
        areas people check delivery to, without knowing who you are. This uses no cookies and records nothing that identifies you.
        If you accepted cookies and then send us an enquiry, we note which Google ad (if any) brought you, so that
        if you go on to buy we can tell Google that ad worked. Declining cookies means this is never recorded.
      </P>

      <P>
        <strong className="text-ink">The chat assistant.</strong> What you type into the &quot;Ask us&quot; chat is sent to
        our AI service to write the answer, and saved with that answer, the page you were on and (if you came from
        an advert) which kind, so we can check the assistant tells customers the right thing and see what people
        ask about. We do not record who you are: no IP address or cookie, and no name or contact details unless you
        type them in, so please don&apos;t share personal details there; for anything about an order, call us.
      </P>

      <P>
        See also our{" "}
        <Link href="/terms" className="font-semibold text-blue-deep underline underline-offset-4">Terms &amp; Conditions</Link>.
      </P>

      <p className="mt-10 border-t border-line pt-5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
        Provided as a starting point and not legal advice — please review before relying on it.
      </p>
    </div>
  );
}
