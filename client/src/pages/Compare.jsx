import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCompareArrows, Trash2, Star } from 'lucide-react';
import api from '../lib/api';
import { inr, discountPercent } from '../lib/format';
import { useCompare } from '../context/CompareContext';
import { useCart } from '../context/CartContext';
import { Breadcrumbs, Spinner } from '../components/ui';

const ROWS = [
  ['Price', (p) => inr(p.price)],
  ['MRP', (p) => (p.mrp ? inr(p.mrp) : '—')],
  ['Discount', (p) => (discountPercent(p.price, p.mrp) ? `${discountPercent(p.price, p.mrp)}% off` : '—')],
  ['Rating', (p) => `${Number(p.rating || 0).toFixed(1)} / 5 (${p.reviewCount || 0})`],
  ['Brand', (p) => p.brand || '—'],
  ['Category', (p) => p.category || '—'],
  ['Stock', (p) => (p.stock > 0 ? (p.stock <= 2 ? `Only ${p.stock} left` : 'In stock') : 'Out of stock')],
  ['Colours', (p) => (p.colors?.length ? p.colors.map((c) => c.name).join(', ') : '—')],
  ['Sizes', (p) => (p.sizes?.length ? p.sizes.join(', ') : '—')],
  ['Highlights', (p) => (p.highlights?.length ? p.highlights.slice(0, 3).join(' · ') : '—')],
];

export default function Compare() {
  const { items, remove, clear } = useCompare();
  const { addToCart } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'NOVAMART — Compare';
  }, []);

  useEffect(() => {
    if (!items.length) {
      setProducts([]);
      return;
    }
    let live = true;
    setLoading(true);
    api
      .get('/products/compare', { params: { ids: items.map((i) => i.id).join(',') } })
      .then((r) => live && setProducts(r.data.items || []))
      .catch(() => live && setProducts([]))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [items.map((i) => i.id).join(',')]);

  const specLabels = [...new Set(products.flatMap((p) => (p.specs || []).map((s) => s.label)))];

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Compare' }]} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] font-bold md:text-[30px]">Compare products</h1>
          <p className="mt-1 text-[13px] text-muted">Up to four items side by side.</p>
        </div>
        {items.length > 0 && (
          <button onClick={clear} className="btn-secondary btn-sm">
            <Trash2 size={14} /> Clear all
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-white p-10 text-center">
          <GitCompareArrows size={24} className="mx-auto text-muted" />
          <p className="mt-3 text-[13px] font-medium">Nothing to compare yet</p>
          <p className="mt-1 text-[12px] text-muted">Use the compare icon on any product card.</p>
          <Link to="/shop" className="btn-primary btn-sm mt-4 inline-flex">
            Browse the shop
          </Link>
        </div>
      ) : loading ? (
        <div className="mt-6 py-16 text-center">
          <Spinner className="mx-auto text-brand" />
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[640px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className="w-32 border-b border-line p-3 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Product
                </th>
                {products.map((p) => (
                  <th key={p._id} className="border-b border-l border-line p-3 align-top text-left">
                    <div className="relative">
                      <img src={p.images?.[0]} alt={p.name} className="h-28 w-28 rounded-xl object-cover" />
                      <button
                        onClick={() => remove(p._id)}
                        aria-label={`Remove ${p.name}`}
                        className="absolute right-0 top-0 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-muted hover:text-danger"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <Link to={`/product/${p.slug}`} className="mt-2 block line-clamp-2 font-semibold hover:text-brand">
                      {p.name}
                    </Link>
                    <p className="mt-0.5 text-[12px] font-bold">{inr(p.price)}</p>
                    <button
                      onClick={() => addToCart(p, {}, 1)}
                      disabled={p.stock <= 0}
                      className="btn-dark btn-sm mt-2 w-full disabled:opacity-40"
                    >
                      Add to bag
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, render]) => (
                <tr key={label} className="odd:bg-canvas/40">
                  <th className="border-b border-line p-3 text-left align-top text-[11.5px] font-semibold text-muted">
                    {label}
                  </th>
                  {products.map((p) => (
                    <td key={p._id} className="border-b border-l border-line p-3 align-top">
                      {label === 'Rating' ? (
                        <span className="inline-flex items-center gap-1">
                          <Star size={13} className="fill-warn text-warn" /> {render(p)}
                        </span>
                      ) : (
                        render(p)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
              {specLabels.map((label) => (
                <tr key={label} className="odd:bg-canvas/40">
                  <th className="border-b border-line p-3 text-left align-top text-[11.5px] font-semibold text-muted">
                    {label}
                  </th>
                  {products.map((p) => (
                    <td key={p._id} className="border-b border-l border-line p-3 align-top">
                      {p.specs?.find((s) => s.label === label)?.value ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
