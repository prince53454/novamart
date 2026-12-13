import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react';
import { NoImageArt } from './Illustrations';

export function RatingStars({ rating = 0, size = 13, showValue = false, count = null, className = '' }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span className="inline-flex items-center" aria-label={`${Number(rating).toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            size={size}
            className={s <= rounded ? 'fill-warn text-warn' : 'text-line'}
            aria-hidden="true"
          />
        ))}
      </span>
      {showValue && <span className="text-[12px] font-medium text-ink">{Number(rating).toFixed(1)}</span>}
      {count !== null && <span className="text-[12px] text-muted">({count})</span>}
    </span>
  );
}

export function SmartImage({ src, alt, className = '', imgClassName = '', contain = false, priority = false, ratio }) {
  const [state, setState] = useState(src ? 'loading' : 'error');
  useEffect(() => setState(src ? 'loading' : 'error'), [src]);

  return (
    <div className={`relative overflow-hidden bg-canvas ${className}`} style={ratio ? { aspectRatio: ratio } : undefined}>
      {state === 'loading' && <div className="absolute inset-0 skeleton" />}
      {state === 'error' ? (
        <NoImageArt className="h-full w-full object-cover" />
      ) : (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
          className={`h-full w-full transition-opacity duration-500 ${
            contain ? 'object-contain p-3' : 'object-cover'
          } ${state === 'loaded' ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
        />
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false, footer = null }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6">
      <button className="absolute inset-0 cursor-default" aria-label="Close dialog" onClick={onClose} tabIndex={-1} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-lift animate-fade-up sm:rounded-2xl sm:p-6 ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-md'
        }`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-5">{footer}</div>}
      </div>
    </div>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  const list = [];
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  for (let i = start; i < start + 5 && i <= pages; i += 1) list.push(i);
  return (
    <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Pagination">
      <button
        className="btn-secondary btn-sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={16} />
      </button>
      {list.map((n) => (
        <button
          key={n}
          onClick={() => onChange(n)}
          aria-current={n === page ? 'page' : undefined}
          className={`h-9 min-w-9 rounded-lg px-2 text-[13px] font-semibold transition ${
            n === page ? 'bg-ink text-white' : 'border border-line text-ink hover:bg-canvas'
          }`}
        >
          {n}
        </button>
      ))}
      <button
        className="btn-secondary btn-sm"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

export function SectionHeading({ eyebrow, title, description, action, actionHref }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">{eyebrow}</p>
        )}
        <h2 className="text-[26px] font-bold leading-tight md:text-[34px]">{title}</h2>
        {description && <p className="mt-2 text-sm leading-6 text-muted md:text-[15px]">{description}</p>}
      </div>
      {action && actionHref && (
        <Link to={actionHref} className="btn-secondary btn-sm">
          {action}
          <ChevronRight size={15} />
        </Link>
      )}
    </div>
  );
}

export function Spinner({ size = 16, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <div className="aspect-square skeleton" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-1/3 rounded skeleton" />
        <div className="h-4 w-3/4 rounded skeleton" />
        <div className="h-3 w-1/4 rounded skeleton" />
      </div>
    </div>
  );
}

export function ErrorNote({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-[13px] text-danger">
      <span>{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  );
}

export function Breadcrumbs({ items = [] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
      {items.map((item, i) => (
        <span key={`${item.label}-${i}`} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-line">/</span>}
          {item.to ? (
            <Link to={item.to} className="transition hover:text-ink">
              {item.label}
            </Link>
          ) : (
            <span className="text-ink">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
