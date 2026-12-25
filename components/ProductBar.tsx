import { Phone } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { telHref, waStockHref } from "@/lib/format";

interface ProductBarProps { heading: string; code: string; price: string; phone: string; fitted: boolean }

/**
 * Stays at the foot of the screen while a product page scrolls, with the same
 * two ways to ask as under the price. data-product-bar lifts the chat button
 * clear of it (globals.css): on a phone it used to sit on top of "Call".
 */
export default function ProductBar({ heading, code, price, phone, fitted }: ProductBarProps) {
  const button = "inline-flex min-h-12 items-center justify-center gap-2 rounded-sm px-4 text-[14px] font-bold text-white transition-colors sm:px-5";
  return (
    <div data-product-bar className="cta-up fixed inset-x-0 bottom-0 z-40 border-t border-blue/25 bg-navy/96 backdrop-blur-md">
      <div className="container-x flex items-center justify-between gap-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-paper">{heading}</p>
          <p className="truncate text-[13px] text-sky">{price} · {code}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <a href={waStockHref(heading, fitted)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp us about ${code}`} className={`${button} bg-[#10833f] hover:bg-[#0c6a33]`}>
            <WhatsAppIcon size={19} /> <span className="hidden md:inline">WhatsApp</span>
          </a>
          <a href={telHref(phone)} aria-label={`Call the shop about ${code}`} className={`${button} bg-blue hover:bg-blue-deep`}>
            <Phone size={16} strokeWidth={2.2} aria-hidden /> <span>Call<span className="hidden md:inline"> the shop</span></span>
          </a>
        </div>
      </div>
    </div>
  );
}
