import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useToast } from './ToastContext';

const KEY = 'novamart.compare.v1';
const MAX = 4;

const CompareContext = createContext(null);

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function CompareProvider({ children }) {
  const [items, setItems] = useState(read);
  const toast = useToast();

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const has = useCallback((id) => items.some((i) => String(i.id) === String(id)), [items]);

  const toggle = useCallback(
    (product) => {
      const id = product.id || product._id;
      setItems((list) => {
        if (list.some((i) => String(i.id) === String(id))) {
          toast.info('Removed from compare');
          return list.filter((i) => String(i.id) !== String(id));
        }
        if (list.length >= MAX) {
          toast.info(`Compare up to ${MAX} items at a time`);
          return list;
        }
        toast.success(`${product.name} added to compare`);
        return [
          ...list,
          {
            id,
            name: product.name,
            slug: product.slug,
            image: product.images?.[0] || product.image || '',
            brand: product.brand,
            price: product.price,
          },
        ];
      });
    },
    [toast]
  );

  const remove = useCallback((id) => setItems((l) => l.filter((i) => String(i.id) !== String(id))), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, count: items.length, max: MAX, has, toggle, remove, clear }),
    [items, has, toggle, remove, clear]
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider');
  return ctx;
}
