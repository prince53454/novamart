import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Flame, Sparkles, TrendingUp, ArrowRight, ChevronLeft } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import QuickView from '../components/QuickView';
import { Breadcrumbs, Pagination, SkeletonCard, SmartImage, SectionHeading } from '../components/ui';
import { useFetch } from '../hooks/useFetch';

function CollectionPage({ title, eyebrow, description, query, icon: Icon }) {
  const [page, setPage] = useState(1);
  const [quick, setQuick] = useState(null);
  const params = useMemo(() => ({ ...query, page, limit: 16 }), [query, page]);
  const { data, loading, error } = useFetch('/products', { params, deps: [JSON.stringify(params)] });

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: title }]} />
      <div className="mb-6 max-w-2xl">
        <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
          {Icon && <Icon size={13} />} {eyebrow}
        </p>
        <h1 className="text-[28px] font-bold leading-tight md:text-[36px]">{title}</h1>
        <p className="mt-2 text-[13.5px] leading-6 text-muted">{description}</p>
      </div>

      {error && <p className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-[13px] text-danger">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (data?.items || []).length === 0 ? (
        <p className="rounded-2xl border border-line p-10 text-center text-[13px] text-muted">
          Nothing here right now. Check back soon.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {data.items.map((p) => (
              <ProductCard key={p.id} product={p} onQuickView={setQuick} />
            ))}
          </div>
          <Pagination page={data?.page || 1} pages={data?.pages || 1} onChange={setPage} />
        </>
      )}
      {quick && <QuickView product={quick} onClose={() => setQuick(null)} />}
    </div>
  );
}

export function Deals() {
  return (
    <CollectionPage
      title="Deals and offers"
      eyebrow="Save more"
      icon={Flame}
      description="Products with a real markdown. Prices and stock change, so the list moves with them."
      query={{ sort: 'discount', limit: 16 }}
    />
  );
}

export function NewArrivals() {
  return (
    <CollectionPage
      title="New arrivals"
      eyebrow="Just landed"
      icon={Sparkles}
      description="The latest additions, newest first. Small runs, so sizes go quickly."
      query={{ newArrivals: 'true', sort: 'newest' }}
    />
  );
}

export function BestSellers() {
  return (
    <CollectionPage
      title="Best sellers"
      eyebrow="Most loved"
      icon={TrendingUp}
      description="What customers buy again and again, ranked by units sold."
      query={{ bestSellers: 'true', sort: 'popularity' }}
    />
  );
}

export function Brands() {
  const { data, loading } = useFetch('/brands');
  const brands = data?.brands || [];
  return (
    <div className="container-page py-8 md:py-10">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Brands' }]} />
      <div className="mb-8 max-w-2xl">
        <h1 className="text-[28px] font-bold md:text-[36px]">Brands we carry</h1>
        <p className="mt-2 text-[13.5px] leading-6 text-muted">
          Fourteen independent labels across clothing, technology, beauty and home.
        </p>
      </div>
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl skeleton" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => (
            <Link
              key={b.slug}
              to={`/brands/${b.slug}`}
              className="group flex items-center justify-between rounded-2xl border border-line bg-white p-5 transition hover:border-ink/20 hover:shadow-card"
            >
              <div>
                <p className="font-display text-[17px] font-bold tracking-wide">{b.logoText || b.name}</p>
                <p className="mt-0.5 text-[12px] text-muted">{b.tagline}</p>
                <p className="mt-1.5 text-[11.5px] text-muted">{b.productCount} products</p>
              </div>
              <ArrowRight size={17} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function BrandDetail() {
  const { slug } = useParams();
  const { data, loading } = useFetch(`/brands/${slug}`, { deps: [slug] });
  const brand = data?.brand;
  const products = data?.products || [];

  if (loading)
    return (
      <div className="container-page py-10">
        <div className="h-24 rounded-2xl skeleton" />
      </div>
    );

  if (!brand)
    return (
      <div className="container-page py-20 text-center">
        <p className="font-display text-xl font-bold">Brand not found</p>
        <Link to="/brands" className="btn-primary mt-4">
          All brands
        </Link>
      </div>
    );

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Brands', to: '/brands' }, { label: brand.name }]} />
      <div className="mb-8 overflow-hidden rounded-2xl bg-canvas p-6 md:p-10">
        <p className="font-display text-[28px] font-extrabold tracking-wide md:text-[38px]">{brand.logoText || brand.name}</p>
        <p className="mt-1.5 text-[13.5px] text-muted">{brand.tagline}</p>
        {brand.description && <p className="mt-3 max-w-2xl text-[13px] leading-6 text-ink/70">{brand.description}</p>}
        <p className="mt-3 text-[12px] font-medium text-ink/60">{products.length} products</p>
      </div>

      {products.length === 0 ? (
        <p className="rounded-2xl border border-line p-10 text-center text-[13px] text-muted">
          This brand has no active products right now.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
