import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { safeExternalHref } from '../../lib/utils';

export interface LightboxItem {
  imageUrl: string;
  title: string;
  subtitle?: string;
  badge?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export function ImageLightbox({
  items,
  activeIndex,
  onChangeIndex,
  onClose,
}: {
  items: LightboxItem[];
  activeIndex: number | null;
  onChangeIndex?: (next: number) => void;
  onClose: () => void;
}) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const current = isOpen ? items[activeIndex] : null;
  const hasMultiple = items.length > 1 && Boolean(onChangeIndex);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (hasMultiple && onChangeIndex) {
        if (e.key === 'ArrowRight') onChangeIndex((activeIndex + 1) % items.length);
        if (e.key === 'ArrowLeft') onChangeIndex((activeIndex - 1 + items.length) % items.length);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, activeIndex, items.length, hasMultiple, onChangeIndex, onClose]);

  if (!isOpen || !current) return null;

  const safeHref = current.ctaHref ? safeExternalHref(current.ctaHref) : undefined;
  const isExternal = Boolean(safeHref && /^https?:\/\//i.test(safeHref));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3 sm:p-6 animate-view-in"
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl border border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-950 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative bg-slate-950 flex items-center justify-center max-h-[65vh] overflow-hidden">
          <img
            src={current.imageUrl}
            alt={current.title}
            className="w-full max-h-[65vh] object-contain"
          />
          {hasMultiple && onChangeIndex && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => onChangeIndex((activeIndex - 1 + items.length) % items.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg hover:bg-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => onChangeIndex((activeIndex + 1) % items.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg hover:bg-white transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <span className="absolute bottom-3 right-3 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-white">
                {activeIndex + 1} / {items.length}
              </span>
            </>
          )}
        </div>

        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
          <div className="min-w-0 space-y-1">
            {current.badge && (
              <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-[#0f7a49]">
                {current.badge}
              </span>
            )}
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
              {current.title}
            </h3>
            {current.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 line-clamp-3">{current.subtitle}</p>
            )}
          </div>
          {current.ctaLabel && safeHref && (
            isExternal ? (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#128c55] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#0f7a49] transition-colors"
              >
                {current.ctaLabel} <ArrowRight className="h-4 w-4" />
              </a>
            ) : (
              <Link
                to={safeHref}
                onClick={onClose}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#128c55] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#0f7a49] transition-colors"
              >
                {current.ctaLabel} <ArrowRight className="h-4 w-4" />
              </Link>
            )
          )}
        </div>
      </div>
    </div>
  );
}
