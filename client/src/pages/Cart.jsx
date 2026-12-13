import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShieldCheck, Truck, ArrowRight, X, AlertTriangle, Bookmark, Heart, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { inr } from '../lib/format';
import { EmptyCartArt } from '../components/Illustrations';
import { Spinner, Breadcrumbs } from '../components/ui';

export function OrderSummary({ totals, children }) {
  return (
    <aside className="rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-32">
      <h2 className="font-display text-[16px] font-bold">Order summary</h2>
      <dl className="mt-4 space-y-2.5 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Subtotal</dt>
          <dd className="font-medium">{inr(totals.itemsTotal)}</dd>
        </div>
        {totals.productSavings > 0 && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Product savings</dt>
            <dd className="font-medium text-success">−{inr(totals.productSavings)}</dd>
          </div>
        )}
        {totals.discount > 0 && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Coupon discount</dt>
            <dd className="font-medium text-success">−{inr(totals.discount)}</dd>
          </div>
        )}
        {totals.prepaidDiscount > 0 && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Prepaid discount</dt>
            <dd className="font-medium text-success">−{inr(totals.prepaidDiscount)}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Shipping</dt>
          <dd className="font-medium">{totals.shipping === 0 ? 'Free' : inr(totals.shipping)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5">
          <dt className="text-muted">GST included ({inr(totals.tax)})</dt>
          <dd className="font-medium">{inr(totals.tax)}</dd>
        </div>
      </dl>
      <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
        <span className="text-[14px] font-semibold">Total</span>
        <span className="font-display text-[22px] font-bold">{inr(totals.total)}</span>
      </div>
      <p className="mt-1 text-[11px] text-muted">Inclusive of all taxes</p>
      {children}
      <ul className="mt-4 space-y-2 border-t border-line pt-4 text-[11.5px] text-muted">
        <li className="flex items-center gap-2"><ShieldCheck size={14} /> Secure checkout, encrypted end to end</li>
        <li className="flex items-center gap-2"><Truck size={14} /> Free standard shipping above ₹999</li>
      </ul>
    </aside>
  );
}

export default function Cart() {
  const { user } = useAuth();
  const { items, saved, totals, updateQuantity, removeItem, toggleSaveForLater, applyCoupon, removeCoupon, busyId, coupon } = useCart();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  const count = items.reduce((n, i) => n + i.quantity, 0);
  const shippingLeft = totals.itemsTotal > 0 && totals.itemsTotal < 999 ? 999 - totals.itemsTotal : 0;
  const shippingPct = Math.min(100, Math.round((totals.itemsTotal / 999) * 100));

  const onApply = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setCouponBusy(true);
    const res = await applyCoupon(code.trim());
    setCouponBusy(false);
    if (res?.ok) setCode('');
  };

  if (items.length === 0 && saved.length === 0) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <EmptyCartArt className="w-56" />
          <h1 className="mt-6 font-display text-[26px] font-bold">Your cart is empty</h1>
          <p className="mt-2 text-sm leading-6 text-muted">Good things take a moment to find. Start with new arrivals or best sellers.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link to="/shop" className="btn-primary">Start shopping</Link>
            <Link to="/account/wishlist" className="btn-secondary"><Heart size={15} /> Wishlist</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />
      <h1 className="mb-6 text-[28px] font-bold md:text-[34px]">Your cart {count > 0 && <span className="text-muted">({count})</span>}</h1>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div>
          {items.length > 0 && (
            <div className="mb-4 rounded-2xl border border-line bg-white p-4">
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium">
                <Truck size={15} className="text-brand" />
                {shippingLeft > 0 ? <>Add <b>{inr(shippingLeft)}</b> more for free shipping</> : 'You have unlocked free shipping'}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${shippingPct}%` }} />
              </div>
            </div>
          )}

          {items.length > 0 ? (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3 p-4 sm:gap-4">
                  <Link to={`/product/${item.slug}`} className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-canvas">
                    <img src={item.image} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{item.brand}</p>
                        <Link to={`/product/${item.slug}`} className="mt-0.5 line-clamp-2 text-[14px] font-medium hover:text-brand">{item.name}</Link>
                        {item.variantLabel && <p className="mt-0.5 text-[11.5px] text-muted">{item.variantLabel}</p>}
                        {item.stock !== undefined && item.stock <= 2 && item.stock > 0 && (
                          <p className="mt-0.5 text-[11.5px] font-medium text-danger">Only {item.stock} left</p>
                        )}
                        {item.stock === 0 && <p className="mt-0.5 text-[11.5px] font-medium text-danger">Out of stock</p>}
                      </div>
                      <button onClick={() => removeItem(item.id)} aria-label={`Remove ${item.name}`} className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-danger">
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
                      <div className="flex items-center rounded-lg border border-line">
                        <button onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))} disabled={item.quantity <= 1 || busyId === item.id} className="h-8 w-8 transition hover:bg-canvas disabled:opacity-40" aria-label="Decrease quantity">−</button>
                        <span className="w-7 text-center text-[13px] font-semibold">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, Math.min(10, item.quantity + 1))} disabled={busyId === item.id} className="h-8 w-8 transition hover:bg-canvas disabled:opacity-40" aria-label="Increase quantity">+</button>
                      </div>
                      <div className="text-right">
                        <p className="text-[15px] font-semibold">{inr(item.unitPrice * item.quantity)}</p>
                        {item.unitMrp > item.unitPrice && <p className="text-[11.5px] text-muted line-through">{inr(item.unitMrp * item.quantity)}</p>}
                      </div>
                    </div>
                    {user && (
                      <button onClick={() => toggleSaveForLater(item.id, true)} className="mt-2 self-start text-[12px] font-medium text-brand hover:underline">
                        Save for later
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-line bg-white p-6 text-center text-sm text-muted">No items in your cart.</div>
          )}

          {saved.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 font-display text-[15px] font-bold">Saved for later ({saved.length})</h2>
              <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
                {saved.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 p-3">
                    <img src={item.image} alt={item.name} className="h-16 w-16 rounded-lg object-cover" loading="lazy" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[13px] font-medium">{item.name}</p>
                      <p className="text-[12px] font-semibold">{inr(item.unitPrice)}</p>
                    </div>
                    <button onClick={() => toggleSaveForLater(item.id, false)} className="btn-secondary btn-sm"><Bookmark size={13} /> Move to cart</button>
                    <button onClick={() => removeItem(item.id)} aria-label="Remove saved item" className="rounded p-1.5 text-muted hover:text-danger"><X size={15} /></button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Link to="/shop" className="text-[13px] font-medium hover:text-brand">← Continue shopping</Link>
            <Link to="/account/wishlist" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink"><Heart size={14} /> View wishlist</Link>
          </div>
        </div>

        <OrderSummary totals={totals}>
          <form onSubmit={onApply} className="mt-4">
            <label htmlFor="coupon" className="label">Coupon code</label>
            <div className="flex gap-2">
              <input
                id="coupon"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="WELCOME10"
                className="input h-10 flex-1 uppercase"
              />
              <button type="submit" className="btn-dark btn-sm shrink-0" disabled={couponBusy || !code.trim()}>
                {couponBusy ? <Spinner /> : 'Apply'}
              </button>
            </div>
            {coupon && (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-success/10 px-3 py-2 text-[12px] text-success">
                <span className="font-semibold">{coupon} applied</span>
                <button type="button" onClick={removeCoupon} className="font-medium underline">Remove</button>
              </div>
            )}
            {!user && <p className="mt-1.5 text-[11px] text-muted">Sign in to use coupons.</p>}
          </form>

          {user ? (
            <button onClick={() => navigate('/checkout')} className="btn-primary mt-4 w-full">
              Proceed to checkout <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <button onClick={() => navigate('/login?next=/checkout')} className="btn-primary mt-4 w-full">
                Proceed to checkout <ArrowRight size={16} />
              </button>
              <p className="mt-2 flex items-start gap-1.5 text-[11px] text-muted">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                You can browse as a guest. An account is needed to place an order.
              </p>
            </>
          )}
        </OrderSummary>
      </div>
    </div>
  );
}
