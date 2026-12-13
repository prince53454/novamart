import { ShoppingBag, SearchX, ImageOff } from 'lucide-react';

export function EmptyCartArt({ className = '' }) {
  return (
    <span className={`inline-grid place-items-center ${className}`} aria-hidden="true">
      <ShoppingBag className="h-[70%] w-[70%] text-line" strokeWidth={1.2} />
    </span>
  );
}

export function EmptySearchArt({ className = '' }) {
  return (
    <span className={`inline-grid place-items-center ${className}`} aria-hidden="true">
      <SearchX className="h-[70%] w-[70%] text-line" strokeWidth={1.2} />
    </span>
  );
}

export function NoImageArt({ className = '' }) {
  return (
    <span className={`grid place-items-center bg-canvas ${className}`} aria-hidden="true">
      <ImageOff className="h-10 w-10 text-line" strokeWidth={1.4} />
    </span>
  );
}
