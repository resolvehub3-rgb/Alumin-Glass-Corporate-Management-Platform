import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface LightboxImage {
  url: string;
  title: string;
  caption?: string | null;
}

interface LightboxProps {
  images: LightboxImage[];
  activeIndex: number | null;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

export function Lightbox({ images, activeIndex, onChangeIndex, onClose }: LightboxProps) {
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChangeIndex((activeIndex + 1) % images.length);
      if (e.key === 'ArrowLeft') onChangeIndex((activeIndex - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, images.length, onChangeIndex, onClose]);

  if (activeIndex === null || !images[activeIndex]) return null;
  const current = images[activeIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      className="fixed inset-0 z-50 bg-slate-950/92 flex flex-col justify-between p-4 md:p-8"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || images.length <= 1) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (delta > 50) onChangeIndex((activeIndex - 1 + images.length) % images.length);
        if (delta < -50) onChangeIndex((activeIndex + 1) % images.length);
        touchStartX.current = null;
      }}
    >
      <div className="flex items-center justify-between text-white">
        <div>
          <p className="text-sm font-semibold">{current.title}</p>
          {current.caption && <p className="text-xs text-slate-300 mt-0.5">{current.caption}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close gallery"
          className="p-2 rounded-md bg-white/10 hover:bg-white/20 text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center gap-4 my-4 min-h-0">
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex - 1 + images.length) % images.length)}
            aria-label="Previous image"
            className="p-2.5 rounded-md bg-white/10 hover:bg-white/20 text-white min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <div className="max-h-full max-w-5xl flex items-center justify-center">
          <img
            src={current.url}
            alt={current.title}
            referrerPolicy="no-referrer"
            className="max-h-[75vh] max-w-full w-auto h-auto object-contain rounded-md"
          />
        </div>

        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex + 1) % images.length)}
            aria-label="Next image"
            className="p-2.5 rounded-md bg-white/10 hover:bg-white/20 text-white min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      <div className="text-center text-xs text-slate-300 tabular-nums">
        {activeIndex + 1} / {images.length}
      </div>
    </div>
  );
}
