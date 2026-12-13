import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { apiError } from '../lib/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WishlistContext = createContext(null);
const GUEST_KEY = 'novamart.wishlist.v1';

function readGuest() {
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [ids, setIds] = useState(readGuest);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setIds(readGuest());
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/wishlist');
      setItems(res.data.items);
      setIds(res.data.ids);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const sync = async () => {
      if (user) {
        const guest = readGuest();
        if (guest.length) {
          try {
            await api.post('/wishlist/merge', { ids: guest });
            localStorage.removeItem(GUEST_KEY);
          } catch {}
        }
      }
      load();
    };
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id || user?.id]);

  const toggle = useCallback(
    async (product) => {
      const id = product.id || product._id;
      const has = ids.includes(String(id));
      try {
        if (user) {
          const res = has
            ? await api.delete(`/wishlist/${id}`)
            : await api.post(`/wishlist/${id}`);
          setItems(res.data.items);
          setIds(res.data.ids);
        } else {
          const next = has ? ids.filter((x) => x !== String(id)) : [...ids, String(id)];
          setIds(next);
          localStorage.setItem(GUEST_KEY, JSON.stringify(next));
        }
        toast.success(has ? 'Removed from wishlist' : 'Saved to wishlist');
      } catch (err) {
        toast.error(apiError(err).message);
      }
    },
    [user, ids, toast]
  );

  const moveAllToCart = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.post('/wishlist/move-all-to-cart');
      toast.success(
        res.data.added
          ? `${res.data.added} item(s) added to cart${res.data.skipped ? `, ${res.data.skipped} out of stock` : ''}`
          : 'No items in stock to move'
      );
      await load();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  }, [user, toast, load]);

  const has = useCallback((id) => ids.includes(String(id)), [ids]);

  const value = useMemo(
    () => ({ ids, items, count: ids.length, loading, toggle, has, moveAllToCart, refresh: load }),
    [ids, items, loading, toggle, has, moveAllToCart, load]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
