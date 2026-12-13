import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import QuickView from '../components/QuickView';
import { Pagination, SkeletonCard, Breadcrumbs } from '../components/ui';
import { EmptySearchArt } from '../components/Illustrations';
import { useFetch } from '../hooks/useFetch';

const SORTS = [
  ['featured', 'Featured'],
  ['price-asc', 'Price: low to high'],
  ['price-desc', 'Price: high to low'],
  ['rating', 'Highest rated'],
  ['newest', 'Newest'],
];

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const page = Number(params.get('page') || 1);
  const sort = params.get('sort') || 'featured';
  const [quick, setQuick] = useState(null);

  const query = useMemo(() => ({ q, page, limit: 12, sort }), [q, page, sort]);
  const { data, loading, error } = useFetch('/products', { params: query, deps: [JSON.stringify(query)] });

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (!v) next.delete(k);
    else next.set(k, v);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Search' }]} />

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold md:text-[32px]">
            {q ? (
              <>
                Results for <span className="text-brand">“{q}”</span>
              </>
            ) : (
              'Search'
            )}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">
            {loading ? 'Searching…' : `${data?.total ?? 0} product${data?.total === 1 ? '' : 's'} found`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-[12.5px]">
          <SlidersHorizontal size={14} className="text-muted" />
          <select
            value={sort}
            onChange={(e) => setParam('sort', e.target.value)}
            className="h-9 rounded-lg border border-line bg-white px-2.5 font-medium focus:border-brand focus:outline-none"
          >
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="mb-4 rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-[13px] text-danger">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (data?.items || []).length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-line py-16 text-center">
          <EmptySearchArt className="w-48" />
          <p className="mt-4 font-display text-lg font-bold">No products match “{q}”</p>
          <p className="mt-1.5 max-w-sm text-[13px] text-muted">
            Check the spelling, use fewer words, or browse a category instead.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {['Shirts', 'Headphones', 'Sneakers', 'Serum'].map((s) => (
              <Link key={s} to={`/search?q=${encodeURIComponent(s)}`} className="chip hover:border-ink/30">
                {s}
              </Link>
            ))}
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

      {quick && <QuickView product={quick} onClose={() => setQuick(null)} />}
    </div>
  );
}
