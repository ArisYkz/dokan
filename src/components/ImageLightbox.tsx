import { useState, useEffect, useCallback } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface ImageLightboxProps {
  open: boolean;
  images: string[];
  startIndex?: number;
  onClose: () => void;
  title?: string;
}

/** Large image viewer that lets the user swipe/slide through every image. */
const ImageLightbox = ({ open, images, startIndex = 0, onClose, title }: ImageLightboxProps) => {
  const count = images.length;
  const clampedStart = Math.min(Math.max(startIndex, 0), Math.max(count - 1, 0));
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: count > 1 });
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
  }, [open, clampedStart, emblaApi]);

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
                  <div key={`${url}-${i}`} className="flex-[0_0_100%] min-w-0 flex items-center justify-center">
                    <img
                      src={url}
                      alt={title ? `${title} ${i + 1}` : `Image ${i + 1}`}
                      draggable={false}
                      className="max-w-full max-h-[80vh] object-contain select-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {count > 1 && (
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
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-background/80 backdrop-blur px-2.5 py-1 rounded-sm">
                  <span className="text-xs font-mono text-foreground">{selected + 1} / {count}</span>
                </div>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ImageLightbox;
