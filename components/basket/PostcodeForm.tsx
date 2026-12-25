import type { ReactNode } from "react";

interface PostcodeFormProps {
  id: string;
  label: string;
  value: string;
  onChange: (postcode: string) => void;
  onCheck: () => void;
  checking: boolean;
  /** What the last check found; read out when it changes. */
  children: ReactNode;
}

/** The delivery postcode box, the same on the product page and in the basket. */
export default function PostcodeForm({ id, label, value, onChange, onCheck, checking, children }: PostcodeFormProps) {
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) onCheck(); }}>
        <label htmlFor={id} className="mb-1.5 block text-[14px] font-semibold">{label}</label>
        <div className="flex gap-2">
          <input id={id} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="postal-code" placeholder="HA4 0QP" maxLength={10} aria-describedby={`${id}-result`}
            className="min-h-11 min-w-0 flex-1 rounded-sm border border-ink/20 bg-white px-3 py-2.5 text-[16px] uppercase outline-none placeholder:normal-case focus:border-blue" />
          <button type="submit" className="min-h-11 min-w-[108px] rounded-sm bg-blue px-4 text-[14px] font-bold text-white transition-colors hover:bg-blue-deep">{checking ? "Checking…" : "Check"}</button>
        </div>
      </form>
      <p id={`${id}-result`} aria-live="polite" className="mt-2 text-[14px] leading-relaxed text-muted">{children}</p>
    </>
  );
}
