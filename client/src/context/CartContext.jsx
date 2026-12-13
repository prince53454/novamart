import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { apiError } from '../lib/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);
const GUEST_KEY = 'novamart.cart.v1';
const COUPON_KEY = 'novamart.coupon.v1';

const emptyTotals = {
  itemsTotal: 0,
  discount: 0,
  shipping: 0,
  tax: 0,
  total: 0,
  productSavings: 0,
  prepaidDiscount: 0,
};

function readGuest() {
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeGuest(items) {
  localStorage.setItem(GUEST_KEY, JSON.stringify(items));
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [guestItems, setGuestItems] = useState(readGuest);
  const [server, setServer] = useState({ items: [], saved: [], totals: emptyTotals });
  const [coupon, setCoupon] = useState(() => localStorage.getItem(COUPON_KEY) || '');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadServer = useCallback(
    async (code = coupon) => {
      setLoading(true);
      try {
        const res = await api.get('/cart', { params: code ? { coupon: code } : {} });
        setServer({ items: res.data.items, saved: res.data.saved || [], totals: res.data.totals });
        if (code && !res.data.totals?.couponValid) {
          setCoupon('');
          localStorage.removeItem(COUPON_KEY);
        }
      } catch (err) {
        /* keep previous state */
      } finally {
        setLoading(false);
      }
    },
    [coupon]
  );

  const mergeGuest = useCallback(async () => {
    const items = readGuest();
    if (!items.length) {
      await loadServer();
      return;
    }
    try {
      await api.post('/cart/merge', { items });
      localStorage.removeItem(GUEST_KEY);
      setGuestItems([]);
      await loadServer();
    } catch (err) {
      await loadServer();
    }
  }, [loadServer]);

  useEffect(() => {
    if (user) {
      mergeGuest();
    } else {
      setServer({ items: [], saved: [], totals: emptyTotals });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id || user?.id]);

  const addToCart = useCallback(
    async (product, variant = {}, quantity = 1) => {
      try {
        if (user) {
          setBusyId(product.id || product._id);
          const res = await api.post('/cart/items', {
            productId: product.id || product._id,
            variant,
            quantity,
            coupon,
          });
          setServer({ items: res.data.items, saved: res.data.saved || [], totals: res.data.totals });
        } else {
          const key = [product.id || product._id, variant.color || '', variant.size || '', variant.storage || ''].join('|');
          const image = product.images?.[0] || '';
          const next = [...guestItems];
          const existing = next.find(
            (i) =>
              [i.productId, i.variant?.color || '', i.variant?.size || '', i.variant?.storage || ''].join('|') === key
          );
          if (existing) existing.quantity = Math.min(existing.quantity + quantity, 10);
          else
            next.push({
              productId: product.id || product._id,
              name: product.name,
              slug: product.slug,
              brand: product.brand,
              image,
              price: product.price,
              mrp: product.mrp,
              variant,
              quantity: Math.min(quantity, 10),
            });
          setGuestItems(next);
          writeGuest(next);
        }
        toast.success(`${product.name} added to cart`);
      } catch (err) {
        toast.error(apiError(err).message);
      } finally {
        setBusyId(null);
      }
    },
    [user, coupon, guestItems, toast]
  );

  const updateQuantity = useCallback(
    async (lineId, quantity) => {
      try {
        if (user) {
          setBusyId(lineId);
          const res = await api.patch(`/cart/items/${lineId}`, { quantity, coupon });
          setServer({ items: res.data.items, saved: res.data.saved || [], totals: res.data.totals });
        } else {
          const next = guestItems.map((i) => (i.productId === lineId ? { ...i, quantity } : i));
          setGuestItems(next);
          writeGuest(next);
        }
      } catch (err) {
        toast.error(apiError(err).message);
      } finally {
        setBusyId(null);
      }
    },
    [user, coupon, guestItems, toast]
  );

  const removeItem = useCallback(
    async (lineId) => {
      try {
        if (user) {
          const res = await api.delete(`/cart/items/${lineId}`, { params: coupon ? { coupon } : {} });
          setServer({ items: res.data.items, saved: res.data.saved || [], totals: res.data.totals });
        } else {
          const next = guestItems.filter((i) => i.productId !== lineId);
          setGuestItems(next);
          writeGuest(next);
        }
        toast.info('Item removed from cart');
      } catch (err) {
        toast.error(apiError(err).message);
      }
    },
    [user, coupon, guestItems, toast]
  );

  const toggleSaveForLater = useCallback(
    async (lineId, savedForLater) => {
      if (!user) {
        toast.info('Sign in to save items for later');
        return;
      }
      try {
        const res = await api.patch(`/cart/items/${lineId}`, { savedForLater, coupon });
        setServer({ items: res.data.items, saved: res.data.saved || [], totals: res.data.totals });
      } catch (err) {
        toast.error(apiError(err).message);
      }
    },
    [user, coupon, toast]
  );

  const applyCoupon = useCallback(
    async (code) => {
      if (!user) {
        toast.info('Sign in to apply a coupon');
        return { ok: false };
      }
      try {
        const res = await api.post('/coupons/validate', { code, subtotal: server.totals.itemsTotal || 0 });
        setCoupon(res.data.code);
        localStorage.setItem(COUPON_KEY, res.data.code);
        await loadServer(res.data.code);
        toast.success(res.data.message);
        return { ok: true, ...res.data };
      } catch (err) {
        const { message } = apiError(err);
        toast.error(message);
        return { ok: false, message };
      }
    },
    [user, server.totals.itemsTotal, loadServer, toast]
  );

  const removeCoupon = useCallback(async () => {
    setCoupon('');
    localStorage.removeItem(COUPON_KEY);
    await loadServer('');
    toast.info('Coupon removed');
  }, [loadServer, toast]);

  const clearCart = useCallback(async () => {
    if (user) {
      try {
        await api.delete('/cart');
      } catch {}
    }
    setGuestItems([]);
    localStorage.removeItem(GUEST_KEY);
    setServer({ items: [], saved: [], totals: emptyTotals });
  }, [user]);

  const items = user
    ? server.items.filter((i) => !i.savedForLater)
    : guestItems.map((i) => ({
        ...i,
        id: i.productId,
        unitPrice: i.price,
        unitMrp: i.mrp,
        variantLabel: [i.variant?.color, i.variant?.size, i.variant?.storage].filter(Boolean).join(' / '),
      }));

  const saved = user ? server.saved || [] : [];

  const guestTotals = useMemo(() => {
    if (user) return server.totals;
    const itemsTotal = guestItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const mrpTotal = guestItems.reduce((s, i) => s + i.mrp * i.quantity, 0);
    const shipping = itemsTotal === 0 || itemsTotal >= 999 ? 0 : 79;
    const total = itemsTotal + shipping;
    return {
      itemsTotal,
      productSavings: Math.max(0, mrpTotal - itemsTotal),
      discount: 0,
      shipping,
      tax: Math.round((total - total / 1.18) * 100) / 100,
      total,
      prepaidDiscount: 0,
    };
  }, [user, guestItems, server.totals]);

  const count = items.reduce((n, i) => n + i.quantity, 0);

  const value = useMemo(
    () => ({
      items,
      saved,
      totals: guestTotals,
      count,
      loading,
      busyId,
      coupon,
      addToCart,
      updateQuantity,
      removeItem,
      toggleSaveForLater,
      applyCoupon,
      removeCoupon,
      clearCart,
      refresh: () => loadServer(),
    }),
    [
      items,
      saved,
      guestTotals,
      count,
      loading,
      busyId,
      coupon,
      addToCart,
      updateQuantity,
      removeItem,
      toggleSaveForLater,
      applyCoupon,
      removeCoupon,
      clearCart,
      loadServer,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
