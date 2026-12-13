import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Heart, ArrowUpRight } from 'lucide-react';
import { Modal, SmartImage, RatingStars } from './ui';
import { inr } from '../lib/format';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

export default function QuickView({ product, onClose }) {
  const { addToCart } = useCart();
  const { toggle, has } = useWishlist();
  const [color, setColor] = useState(product?.colors?.[0]?.name || '');
  const [size, setSize] = useState(product?.sizes?.[0] || '');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setColor(product?.colors?.[0]?.name || '');
    setSize(product?.sizes?.[0] || '');
    setQty(1);
  }, [product?.id]);

  if (!product) return null;

  return (
    <Modal open onClose={onClose} title="Quick view" wide>
      <div className="grid gap-6 sm:grid-cols-2">
        <SmartImage src={product.images?.[0]} alt={product.name} ratio="1 / 1" className="rounded-xl" />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{product.brand}</p>
          <h3 className="mt-1 font-display text-xl font-bold">{product.name}</h3>
          <div className="mt-2">
            <RatingStars rating={product.rating} count={product.reviewCount} showValue />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-xl font-semibold">{inr(product.price)}</span>
            {product.mrp > product.price && (
              <span className="text-sm text-muted line-through">{inr(product.mrp)}</span>
            )}
          </div>

          {product.colors?.length > 0 && (
            <div className="mt-4">
              <p className="label">Colour: {color}</p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => setColor(c.name)}
                    aria-label={c.name}
                    aria-pressed={color === c.name}
                    className={`h-8 w-8 rounded-full border-2 transition ${
                      color === c.name ? 'border-ink' : 'border-line hover:border-muted'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {product.sizes?.length > 0 && (
            <div className="mt-4">
              <p className="label">Size</p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    aria-pressed={size === s}
                    className={`h-9 min-w-11 rounded-lg border px-2 text-[12.5px] font-medium transition ${
                      size === s ? 'border-ink bg-ink text-white' : 'border-line text-ink hover:border-ink/40'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center gap-3">
            <div className="flex items-center rounded-lg border border-line">
              <button className="h-10 w-10 text-ink transition hover:bg-canvas" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
                −
              </button>
              <span className="w-8 text-center text-sm font-semibold">{qty}</span>
              <button className="h-10 w-10 text-ink transition hover:bg-canvas" onClick={() => setQty((q) => Math.min(10, q + 1))} aria-label="Increase quantity">
                +
              </button>
            </div>
            <button
              className="btn-primary flex-1"
              onClick={async () => {
                await addToCart(product, { color, size }, qty);
                onClose();
              }}
              disabled={product.stock <= 0}
            >
              <ShoppingBag size={16} /> {product.stock <= 0 ? 'Out of stock' : 'Add to cart'}
            </button>
            <button
              className="btn-secondary px-3"
              onClick={() => toggle(product)}
              aria-label="Save to wishlist"
            >
              <Heart size={16} className={has(product.id) ? 'fill-danger text-danger' : ''} />
            </button>
          </div>

          <Link
            to={`/product/${product.slug}`}
            className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:text-brand-hover"
          >
            Full product details <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </Modal>
  );
}
