import { useState, useEffect, useCallback, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import type { EmblaCarouselType } from "embla-carousel";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { formatNumber } from "@/lib/format";

interface ImageLightboxProps {
  open: boolean;
  images: string[];
  startIndex?: number;
  onClose: () => void;
  title?: string;
}

const MAX_SCALE = 4;
const DEFAULT_ZOOM = 2.5;

/** Large image viewer: swipe between images, click/tap to zoom, drag to pan while zoomed. */
const ImageLightbox = ({ open, images, startIndex = 0, onClose, title }: ImageLightboxProps) => {
  const count = images.length;
  const clampedStart = Math.min(Math.max(startIndex, 0), Math.max(count - 1, 0));

  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const scaleRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef({
    type: "none" as "none" | "pan" | "pinch",
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
    startDist: 0,
    startScale: 1,
    moved: false,
  });

  const applyScale = useCallback((next: number) => {
    const clamped = Math.min(MAX_SCALE, Math.max(1, next));
    scaleRef.current = clamped;
    setScale(clamped);
    if (clamped === 1) {
      panRef.current = { x: 0, y: 0 };
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const resetZoom = useCallback(() => {
    scaleRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const toggleZoom = useCallback(() => {
    applyScale(scaleRef.current > 1 ? 1 : DEFAULT_ZOOM);
  }, [applyScale]);

  // While zoomed (or pinching with two fingers) Embla must not steal the gesture.
  const watchDrag = useCallback((_api: EmblaCarouselType, evt: Event) => {
    if (scaleRef.current > 1) return false;
    const touches = (evt as TouchEvent).touches;
    return !(touches && touches.length > 1);
  }, []);

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: count > 1, watchDrag });
  const [selected, setSelected] = useState(clampedStart);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => { emblaApi.off("select", onSelect); };
  }, [emblaApi]);

  useEffect(() => {
    if (!open || !emblaApi) return;
    emblaApi.scrollTo(clampedStart, true);
    setSelected(clampedStart);
    resetZoom();
  }, [open, clampedStart, emblaApi, resetZoom]);

  useEffect(() => {
    resetZoom();
  }, [selected, resetZoom]);

  // Reset gesture state when the image changes
  useEffect(() => {
    pointersRef.current.clear();
    gestureRef.current.moved = false;
    gestureRef.current.type = "none";
    setDragging(false);
  }, [selected]);

  const onPointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.currentTarget;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;

    if (pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()];
      gestureRef.current = {
        ...g,
        type: "pinch",
        startDist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        startScale: scaleRef.current,
        moved: true,
      };
      pointersRef.current.forEach((_, id) => {
        try { el.setPointerCapture(id); } catch { /* noop */ }
      });
      return;
    }

    gestureRef.current = {
      type: scaleRef.current > 1 ? "pan" : "none",
      startX: e.clientX,
      startY: e.clientY,
      basePanX: panRef.current.x,
      basePanY: panRef.current.y,
      startDist: 0,
      startScale: scaleRef.current,
      moved: false,
    };
    if (scaleRef.current > 1) {
      try { el.setPointerCapture(e.pointerId); } catch { /* noop */ }
      setDragging(true);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;

    if (pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()];
      if (g.type !== "pinch") {
        gestureRef.current = {
          ...g,
          type: "pinch",
          startDist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
          startScale: scaleRef.current,
          moved: true,
        };
        return;
      }
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      applyScale(g.startScale * (dist / g.startDist));
      g.moved = true;
      return;
    }

    if (g.type === "pan" && scaleRef.current > 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.hypot(dx, dy) > 5) g.moved = true;
      const next = { x: g.basePanX + dx, y: g.basePanY + dy };
      panRef.current = next;
      setPan(next);
    } else if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 8) {
      g.moved = true;
    }
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLImageElement>) => {
    pointersRef.current.delete(e.pointerId);
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    if (pointersRef.current.size === 1 && scaleRef.current > 1) {
      const [p] = [...pointersRef.current.values()];
      gestureRef.current = {
        type: "pan",
        startX: p.x,
        startY: p.y,
        basePanX: panRef.current.x,
        basePanY: panRef.current.y,
        startDist: 0,
        startScale: scaleRef.current,
        moved: true,
      };
    } else if (pointersRef.current.size === 0) {
      setDragging(false);
    }
  };

  const onImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (gestureRef.current.moved) {
      gestureRef.current.moved = false;
      return;
    }
    // Only the actually clicked image toggles zoom
    if (e.currentTarget.dataset.active === "true") toggleZoom();
  };

  const imageHandlers = (isActive: boolean) => isActive
    ? {
        onPointerDown,
        onPointerMove,
        onPointerUp: onPointerEnd,
        onPointerCancel: onPointerEnd,
        onClick: onImageClick,
      }
    : {};

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        aria-describedby={undefined}
        className="w-[95vw] max-w-4xl border-0 bg-transparent p-0 shadow-none [&>button]:bg-background/80 [&>button]:p-2 [&>button]:rounded-sm [&>button]:opacity-80 hover:[&>button]:opacity-100"
      >
        <DialogTitle className="sr-only">{title || "Image"}</DialogTitle>
        {count > 0 && (
          <div className="relative">
            <div className="overflow-hidden rounded-sm" ref={emblaRef}>
              <div className="flex">
                {images.map((url, i) => {
                  const active = i === selected;
                  return (
                    <div
                      key={`${url}-${i}`}
                      className="flex-[0_0_100%] min-w-0 flex items-center justify-center overflow-hidden"
                    >
                      <img
                        src={url}
                        alt={title ? `${title} ${i + 1}` : `Image ${i + 1}`}
                        draggable={false}
                        data-active={active ? "true" : undefined}
                        className="max-w-full max-h-[80vh] object-contain select-none"
                        {...imageHandlers(active)}
                        style={active
                          ? {
                              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
                              cursor: scale > 1 ? (dragging ? "grabbing" : "grab") : "zoom-in",
                              touchAction: "none",
                              transformOrigin: "center center",
                              willChange: "transform",
                            }
                          : { touchAction: "none" }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {count > 1 && scale === 1 && (
              <>
                <button
                  type="button"
                  onClick={scrollPrev}
                  aria-label="Previous image"
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-background/80 backdrop-blur rounded-sm hover:bg-background transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={scrollNext}
                  aria-label="Next image"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-background/80 backdrop-blur rounded-sm hover:bg-background transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {count > 1 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-background/80 backdrop-blur px-2.5 py-1 rounded-sm pointer-events-none">
                <span className="text-xs font-mono text-foreground">{formatNumber(selected + 1)} / {formatNumber(count)}</span>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ImageLightbox;
