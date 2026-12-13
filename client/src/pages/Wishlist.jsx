import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';

export default function Wishlist() {
  const { user } = useAuth();
  const { items, loading, toggle, has, moveAllToCart, refresh } = useWishlist();

  // Hooks must run on every render, so this stays above the early returns.
  useEffect(() => {
    if (user) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!user) {
    return (
      <div className="container-page py-10 text-center">
        <h1 className="font-display text-[24px] font-bold">My wishlist</h1>
        <p className="mt-3 text-[13px] text-muted">Sign in to view your wishlist.</p>
        <Link to="/login" className="btn-primary mt-4 inline-flex">
          <Heart size={16} /> Sign in
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container-page py-6">
        <div className="h-7 w-40 skeleton rounded" />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 skeleton rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-page py-10">
        <h1 className="font-display text-[24px] font-bold">My wishlist</h1>
        <p className="mt-4 text-sm text-muted text-center">Your wishlist is empty.</p>
        <p className="mt-2 text-[13px] text-muted">Add items by clicking the heart on any product.</p>
        <Link to="/shop" className="btn-primary mt-6 inline-flex">Start shopping</Link>
        <Link to="/account" className="btn-secondary mt-2 inline-flex">My account</Link>
      </div>
    );
  }

  return (
    <div className="container-page py-6">
      <h1 className="font-display text-[24px] font-bold mb-4">My wishlist</h1>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="grid gap-2">
            {items.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-line bg-white p-3 flex items-center gap-3"
              >
                <img
                  src={item.images?.[0] || item.image}
                  alt={item.name}
                  className="h-16 w-16 rounded-lg object-cover"
                  loading="lazy"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-[13px] font-medium">{item.name}</p>
                  <p className="text-[11px] text-muted">{item.brand || ''}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-semibold text-[13px] text-muted mb-3">Saved items ({items.length})</h2>
          <ul className="space-y-3 max-h-80 overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between rounded-lg border border-line bg-white p-3">
                <div className="flex items-center gap-3">
                  <img
                    src={item.images?.[0] || item.image}
                    alt={item.name}
                    className="h-12 w-12 rounded-lg object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-[13px] font-medium">{item.name}</p>
                    <p className="text-[11px] text-muted">{item.brand || ''}</p>
                  </div>
                </div>
                <button
                  onClick={() => toggle(item)}
                  aria-pressed={has(item.id)}
                  aria-label={has(item.id) ? 'Remove from wishlist' : 'Save to wishlist'}
                  className="rounded p-1.5 text-muted hover:text-danger">
                  {has(item.id) ? <Heart size={14} className="fill-danger text-danger" /> : <Heart size={14} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 flex gap-3">
        <Link to="/shop" className="flex-1 btn-secondary">
          ← Continue shopping
        </Link>
        {user && (
          <button onClick={() => moveAllToCart()} className="flex-1 btn-primary">
            Move all to cart
          </button>
        )}
      </div>
    </div>
  );
}