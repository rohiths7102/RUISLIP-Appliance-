import Link from "next/link";
import { Phone } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { telHref, waStockHref } from "@/lib/format";

interface AskTheShopProps {
  heading: string;
  code: string;
  phone: string;
  /** False for a kettle or a filter, which nobody fits. */
  fitted: boolean;
  /** The contact form, for a question that isn't about stock or price. */
  questionHref: string;
}

/**
 * The main action on a product page, right under the price: WhatsApp with the
 * model already typed in, the shop's number beside it. The button says what
 * tapping it gets you; it used to say "WhatsApp us".
 */
export default function AskTheShop({ heading, code, phone, fitted, questionHref }: AskTheShopProps) {
  const button = "flex min-h-[58px] items-center justify-center gap-2.5 rounded-sm px-4 py-2.5 text-center text-[16px] font-bold leading-tight text-white transition-colors";
  return (
    <div className="mb-6">
      <div className="grid gap-3 sm:grid-cols-[3fr_2fr]">
        <a href={waStockHref(heading, fitted)} target="_blank" rel="noopener noreferrer" className={`${button} bg-[#10833f] hover:bg-[#0c6a33]`}>
          <WhatsAppIcon size={21} /> <span>WhatsApp for stock &amp; {fitted ? "fitted price" : "price"}</span>
        </a>
        <a href={telHref(phone)} className={`${button} bg-blue hover:bg-blue-deep`}>
          <Phone size={18} strokeWidth={2.2} aria-hidden className="shrink-0" />
          <span>Call the shop <span className="block whitespace-nowrap text-[14px] font-semibold tabular-nums">{phone}</span></span>
        </a>
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        Quote code <strong className="text-[15px] text-ink">{code}</strong>. Please check stock with us before you visit.{" "}
        <Link href={questionHref} className="font-semibold text-blue-deep underline underline-offset-2 hover:text-blue">Ask another question</Link>
      </p>
    </div>
  );
}
