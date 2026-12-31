import { useState, useEffect, useCallback, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, ImageOff, ZoomIn } from "lucide-react";
import ImageLightbox from "@/components/ImageLightbox";

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

const DRAG_THRESHOLD = 8;

const ProductGallery = ({ images, productName }: ProductGalleryProps) => {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => { emblaApi.off("select", onSelect); };
  }, [emblaApi]);

  if (images.length === 0) {
    return (
      <div className="max-h-[50vh] aspect-square flex items-center justify-center bg-muted/20">
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground/40">
          <ImageOff className="w-8 h-8" strokeWidth={1} />
          <span className="text-[10px] font-mono uppercase tracking-wider">No Image</span>
        </div>
      </div>
    );
  }

  const openLightboxAt = (index: number) => (e: React.MouseEvent) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    // Ignore the click that ends a carousel drag/swipe.
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_THRESHOLD) return;
    setLightboxIndex(index);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleKeyOpen = (index: number) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setLightboxIndex(index);
    }
  };

  const zoomHint = (
    <span className="pointer-events-none absolute right-2 top-2 z-10 p-1.5 bg-background/70 backdrop-blur-sm rounded-sm text-foreground/70">
      <ZoomIn className="w-4 h-4" />
    </span>
  );

  if (images.length === 1) {
    return (
      <>
        <div
          role="button"
          tabIndex={0}
          aria-label={`${productName} — tap to view larger`}
          onPointerDown={handlePointerDown}
          onClick={openLightboxAt(0)}
          onKeyDown={handleKeyOpen(0)}
          className="relative cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ZoomableImage src={images[0]} alt={productName} />
          {zoomHint}
        </div>
        <ImageLightbox
          open={lightboxIndex !== null}
          images={images}
          startIndex={lightboxIndex ?? 0}
          onClose={() => setLightboxIndex(null)}
          title={productName}
        />
      </>
    );
  }

  return (
    <div className="relative">
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {images.map((img, i) => (
            <div
              key={i}
              role="button"
              tabIndex={0}
              aria-label={`${productName} ${i + 1} — tap to view larger`}
              onPointerDown={handlePointerDown}
              onClick={openLightboxAt(i)}
              onKeyDown={handleKeyOpen(i)}
              className="relative flex-[0_0_100%] min-w-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ZoomableImage src={img} blurSrc={images[0]} alt={`${productName} ${i + 1}`} />
              {zoomHint}
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={scrollPrev}
        aria-label="Previous image"
        className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-background/70 backdrop-blur rounded-sm hover:bg-background/90 transition-colors z-10"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        onClick={scrollNext}
        aria-label="Next image"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-background/70 backdrop-blur rounded-sm hover:bg-background/90 transition-colors z-10"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
        {images.map((_, i) => (
          <button
            key={i}
            aria-label={`Go to image ${i + 1}`}
            onClick={() => emblaApi?.scrollTo(i)}
            className={`w-1.5 h-1.5 rounded-full transition-colors ${
              i === selectedIndex ? "bg-foreground" : "bg-foreground/30"
            }`}
          />
        ))}
      </div>

      <ImageLightbox
        open={lightboxIndex !== null}
        images={images}
        startIndex={lightboxIndex ?? 0}
        onClose={() => setLightboxIndex(null)}
        title={productName}
      />
    </div>
  );
};

/** Single image with loading skeleton and fade-in */
const ZoomableImage = ({ src, alt, blurSrc }: { src: string; alt: string; blurSrc?: string }) => {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");

  useEffect(() => { setStatus("loading"); }, [src]);

  return (
    <div
      className="relative flex items-center justify-center overflow-hidden min-h-[30vh]"
    >
      {/* Blurred background — uses blurSrc (first image) if provided, else self */}
      <div className="absolute inset-0 scale-110" aria-hidden="true">
        <img
          src={blurSrc || src}
          alt=""
          className="w-full h-full object-cover blur-xl opacity-25"
        />
      </div>

      {/* Skeleton */}
      {status === "loading" && (
        <div className="absolute inset-0 bg-muted/30 animate-pulse" />
      )}

      {/* Error fallback */}
      {status === "error" && (
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground/40 py-12">
          <ImageOff className="w-8 h-8" strokeWidth={1} />
          <span className="text-[10px] font-mono uppercase tracking-wider">Failed to load</span>
        </div>
      )}

      {/* Image */}
      <img
        src={src}
        alt={alt}
        className="max-w-full max-h-[50vh] object-contain transition-all duration-700"
        style={{
          filter: status === "loaded" ? "blur(0)" : "blur(20px)",
          transform: status === "loaded" ? "scale(1)" : "scale(1.05)",
          opacity: status === "error" ? 0 : 1,
        }}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
    </div>
  );
};

export default ProductGallery;
