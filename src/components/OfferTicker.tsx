import type { CSSProperties } from "react";

interface OfferTickerProps {
  text: string | null | undefined;
}

/** Scrolling "headline" bar for merchant-entered offers. Empty text renders nothing. */
const OfferTicker = ({ text }: OfferTickerProps) => {
  const offers = (text || "")
    .split(/\r?\n|\|/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (offers.length === 0) return null;

  const duration = Math.min(60, Math.max(14, offers.join(" ").length * 0.3));
  const items = (
    <>
      {offers.map((offer, i) => (
        <span key={i} className="inline-flex items-center gap-6">
          <span>{offer}</span>
          <span aria-hidden="true">✦</span>
        </span>
      ))}
    </>
  );

  return (
    <section
      aria-label={offers.join(" · ")}
      className="overflow-hidden border-b border-border/20 bg-[hsl(var(--foreground))] text-[hsl(var(--background))]"
    >
      <div
        className="offer-marquee flex w-max whitespace-nowrap py-2 text-[11px] md:text-xs font-mono font-semibold tracking-[0.12em] uppercase"
        style={{ "--offer-duration": `${duration}s` } as CSSProperties}
      >
        {/* Each half is at least one viewport wide so even a short headline
            travels across the whole banner, and the -50% loop stays seamless. */}
        <div className="flex shrink-0 min-w-[100vw] items-center justify-around gap-6 px-6">{items}</div>
        <div className="flex shrink-0 min-w-[100vw] items-center justify-around gap-6 px-6" aria-hidden="true">{items}</div>
      </div>
    </section>
  );
};

export default OfferTicker;
