"use client";
import { useState } from "react";
import Image from "next/image";
import WarrantyBadge from "@/components/WarrantyBadge";

/** Product shots sit on a white tile; multiply blends the box background out. */
export default function ProductGallery({
  images,
  title,
  code,
  fallback,
  warranty,
}: {
  images: string[];
  title: string;
  code: string;
  fallback: string;
  warranty: string;
}) {
  const [active, setActive] = useState(0);
  // Visited shots stay mounted and crossfade on toggle — no white flash on
  // thumbnail clicks; unvisited ones aren't fetched until first viewed.
  const [visited, setVisited] = useState([0]);
  const shots = images.length ? images.slice(0, 8) : [];

  return (
    <div className="lg:sticky lg:top-[96px]">
      {/* On a phone the photo is shorter and the thumbnails one row that slides,
          so the name and price aren't a whole screen further down. */}
      <div className="relative aspect-[5/4] overflow-hidden rounded-[4px] sm:aspect-square border border-ink/10 bg-gradient-to-br from-white to-paper-2">
        {shots.length ? (
          shots.map((src, i) =>
            visited.includes(i) ? (
              // The paper gradient behind shows until onLoad flips data-loaded → fade in.
              // Not the first shot while it's showing: hidden until the page's
              // script ran, it painted 2.4s late (Lighthouse, 28 Sept 2026).
              <Image key={i} src={src} alt={title} fill priority={i === 0} fetchPriority={i === 0 ? "high" : undefined}
                sizes="(max-width: 1024px) 100vw, 560px"
                onLoad={(e) => { e.currentTarget.dataset.loaded = "true"; }}
                className={`shot object-contain p-6 transition-opacity sm:p-14 duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
                  i === 0 && active === 0 ? "" : "opacity-0"} ${i === active ? "data-[loaded]:opacity-100" : ""
                }`} />
            ) : null
          )
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-navy-2 to-navy">
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-sky">{fallback}</span>
          </div>
        )}
        <WarrantyBadge warranty={warranty} />
      </div>

      {/* Code chip sits below the photo, not on it — keeps the shot clean. */}
      <div className="mt-3 inline-flex rounded-sm bg-navy px-3 py-1.5">
        <span className="text-[14px] font-semibold text-white">{code}</span>
      </div>

      {shots.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto [scrollbar-width:none] sm:flex-wrap">
          {shots.map((g, i) => (
            <button
              key={i}
              onClick={() => { setActive(i); setVisited((v) => (v.includes(i) ? v : [...v, i])); }}
              aria-label={`View image ${i + 1} of ${title}`}
              aria-current={i === active}
              className={`h-[74px] w-[74px] shrink-0 overflow-hidden rounded-[3px] bg-white p-1 transition-colors ${
                i === active ? "border-2 border-blue" : "border border-ink/10 hover:border-blue/50"
              }`}
            >
              <span className="relative block h-full w-full">
                <Image src={g} alt="" fill sizes="74px"
                  onLoad={(e) => { e.currentTarget.dataset.loaded = "true"; }}
                  className="shot object-contain opacity-0 transition-opacity duration-500 ease-[cubic-bezier(.2,.8,.2,1)] data-[loaded]:opacity-100" />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
