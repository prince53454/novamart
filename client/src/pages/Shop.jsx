import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, ChevronDown, Star, Check } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import QuickView from '../components/QuickView';
import { Breadcrumbs, Pagination, SkeletonCard, ErrorNote } from '../components/ui';
import { useFetch } from '../hooks/useFetch';
import { inr } from '../lib/format';

const SORTS = [
  ['featured', 'Featured'],
  ['popularity', 'Popularity'],
  ['newest', 'Newest first'],
  ['price-asc', 'Price: low to high'],
  ['price-desc', 'Price: high to low'],
  ['rating', 'Highest rated'],
  ['discount', 'Highest discount'],
];

const DISCOUNTS = [10, 20, 30, 40, 50];

function Accordion({ title, children, defaultOpen = true, count }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-line py-3.5">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left"
      >
        <span className="text-[12.5px] font-semibold uppercase tracking-[0.1em]">
          {title} {count ? <span className="text-muted">({count})</span> : null}
        </span>
        <ChevronDown size={15} className={`text-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

function Filters({ facets, filters, setFilter, toggleMulti, clearAll, onClose }) {
  const [brandQuery, setBrandQuery] = useState('');
  const [min, setMin] = useState(filters.minPrice || '');
  const [max, setMax] = useState(filters.maxPrice || '');

  useEffect(() => {
    setMin(filters.minPrice || '');
    setMax(filters.maxPrice || '');
  }, [filters.minPrice, filters.maxPrice]);

  const brands = (facets?.brands || []).filter((b) => b.name.toLowerCase().includes(brandQuery.toLowerCase()));
  const maxPrice = facets?.price?.max || 200000;

  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center justify-between pb-2">
        <p className="font-display text-[15px] font-bold">Filters</p>
        <div className="flex items-center gap-2">
          <button onClick={clearAll} className="text-[11.5px] font-medium text-brand hover:underline">
            Clear all
          </button>
          {onClose && (
            <button onClick={onClose} className="rounded p-1 text-muted lg:hidden" aria-label="Close filters">
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <Accordion title="Category" count={facets?.categories?.length}>
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
          {(facets?.categories || []).map((c) => (
            <li key={c.name}>
              <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={(filters.category || []).includes(c.name)}
                  onChange={() => toggleMulti('category', c.name)}
                  className="h-4 w-4 rounded border-line text-brand focus:ring-brand/30"
                />
                <span className="flex-1">{c.name}</span>
                <span className="text-[11px] text-muted">{c.count}</span>
              </label>
            </li>
          ))}
        </ul>
      </Accordion>

      <Accordion title="Brand">
        {brands.length > 8 && (
          <input
            value={brandQuery}
            onChange={(e) => setBrandQuery(e.target.value)}
            placeholder="Search brands"
            className="mb-2 h-9 w-full rounded-lg border border-line px-3 text-[12.5px] focus:border-brand focus:outline-none"
          />
        )}
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
          {brands.map((b) => (
            <li key={b.name}>
              <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={(filters.brand || []).includes(b.name)}
                  onChange={() => toggleMulti('brand', b.name)}
                  className="h-4 w-4 rounded border-line text-brand focus:ring-brand/30"
                />
                <span className="flex-1">{b.name}</span>
                <span className="text-[11px] text-muted">{b.count}</span>
              </label>
            </li>
          ))}
        </ul>
      </Accordion>

      <Accordion title="Price">
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={min}
            onChange={(e) => setMin(e.target.value)}
            placeholder="Min"
            aria-label="Minimum price"
            className="h-9 w-full rounded-lg border border-line px-2.5 text-[12.5px] focus:border-brand focus:outline-none"
          />
          <span className="text-muted">–</span>
          <input
            type="number"
            value={max}
            onChange={(e) => setMax(e.target.value)}
            placeholder="Max"
            aria-label="Maximum price"
            className="h-9 w-full rounded-lg border border-line px-2.5 text-[12.5px] focus:border-brand focus:outline-none"
          />
        </div>
        <input
          type="range"
          min={0}
          max={maxPrice}
          step={500}
          value={max || maxPrice}
          onChange={(e) => setMax(e.target.value)}
          aria-label="Maximum price slider"
          className="mt-3 w-full accent-[#6D5DFB]"
        />
        <div className="mt-1 flex justify-between text-[11px] text-muted">
          <span>₹0</span>
          <span>{inr(maxPrice)}</span>
        </div>
        <button
          onClick={() => {
            setFilter('minPrice', min);
            setFilter('maxPrice', max);
          }}
          className="btn-primary btn-sm mt-2 w-full"
        >
          Apply price
        </button>
      </Accordion>

      {facets?.colors?.length > 0 && (
        <Accordion title="Colour" defaultOpen={false}>
          <div className="flex flex-wrap gap-2">
            {facets.colors.map((c) => {
              const on = (filters.colors || []).includes(c.name);
              return (
                <button
                  key={c.name}
                  onClick={() => toggleMulti('colors', c.name)}
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={on}
                  className={`relative grid h-8 w-8 place-items-center rounded-full border-2 transition ${
                    on ? 'border-ink' : 'border-line hover:border-muted'
                  }`}
                  style={{ backgroundColor: c.hex || '#ddd' }}
                >
                  {on && <Check size={13} className="text-white drop-shadow" />}
                </button>
              );
            })}
          </div>
        </Accordion>
      )}

      {facets?.sizes?.length > 0 && (
        <Accordion title="Size" defaultOpen={false}>
          <div className="flex flex-wrap gap-1.5">
            {facets.sizes.map((s) => {
              const on = (filters.sizes || []).includes(s);
              return (
                <button
                  key={s}
                  onClick={() => toggleMulti('sizes', s)}
                  aria-pressed={on}
                  className={`h-8 min-w-10 rounded-lg border px-2 text-[12px] font-medium transition ${
                    on ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink/40'
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </Accordion>
      )}

      <Accordion title="Rating" defaultOpen={false}>
        <div className="space-y-1">
          {[4, 3, 2].map((r) => (
            <button
              key={r}
              onClick={() => setFilter('rating', filters.rating === String(r) ? '' : String(r))}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] transition ${
                filters.rating === String(r) ? 'bg-canvas font-semibold' : 'hover:bg-canvas'
              }`}
            >
              <span className="inline-flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={12} className={s <= r ? 'fill-warn text-warn' : 'text-line'} />
                ))}
              </span>
              {r} & above
            </button>
          ))}
        </div>
      </Accordion>

      <Accordion title="Discount" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {DISCOUNTS.map((d) => {
            const on = (filters.discount || []).includes(String(d));
            return (
              <button
                key={d}
                onClick={() => toggleMulti('discount', String(d))}
                aria-pressed={on}
                className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition ${
                  on ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink/40'
                }`}
              >
                {d}% or more
              </button>
            );
          })}
        </div>
      </Accordion>

      <Accordion title="Availability" defaultOpen={false}>
        <div className="space-y-1">
          {[
            ['in_stock', 'In stock'],
            ['out_of_stock', 'Out of stock'],
          ].map(([v, label]) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 text-[13px]">
              <input
                type="radio"
                name="availability"
                checked={filters.availability === v}
                onChange={() => setFilter('availability', filters.availability === v ? '' : v)}
                className="h-4 w-4 border-line text-brand focus:ring-brand/30"
              />
              {label}
            </label>
          ))}
        </div>
      </Accordion>
    </div>
  );
}

export default function Shop() {
  const { category } = useParams();
  const [params, setParams] = useSearchParams();
  const [quick, setQuick] = useState(null);
  const [mobileFilters, setMobileFilters] = useState(false);

  const page = Number(params.get('page') || 1);
  const sort = params.get('sort') || 'featured';

  const filters = useMemo(
    () => ({
      category: params.get('category') ? params.get('category').split(',') : [],
      brand: params.get('brand') ? params.get('brand').split(',') : [],
      colors: params.get('colors') ? params.get('colors').split(',') : [],
      sizes: params.get('sizes') ? params.get('sizes').split(',') : [],
      discount: params.get('discount') ? params.get('discount').split(',') : [],
      rating: params.get('rating') || '',
      availability: params.get('availability') || '',
      minPrice: params.get('minPrice') || '',
      maxPrice: params.get('maxPrice') || '',
    }),
    [params]
  );

  const query = useMemo(() => {
    const q = { page, limit: 12, sort };
    if (filters.category.length) q.category = filters.category.join(',');
    if (filters.brand.length) q.brand = filters.brand.join(',');
    if (filters.colors.length) q.colors = filters.colors.join(',');
    if (filters.sizes.length) q.sizes = filters.sizes.join(',');
    if (filters.discount.length) q.discount = filters.discount.join(',');
    if (filters.rating) q.rating = filters.rating;
    if (filters.availability) q.availability = filters.availability;
    if (filters.minPrice) q.minPrice = filters.minPrice;
    if (filters.maxPrice) q.maxPrice = filters.maxPrice;
    return q;
  }, [page, sort, filters]);

  const { data, loading, error, reload } = useFetch('/products', { params: query, deps: [JSON.stringify(query)] });
  const facetsQuery = filters.category.length ? { category: filters.category.join(',') } : {};
  const { data: facets } = useFetch('/products/facets', { params: facetsQuery, deps: [facetsQuery.category || ''] });
  const { data: catData } = useFetch('/categories');

  const activeCategory = category ? (catData?.categories || []).find((c) => c.slug === category) : null;

  useEffect(() => {
    if (category) {
      const name = activeCategory?.name;
      if (name && !filters.category.includes(name)) {
        const next = new URLSearchParams(params);
        next.set('category', name);
        next.delete('page');
        setParams(next, { replace: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, activeCategory?.name]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  const setFilter = (key, value) => setParam(key, value);
  const toggleMulti = (key, value) => {
    const current = filters[key] || [];
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    setParam(key, next.join(','));
  };

  const clearAll = () => {
    const next = new URLSearchParams(params);
    ['category', 'brand', 'colors', 'sizes', 'discount', 'rating', 'availability', 'minPrice', 'maxPrice', 'page'].forEach(
      (k) => next.delete(k)
    );
    setParams(next);
  };

  const chips = [
    ...filters.category.map((v) => ({ key: 'category', value: v, label: v })),
    ...filters.brand.map((v) => ({ key: 'brand', value: v, label: v })),
    ...filters.colors.map((v) => ({ key: 'colors', value: v, label: v })),
    ...filters.sizes.map((v) => ({ key: 'sizes', value: v, label: `Size ${v}` })),
    ...filters.discount.map((v) => ({ key: 'discount', value: v, label: `${v}%+ off` })),
    ...(filters.rating ? [{ key: 'rating', value: filters.rating, label: `${filters.rating}★ & above` }] : []),
    ...(filters.availability
      ? [{ key: 'availability', value: filters.availability, label: filters.availability === 'in_stock' ? 'In stock' : 'Out of stock' }]
      : []),
    ...(filters.minPrice || filters.maxPrice
      ? [{ key: 'price', value: '', label: `₹${filters.minPrice || 0} – ₹${filters.maxPrice || 'any'}` }]
      : []),
  ];

  const removeChip = (chip) => {
    if (chip.key === 'price') {
      const next = new URLSearchParams(params);
      next.delete('minPrice');
      next.delete('maxPrice');
      setParams(next);
      return;
    }
    toggleMulti(chip.key, chip.value);
  };

  const title = activeCategory?.name || 'All products';
  const description =
    activeCategory?.description ||
    'Fashion, technology, beauty and home. Filter by category, brand, price, colour and size.';
  const total = data?.total ?? 0;

  const filterPanel = (
    <Filters
      facets={facets}
      filters={filters}
      setFilter={setFilter}
      toggleMulti={toggleMulti}
      clearAll={clearAll}
      onClose={() => setMobileFilters(false)}
    />
  );

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Shop', to: '/shop' },
          ...(activeCategory ? [{ label: activeCategory.name }] : []),
        ]}
      />

      <div className="mb-6 max-w-2xl">
        <h1 className="text-[28px] font-bold leading-tight md:text-[36px]">{title}</h1>
        <p className="mt-2 text-[13.5px] leading-6 text-muted">{description}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-32">{filterPanel}</div>
        </aside>

        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button onClick={() => setMobileFilters(true)} className="btn-secondary btn-sm lg:hidden">
                <SlidersHorizontal size={14} /> Filters
                {chips.length > 0 && (
                  <span className="grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] text-white">
                    {chips.length}
                  </span>
                )}
              </button>
              <p className="text-[12.5px] text-muted">
                {loading ? 'Loading…' : `${total} product${total === 1 ? '' : 's'}`}
              </p>
            </div>
            <label className="flex items-center gap-2 text-[12.5px]">
              <span className="text-muted">Sort</span>
              <select
                value={sort}
                onChange={(e) => setParam('sort', e.target.value)}
                className="h-9 rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-medium focus:border-brand focus:outline-none"
              >
                {SORTS.map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-1.5">
              {chips.map((chip) => (
                <span key={`${chip.key}-${chip.value}`} className="chip bg-canvas">
                  {chip.label}
                  <button onClick={() => removeChip(chip)} aria-label={`Remove ${chip.label} filter`}>
                    <X size={12} />
                  </button>
                </span>
              ))}
              <button onClick={clearAll} className="text-[12px] font-semibold text-brand hover:underline">
                Clear all
              </button>
            </div>
          )}

          {error && <ErrorNote message={error} onRetry={reload} />}

          {loading ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : (data?.items || []).length === 0 ? (
            <div className="rounded-2xl border border-line bg-white p-10 text-center">
              <p className="font-display text-lg font-bold">No products match these filters</p>
              <p className="mx-auto mt-2 max-w-sm text-[13px] text-muted">
                Remove a filter or two, or browse all products in this category.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button onClick={clearAll} className="btn-primary btn-sm">
                  Clear filters
                </button>
                <Link to="/shop" className="btn-secondary btn-sm">
                  All products
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {(data?.items || []).map((p) => (
                  <ProductCard key={p.id} product={p} onQuickView={setQuick} />
                ))}
              </div>
              <Pagination page={data?.page || 1} pages={data?.pages || 1} onChange={(p) => setParam('page', p)} />
            </>
          )}
        </div>
      </div>

      {mobileFilters && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileFilters(false)} />
          <div className="absolute inset-y-0 right-0 w-[90%] max-w-sm overflow-y-auto bg-white p-3 shadow-drawer animate-slide-in">
            {filterPanel}
            <button onClick={() => setMobileFilters(false)} className="btn-primary mt-3 w-full">
              Show {total} results
            </button>
          </div>
        </div>
      )}

      {quick && <QuickView product={quick} onClose={() => setQuick(null)} />}
    </div>
  );
}
