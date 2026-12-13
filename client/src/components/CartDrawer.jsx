import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Trash2, Truck, ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { inr } from '../lib/format';

export default function CartDrawer({ open, onClose }) {
  const { items, totals, updateQuantity, removeItem, busyId } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  if (!open) return null;
  const left = totals.itemsTotal > 0 && totals.itemsTotal < 999 ? 999 - totals.itemsTotal : 0;
  const pct = Math.min(100, Math.round((totals.itemsTotal / 999) * 100));

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={onClose} aria-label="Close cart" />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-drawer animate-slide-in">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 font-display text-[17px] font-bold"><ShoppingBag size={18} /> Your cart <span className="text-sm font-medium text-muted">({items.length})</span></h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full hover:bg-canvas" aria-label="Close cart"><X size={19} /></button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-canvas"><ShoppingBag size={30} className="text-muted" strokeWidth={1.4} /></span>
            <p className="mt-4 font-display text-lg font-bold">Your cart is empty</p>
            <p className="mt-1 max-w-xs text-[13px] text-muted">Add something you will actually use.</p>
            <button onClick={() => { onClose(); navigate('/shop'); }} className="btn-primary mt-5">Start shopping</button>
          </div>
        ) : (
          <>
            <div className="border-b border-line px-5 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-medium"><Truck size={14} className="text-brand" />{left > 0 ? <>Add <b>{inr(left)}</b> more for free shipping</> : 'You have free shipping'}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} /></div>
            </div>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3 py-4">
                  <Link to={`/product/${item.slug}`} onClick={onClose} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-canvas"><img src={item.image} alt={item.name} className="h-full w-full object-cover" /></Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{item.brand}</p><Link to={`/product/${item.slug}`} onClick={onClose} className="line-clamp-2 text-[13px] font-medium hover:text-brand">{item.name}</Link>{item.variantLabel && <p className="text-[11px] text-muted">{item.variantLabel}</p>}</div>
                      <button onClick={() => removeItem(item.id)} aria-label={`Remove ${item.name}`} className="rounded p-1 text-muted hover:text-danger"><Trash2 size={15} /></button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-full border border-line">
                        <button onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))} disabled={item.quantity <= 1 || busyId === item.id} className="grid h-8 w-8 place-items-center disabled:opacity-40" aria-label="Decrease quantity">−</button>
                        <span className="w-6 text-center text-[13px] font-semibold">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, item.quantity + 1)} disabled={busyId === item.id} className="grid h-8 w-8 place-items-center disabled:opacity-40" aria-label="Increase quantity">+</button>
                      </div>
                      <p className="text-[14px] font-semibold">{inr(item.unitPrice * item.quantity)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-5 py-4">
              <div className="flex items-baseline justify-between"><span className="text-sm text-muted">Subtotal</span><span className="font-display text-lg font-bold">{inr(totals.itemsTotal)}</span></div>
              <p className="text-[11px] text-muted">Shipping and coupons at checkout. GST included.</p>
              <button onClick={() => { onClose(); navigate(user ? '/checkout' : '/login?next=/checkout'); }} className="btn-primary mt-3 w-full">Proceed to checkout <ArrowRight size={16} /></button>
              <button onClick={() => { onClose(); navigate('/cart'); }} className="btn-secondary mt-2 w-full">View full cart</button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
