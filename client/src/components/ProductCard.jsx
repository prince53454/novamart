import { Heart, ShoppingBag, GitCompareArrows } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useCompare } from '../context/CompareContext';
import { inr, discountPercent } from '../lib/format';
import { RatingStars } from './ui';

export default function ProductCard({ product, onQuickView }) {
  const { has, toggle } = useWishlist();
  const { addToCart } = useCart();
  const { has: inCompare, toggle: toggleCompare } = useCompare();
  const wished = has(product.id || product._id);
  const comparing = inCompare(product.id || product._id);
  const off = product.discountPercent ?? discountPercent(product.price, product.mrp);
  const out = (product.stock ?? 1) <= 0;
  const low = !out && product.stock > 0 && product.stock <= 10;
  const flashLeft = product.flashSaleEndsAt
    ? Math.max(0, Math.ceil((new Date(product.flashSaleEndsAt).getTime() - Date.now()) / 3600000))
    : 0;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-brand/15 bg-white transition-all hover:-translate-y-1 hover:border-brand/45 hover:shadow-lift">
      <div className="relative block aspect-[4/5] overflow-hidden bg-canvas">
        <Link to={`/product/${product.slug}`} aria-label={product.name} className="absolute inset-0">
          <img
            src={product.images?.[0]}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
            loading="lazy"
          />
          {product.images?.[1] && (
            <img
              src={product.images[1]}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              loading="lazy"
            />
          )}
        </Link>
        {off > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-brand px-2.5 py-1 text-[10.5px] font-bold text-white">-{off}%</span>
        )}
        {(product.isFeatured || product.featured) && (
          <span className="absolute right-3 top-3 rounded-full bg-ink px-2.5 py-1 text-[10.5px] font-bold text-white">Editor's pick</span>
        )}
        {flashLeft > 0 && (
          <span className="absolute bottom-3 left-3 rounded-full bg-ink/85 px-2 py-1 text-[10px] font-bold text-white backdrop-blur">Ends in {flashLeft}h</span>
        )}
        <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleCompare(product)}
            aria-label={comparing ? 'Remove from compare' : 'Add to compare'}
            aria-pressed={comparing}
            className={`grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow-card transition ${comparing ? 'text-brand' : 'text-ink/70 hover:text-brand'}`}
          >
            <GitCompareArrows size={16} />
          </button>
          <button
            type="button"
            onClick={() => toggle(product)}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={wished}
            className={`grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow-card transition ${wished ? 'text-brand' : 'text-ink/70 hover:text-brand'}`}
          >
            <Heart size={16} className={wished ? 'fill-current' : ''} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">{product.brand} · {product.category}</p>
        <Link to={`/product/${product.slug}`} className="line-clamp-2 text-[13.5px] font-medium leading-snug text-ink hover:text-brand">{product.name}</Link>
        <div className="mt-auto pt-2">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-[16px] font-bold text-brand">{inr(product.price)}</span>
            {product.mrp && product.mrp > product.price && (
              <span className="text-[12px] text-muted line-through">{inr(product.mrp)}</span>
            )}
          </div>
          {(product.rating > 0) && (
            <RatingStars rating={product.rating} count={product.reviewCount || 0} className="mt-1" />
          )}
          {out && <p className="mt-1 text-[11.5px] font-medium text-danger">Out of stock</p>}
          {low && <p className="mt-1 text-[11px] font-semibold text-amber-600">Only {product.stock} left</p>}
        </div>
        <div className="mt-2 flex flex-col gap-1.5">
          <button
            type="button"
            disabled={out}
            onClick={() => addToCart(product, {}, 1)}
            className="btn-dark btn-sm w-full whitespace-nowrap px-2 disabled:opacity-40"
          >
            <ShoppingBag size={14} /> Add to bag
          </button>
          {onQuickView && (
            <button type="button" onClick={() => onQuickView(product)} className="btn-secondary btn-sm w-full whitespace-nowrap px-2">
              Quick view
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
