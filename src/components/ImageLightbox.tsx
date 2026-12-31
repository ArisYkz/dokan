import { useState, useEffect, useCallback, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import type { EmblaCarouselType } from "embla-carousel";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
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

/** Large image viewer: swipe between images and zoom in (pinch, double-tap, wheel, or buttons). */
const ImageLightbox = ({ open, images, startIndex = 0, onClose, title }: ImageLightboxProps) => {
  const count = images.length;
  const clampedStart = Math.min(Math.max(startIndex, 0), Math.max(count - 1, 0));

  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const scaleRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const activeImageRef = useRef<HTMLImageElement | null>(null);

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
    applyScale(scaleRef.current > 1 ? 1 : 2.5);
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

  // Native listeners on the active image: pinch/pan touch, double-tap, wheel, mouse-drag.
  useEffect(() => {
    const el = activeImageRef.current;
    if (!open || !el) return;

    let pinch: { startDist: number; startScale: number } | null = null;
    let panStart: { sx: number; sy: number; bx: number; by: number } | null = null;
    let mousePan: { sx: number; sy: number; bx: number; by: number } | null = null;
    let lastTap = 0;
    let tapStart = 0;
    let moved = false;

    const touchDist = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

    const onTouchStart = (e: TouchEvent) => {
      tapStart = Date.now();
      moved = false;
      if (e.touches.length === 2) {
        pinch = { startDist: touchDist(e.touches) || 1, startScale: scaleRef.current };
        panStart = null;
      } else if (e.touches.length === 1 && scaleRef.current > 1) {
        panStart = {
          sx: e.touches[0].clientX,
          sy: e.touches[0].clientY,
          bx: panRef.current.x,
          by: panRef.current.y,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        if (!pinch) pinch = { startDist: touchDist(e.touches) || 1, startScale: scaleRef.current };
        moved = true;
        applyScale(pinch.startScale * (touchDist(e.touches) / pinch.startDist));
        e.preventDefault();
      } else if (e.touches.length === 1 && panStart && scaleRef.current > 1) {
        const dx = e.touches[0].clientX - panStart.sx;
        const dy = e.touches[0].clientY - panStart.sy;
        if (Math.hypot(dx, dy) > 5) moved = true;
        const next = { x: panStart.bx + dx, y: panStart.by + dy };
        panRef.current = next;
        setPan(next);
        e.preventDefault();
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        pinch = null;
        panStart = null;
        if (!moved && Date.now() - tapStart < 300) {
          const now = Date.now();
          if (now - lastTap < 320) {
            toggleZoom();
            lastTap = 0;
          } else {
            lastTap = now;
          }
        } else {
          lastTap = 0;
        }
      } else if (e.touches.length === 1) {
        pinch = null;
        panStart = scaleRef.current > 1
          ? { sx: e.touches[0].clientX, sy: e.touches[0].clientY, bx: panRef.current.x, by: panRef.current.y }
          : null;
      }
    };

    const onDoubleClick = () => toggleZoom();

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      applyScale(scaleRef.current * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!mousePan) return;
      const next = {
        x: mousePan.bx + (e.clientX - mousePan.sx),
        y: mousePan.by + (e.clientY - mousePan.sy),
      };
      panRef.current = next;
      setPan(next);
    };

    const onMouseUp = () => {
      mousePan = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || scaleRef.current <= 1) return;
      e.preventDefault();
      mousePan = {
        sx: e.clientX,
        sy: e.clientY,
        bx: panRef.current.x,
        by: panRef.current.y,
      };
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("dblclick", onDoubleClick);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("mousedown", onMouseDown);

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("dblclick", onDoubleClick);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [open, selected, count, applyScale, toggleZoom]);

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
                {images.map((url, i) => (
                  <div key={`${url}-${i}`} className="flex-[0_0_100%] min-w-0 flex items-center justify-center overflow-hidden">
                    <img
                      ref={i === selected ? (el) => { activeImageRef.current = el; } : undefined}
                      src={url}
                      alt={title ? `${title} ${i + 1}` : `Image ${i + 1}`}
                      draggable={false}
                      className="max-w-full max-h-[80vh] object-contain select-none"
                      style={
                        i === selected
                          ? {
                              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
                              cursor: scale > 1 ? "grab" : "zoom-in",
                              touchAction: "none",
                              transformOrigin: "center center",
                              willChange: "transform",
                            }
                          : { touchAction: "none" }
                      }
                    />
                  </div>
                ))}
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

            <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-background/80 backdrop-blur px-1 py-1 rounded-sm">
              <button
                type="button"
                onClick={() => applyScale(scaleRef.current - 1)}
                disabled={scale <= 1}
                aria-label="Zoom out"
                className="p-1.5 rounded-sm hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyScale(scaleRef.current + 1)}
                disabled={scale >= MAX_SCALE}
                aria-label="Zoom in"
                className="p-1.5 rounded-sm hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {scale > 1 && (
                <button
                  type="button"
                  onClick={resetZoom}
                  aria-label="Reset zoom"
                  className="p-1.5 rounded-sm hover:bg-muted transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>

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
