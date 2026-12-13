import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, Truck,
  RotateCcw, Headphones, Quote, Flame, ArrowUpRight, Sparkles, Clock3,
} from 'lucide-react';
import ProductCard from '../components/ProductCard';
import QuickView from '../components/QuickView';
import { SmartImage, RatingStars, SkeletonCard, Spinner } from '../components/ui';
import { PaymentIcons } from '../components/Footer';
import Countdown from '../components/Countdown';
import { useFetch } from '../hooks/useFetch';
import api from '../lib/api';
import { initials } from '../lib/format';

/* Small, consistent section header used across the page. */
function SectionBar({ title, subtitle, action, actionHref, icon: Icon }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[18px] font-extrabold tracking-tight sm:text-[21px]">
          {Icon && <Icon size={18} className="text-brand" />}
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 truncate text-[12px] text-muted">{subtitle}</p>}
      </div>
      {action && actionHref && (
        <Link to={actionHref} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-ink transition hover:border-ink/25 hover:bg-canvas">
          {action} <ChevronRight size={13} />
        </Link>
      )}
    </div>
  );
}

const SECTION_LINKS = [
  ['Deals', '#deals'],
  ['Under ₹3,000', '#under-3k'],
  ['Trending', '#trending'],
  ['New arrivals', '#new'],
  ['Best sellers', '#best'],
  ['Brands', '#brands'],
];

function SectionNav() {
  return (
    <div className="sticky top-16 z-40 border-b border-line bg-white/95 backdrop-blur">
      <nav className="container-page flex h-11 items-center gap-1.5 overflow-x-auto no-scrollbar" aria-label="Page sections">
        <span className="mr-1 hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-muted sm:block">Jump to</span>
        {SECTION_LINKS.map(([label, href]) => (
          <a
            key={href}
            href={href}
            className="shrink-0 rounded-full border border-line bg-white px-3 py-1 text-[11.5px] font-semibold text-ink/75 transition hover:border-brand/50 hover:text-brand"
          >
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function Hero({ banners, promos }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || banners.length < 2) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % banners.length), 6000);
    return () => clearInterval(id);
  }, [paused, banners.length]);

  if (!banners.length) return null;
  const slide = banners[index];
  const go = (dir) => setIndex((i) => (i + dir + banners.length) % banners.length);

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <div
        className="relative overflow-hidden rounded-2xl bg-ink lg:col-span-2"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="relative h-[250px] sm:h-[300px] lg:h-[360px]">
          {banners.map((b, i) => (
            <div key={b._id || i} className={`absolute inset-0 transition-opacity duration-700 ${i === index ? 'opacity-100' : 'opacity-0'}`} aria-hidden={i !== index}>
              <img src={b.image} alt="" className="h-full w-full object-cover object-center" loading={i === 0 ? 'eager' : 'lazy'} />
              <div className="absolute inset-0 bg-gradient-to-r from-ink/85 via-ink/45 to-transparent" />
            </div>
          ))}

          <div className="relative flex h-full max-w-md flex-col justify-center px-6 py-6 sm:px-9">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur">
              <Sparkles size={11} /> New season 2026
            </span>
            <h1 className="mt-3 font-display text-[26px] font-extrabold leading-[1.12] text-white sm:text-[32px] lg:text-[38px]">
              {slide.title}
            </h1>
            <p className="mt-2 max-w-sm text-[12.5px] leading-5 text-white/80 sm:text-[13.5px]">
              {slide.subtitle}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to={slide.href || '/shop'} className="btn-primary h-10 px-4 text-[12.5px]">
                {slide.ctaLabel || 'Shop now'} <ArrowRight size={14} />
              </Link>
              <Link to="/deals" className="btn h-10 border border-white/25 px-4 text-[12.5px] font-semibold text-white transition hover:bg-white/10">
                Explore deals
              </Link>
            </div>
          </div>

          <div className="absolute bottom-3 left-6 flex gap-1.5 sm:left-9" role="tablist" aria-label="Choose slide">
            {banners.map((b, i) => (
              <button
                key={b._id || i}
                role="tab"
                aria-selected={i === index}
                aria-label={`Slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1 rounded-full transition-all ${i === index ? 'w-7 bg-white' : 'w-3 bg-white/40 hover:bg-white/70'}`}
              />
            ))}
          </div>
          <div className="absolute bottom-3 right-4 flex gap-1.5">
            <button onClick={() => go(-1)} aria-label="Previous slide" className="grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"><ChevronLeft size={16} /></button>
            <button onClick={() => go(1)} aria-label="Next slide" className="grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"><ChevronRight size={16} /></button>
          </div>
        </div>
      </div>

      {promos.length > 0 && (
        <div className="hidden grid-rows-2 gap-3 lg:grid">
          {promos.slice(0, 2).map((b) => (
            <Link key={b._id} to={b.href || '/shop'} className="group relative overflow-hidden rounded-2xl bg-ink">
              <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent" />
              <div className="relative flex h-full flex-col justify-end p-4">
                <p className="font-display text-[15px] font-bold leading-tight text-white">{b.title}</p>
                <span className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-semibold text-white/85">
                  {b.ctaLabel || 'Shop now'} <ArrowRight size={12} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryStrip({ categories, terms }) {
  if (!categories.length) return null;
  const chips = terms.length ? terms.slice(0, 7).map((t) => t.term) : ['Headphones', 'Sneakers', 'Watch', 'Serum', 'Coffee', 'Laptop'];
  return (
    <section className="container-page pt-4" aria-label="Shop by category">
      <div className="rounded-2xl border border-brand/15 bg-gradient-to-br from-brand-soft via-white to-white p-3 shadow-card sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-3 px-1">
          <h2 className="text-[12.5px] font-bold uppercase tracking-[0.1em] text-ink/70">Shop by category</h2>
          <Link to="/shop" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand hover:underline">
            View all <ChevronRight size={12} />
          </Link>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar sm:grid sm:grid-cols-6 sm:gap-2 lg:grid-cols-10">
          {categories.slice(0, 10).map((c) => (
            <Link key={c.slug} to={`/shop/${c.slug}`} className="group flex w-[86px] shrink-0 flex-col items-center gap-1.5 rounded-xl p-1.5 transition hover:bg-canvas sm:w-auto">
              <img src={c.image} alt={c.name} className="h-14 w-14 rounded-full object-cover ring-1 ring-line transition group-hover:ring-brand/50" loading="lazy" />
              <span className="line-clamp-2 text-center text-[10.5px] font-medium leading-tight text-ink/80 group-hover:text-ink">{c.name}</span>
            </Link>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto border-t border-line px-1 pt-2 no-scrollbar">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Trending</span>
          {chips.map((t) => (
            <Link key={t} to={`/search?q=${encodeURIComponent(t)}`} className="chip shrink-0 hover:border-brand hover:text-brand">{t}</Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function OffersStrip() {
  const offers = [
    { icon: Sparkles, title: '3% off prepaid', text: 'On every prepaid order', to: '/shop' },
    { icon: Truck, title: 'Express delivery', text: '1–2 days for ₹149', to: '/shipping-policy' },
    { icon: Flame, title: 'Deals up to 40%', text: 'New drops every day', to: '/deals' },
    { icon: Clock3, title: 'Track an order', text: 'See live status', to: '/account/orders' },
  ];
  return (
    <section className="container-page pt-3" aria-label="Offers">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {offers.map((o) => (
          <Link key={o.title} to={o.to} className="group flex items-center gap-2.5 rounded-xl border border-brand/20 bg-gradient-to-br from-brand-soft/80 to-white px-3 py-2.5 transition hover:border-brand/50 hover:shadow-card">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand"><o.icon size={15} /></span>
            <span className="min-w-0">
              <span className="block truncate text-[12.5px] font-bold leading-tight">{o.title}</span>
              <span className="block truncate text-[10.5px] text-muted">{o.text}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function TrustBar() {
  const items = [
    { icon: Truck, title: 'Free delivery', text: 'On orders over ₹999' },
    { icon: RotateCcw, title: '7-day returns', text: 'Pickup at your door' },
    { icon: ShieldCheck, title: 'Secure payments', text: 'No card data stored' },
    { icon: Headphones, title: 'Real support', text: '10:00–19:00 IST' },
  ];
  return (
    <section className="container-page pt-4" aria-label="Store promises">
      <div className="flex gap-2 overflow-x-auto rounded-xl border border-brand/20 bg-white px-2 py-2.5 no-scrollbar sm:grid sm:grid-cols-4 sm:divide-x sm:divide-brand/15">
        {items.map((i) => (
          <div key={i.title} className="flex min-w-[190px] items-center gap-2.5 px-3 py-1 sm:min-w-0">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand/10 text-brand"><i.icon size={15} /></span>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold leading-tight">{i.title}</p>
              <p className="truncate text-[10.5px] text-muted">{i.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProductGrid({ products, loading, onQuickView, count = 5 }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: count }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {products.slice(0, count).map((p) => <ProductCard key={p.id} product={p} onQuickView={onQuickView} />)}
    </div>
  );
}

function DealsRow({ products, loading, onQuickView }) {
  const [tab, setTab] = useState('All');
  const endsAt = products.find((p) => p.flashSaleEndsAt)?.flashSaleEndsAt;
  const tabs = useMemo(() => ['All', ...new Set(products.map((p) => p.category).filter(Boolean))].slice(0, 5), [products]);
  const shown = tab === 'All' ? products : products.filter((p) => (p.category || '').toLowerCase() === tab.toLowerCase());
  if (!loading && !products.length) return null;
  return (
    <section id="deals" className="container-page scroll-mt-32 pt-7" aria-label="Flash sale">
      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-gradient-to-r from-danger/10 via-danger/5 to-transparent px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-danger/10 text-danger"><Flame size={16} /></span>
            <div>
              <p className="text-[14px] font-extrabold leading-tight">Flash sale</p>
              <p className="text-[10.5px] text-muted">Deep cuts, limited stock</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1 sm:flex">
              <span className="text-[10.5px] font-medium text-muted">Ends in</span>
              <Countdown endsAt={endsAt || new Date(Date.now() + 36 * 3600 * 1000).toISOString()} />
            </div>
            <Link to="/deals" className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold ring-1 ring-line hover:ring-ink/25">
              All deals <ChevronRight size={12} />
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-line px-3 py-2 no-scrollbar">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11.5px] font-semibold transition ${tab === t ? 'bg-ink text-white' : 'bg-canvas text-ink/70 hover:text-ink'}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex gap-3 overflow-x-auto p-3 no-scrollbar">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="w-[170px] shrink-0 sm:w-[200px]"><SkeletonCard /></div>)
            : shown.length
              ? shown.map((p) => <div key={p.id} className="w-[170px] shrink-0 sm:w-[200px]"><ProductCard product={p} onQuickView={onQuickView} /></div>)
              : <p className="px-2 py-8 text-[12.5px] text-muted">No deals in this group right now.</p>}
        </div>
      </div>
    </section>
  );
}

function TopByCategory({ onQuickView }) {
  const { data } = useFetch('/recommendations/best-by-category');
  const groups = (data?.categories || []).filter((g) => g.products?.length);
  const [tab, setTab] = useState('');

  useEffect(() => {
    if (!tab && groups.length) setTab(groups[0].category);
  }, [data]);

  if (!groups.length) return null;
  const active = groups.find((g) => g.category === tab) || groups[0];

  return (
    <section className="container-page pt-7">
      <SectionBar title="Top rated in each category" subtitle="The best reviewed item in every department." action="All products" actionHref="/shop" />
      <div className="mb-3 flex gap-1.5 overflow-x-auto no-scrollbar">
        {groups.slice(0, 8).map((g) => (
          <button
            key={g.category}
            onClick={() => setTab(g.category)}
            className={`shrink-0 rounded-full px-3 py-1 text-[11.5px] font-semibold transition ${active.category === g.category ? 'bg-ink text-white' : 'border border-line bg-white text-ink/70 hover:text-ink'}`}
          >
            {g.category}
          </button>
        ))}
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
        {active.products.slice(0, 4).map((p) => (
          <div key={p.id} className="w-[170px] shrink-0 sm:w-[200px]">
            <ProductCard product={p} onQuickView={onQuickView} />
          </div>
        ))}
      </div>
    </section>
  );
}

const NOVA_ASKS = [
  { label: 'Gift under ₹1,500', q: 'recommend a gift under 1500' },
  { label: 'Home office', q: 'show me products for a home office' },
  { label: 'Best headphones', q: 'best rated headphones' },
  { label: 'Under ₹3,000', q: 'products under 3000' },
];

function NovaPicks({ onQuickView }) {
  const [active, setActive] = useState('');
  const [state, setState] = useState({ loading: false, text: '', products: [] });

  const ask = async (item) => {
    setActive(item.label);
    setState({ loading: true, text: '', products: [] });
    try {
      const r = await api.post('/assistant/chat', { message: item.q });
      const d = r.data.reply || {};
      setState({ loading: false, text: d.text || '', products: (d.products || []).slice(0, 4) });
    } catch {
      setState({ loading: false, text: 'Nova is busy right now. Try again in a moment.', products: [] });
    }
  };

  return (
    <section className="container-page pt-7">
      <div className="overflow-hidden rounded-2xl border border-brand/20 bg-gradient-to-br from-brand/10 via-white to-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand/15 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-white"><Sparkles size={14} /></span>
            <p className="text-[14px] font-extrabold">Nova picks</p>
            <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-brand">AI</span>
          </div>
          <Link to="/assistant" className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold ring-1 ring-line hover:ring-brand/40">
            Open chat <ArrowUpRight size={12} />
          </Link>
        </div>
        <div className="flex gap-1.5 overflow-x-auto px-4 py-2.5 no-scrollbar">
          {NOVA_ASKS.map((a) => (
            <button
              key={a.label}
              onClick={() => ask(a)}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition ${active === a.label ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink/75 hover:border-brand/50 hover:text-brand'}`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="px-4 pb-4">
          {state.loading && <div className="flex items-center gap-2 py-4 text-[12.5px] text-muted"><Spinner size={16} /> Nova is picking products…</div>}
          {!state.loading && !active && <p className="py-2 text-[12.5px] text-muted">Pick a question. Nova answers with real catalogue products.</p>}
          {!state.loading && state.text && <p className="mb-3 text-[12.5px] leading-5 text-muted">{state.text}</p>}
          {!state.loading && state.products.length > 0 && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {state.products.map((p) => <ProductCard key={p.id} product={p} onQuickView={onQuickView} />)}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function PromoBanners({ banners }) {
  if (!banners.length) return null;
  return (
    <section className="container-page pt-7">
      <div className="grid gap-3 md:grid-cols-2">
        {banners.slice(0, 2).map((b) => (
          <Link key={b._id} to={b.href} className="group relative overflow-hidden rounded-2xl">
            <SmartImage src={b.image} alt={b.title} ratio="21 / 9" imgClassName="transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-tr from-ink/80 via-ink/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <h3 className="max-w-xs font-display text-[17px] font-bold leading-tight text-white sm:text-[21px]">{b.title}</h3>
              <p className="mt-1 max-w-sm text-[11.5px] leading-5 text-white/75 line-clamp-1">{b.subtitle}</p>
              <span className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-white">
                {b.ctaLabel} <ArrowUpRight size={13} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function BrandRow({ brands }) {
  if (!brands.length) return null;
  return (
    <section id="brands" className="container-page scroll-mt-32 pt-7">
      <SectionBar title="Shop by brand" action="All brands" actionHref="/brands" />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {brands.slice(0, 6).map((b) => (
          <Link key={b.slug} to={`/brands/${b.slug}`} className="grid h-16 place-items-center rounded-xl border border-line bg-white transition hover:border-ink/25 hover:shadow-card">
            <span className="font-display text-[12.5px] font-bold tracking-[0.1em] text-ink/70">{b.logoText || b.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Editorial() {
  const cards = [
    { title: 'Summer essentials', text: 'Linen, light cotton and open shoes.', href: '/shop/womens-fashion', img: '/images/products/womens-linen-blouse.jpg' },
    { title: 'Modern technology', text: 'Devices that fit a quiet desk.', href: '/shop/electronics', img: '/images/banners/promo-tech.jpg' },
    { title: 'Everyday style', text: 'Five pieces that do the work.', href: '/shop/mens-fashion', img: '/images/products/mens-oxford-shirt.jpg' },
    { title: 'Home upgrades', text: 'Small changes, calmer rooms.', href: '/shop/furniture', img: '/images/banners/editorial-home.jpg' },
  ];
  return (
    <section className="container-page pt-7">
      <SectionBar title="Guides" subtitle="Four short reads to buy less and use more." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.title} to={c.href} className="group overflow-hidden rounded-2xl border border-line bg-white">
            <SmartImage src={c.img} alt={c.title} ratio="16 / 10" imgClassName="transition-transform duration-500 group-hover:scale-105" />
            <div className="p-3.5">
              <p className="font-display text-[13.5px] font-bold">{c.title}</p>
              <p className="mt-0.5 text-[11.5px] leading-5 text-muted line-clamp-1">{c.text}</p>
              <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-brand">Read guide <ArrowRight size={12} /></span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Testimonials({ reviews }) {
  const [i, setI] = useState(0);
  if (!reviews.length) return null;
  const per = 3;
  const pages = Math.ceil(reviews.length / per);
  const visible = reviews.slice(i * per, i * per + per);

  return (
    <section className="container-page pt-7">
      <div className="flex items-end justify-between gap-3">
        <SectionBar title="What customers say" subtitle="Reviews from the demo catalogue." />
        <div className="mb-4 flex shrink-0 gap-1.5">
          <button onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0} aria-label="Previous reviews" className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white disabled:opacity-40"><ChevronLeft size={15} /></button>
          <button onClick={() => setI((v) => Math.min(pages - 1, v + 1))} disabled={i >= pages - 1} aria-label="Next reviews" className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white disabled:opacity-40"><ChevronRight size={15} /></button>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {visible.map((r) => (
          <figure key={r.id} className="flex h-full flex-col rounded-2xl border border-line bg-white p-4">
            <Quote size={16} className="text-brand/40" />
            <div className="mt-1.5"><RatingStars rating={r.rating} /></div>
            <p className="mt-1.5 text-[13px] font-semibold">{r.title}</p>
            <blockquote className="mt-1 flex-1 text-[12px] leading-5 text-muted line-clamp-4">{r.body}</blockquote>
            <figcaption className="mt-3 flex items-center gap-2 border-t border-line pt-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-canvas text-[10.5px] font-bold">{initials(r.name)}</span>
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-semibold">{r.name}</p>
                {r.product && <p className="truncate text-[10.5px] text-muted">on {r.product}</p>}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function FooterStrip() {
  return (
    <section className="container-page pt-7">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
        <p className="text-[11.5px] text-muted">We accept</p>
        <PaymentIcons />
      </div>
    </section>
  );
}

export default function Home() {
  const [quick, setQuick] = useState(null);
  const [recent, setRecent] = useState([]);
  const { data: bannerData, loading: bannersLoading } = useFetch('/banners', { params: { placement: 'hero' } });
  const { data: promoData } = useFetch('/banners', { params: { placement: 'promo' } });
  const { data: catData } = useFetch('/categories');
  const { data: brandData } = useFetch('/brands');
  const { data: reviewData } = useFetch('/reviews', { params: { limit: 9 } });
  const { data: rec } = useFetch('/recommendations/home', { params: { limit: 8 } });
  const { data: popular } = useFetch('/search/popular');
  const { data: cheap, loading: cheapLoading } = useFetch('/products', { params: { maxPrice: 3000, sort: 'popularity', limit: 10 } });

  const { data: trending, loading: trendingLoading } = useFetch('/products', { params: { sort: 'popularity', limit: 10 } });
  const { data: arrivals, loading: arrivalsLoading } = useFetch('/products', { params: { newArrivals: 'true', sort: 'newest', limit: 10 } });
  const { data: best, loading: bestLoading } = useFetch('/products', { params: { bestSellers: 'true', sort: 'popularity', limit: 10 } });
  const { data: flash, loading: flashLoading } = useFetch('/products', { params: { sort: 'discount', limit: 10 } });

  const banners = bannerData?.banners || [];
  const promos = promoData?.banners || [];
  const categories = catData?.categories || [];
  const brands = brandData?.brands || [];
  const reviews = reviewData?.reviews || [];
  const terms = popular?.terms || [];

  useEffect(() => {
    const sid = typeof window !== 'undefined' ? localStorage.getItem('nm_session') || '' : '';
    api.get('/recommendations/recently-viewed', { params: { limit: 10 }, headers: { 'x-session-id': sid } })
      .then((r) => setRecent((r.data.items || []).slice(0, 5)))
      .catch(() => {});
  }, []);

  const flashProducts = useMemo(
    () => (flash?.items || []).filter((p) => p.discountPercent >= 30).slice(0, 8),
    [flash]
  );
  const forYou = rec?.forYou?.items || rec?.trending?.items || [];

  return (
    <>
      <div className="bg-canvas">
        <div className="container-page pt-3">
          {!bannersLoading && <Hero banners={banners} promos={promos} />}
        </div>
        <CategoryStrip categories={categories} terms={terms} />
        <TrustBar />
        <OffersStrip />
      </div>

      <SectionNav />

      <DealsRow products={flashProducts} loading={flashLoading} onQuickView={setQuick} />

      <section id="under-3k" className="container-page scroll-mt-32 pt-7">
        <SectionBar title="Under ₹3,000" subtitle="Useful picks at small prices." action="Shop all" actionHref="/shop" />
        <ProductGrid products={cheap?.items || []} loading={cheapLoading} onQuickView={setQuick} />
      </section>

      <section id="trending" className="container-page scroll-mt-32 pt-7">
        <SectionBar title="Trending now" subtitle="What people open, save and buy this week." action="Shop all" actionHref="/shop" />
        <ProductGrid products={trending?.items || []} loading={trendingLoading} onQuickView={setQuick} />
      </section>

      <TopByCategory onQuickView={setQuick} />

      <NovaPicks onQuickView={setQuick} />

      <PromoBanners banners={promos} />

      <section className="container-page pt-7">
        <SectionBar title="Recommended for you" subtitle="Picked from your browsing and orders." icon={Sparkles} />
        <ProductGrid products={forYou} loading={false} onQuickView={setQuick} />
      </section>

      <section id="new" className="container-page scroll-mt-32 pt-7">
        <SectionBar title="New arrivals" subtitle="Just landed in the catalogue." action="See all" actionHref="/new-arrivals" />
        <ProductGrid products={arrivals?.items || []} loading={arrivalsLoading} onQuickView={setQuick} />
      </section>

      <section id="best" className="container-page scroll-mt-32 pt-7">
        <SectionBar title="Best sellers" subtitle="The most loved products right now." action="See all" actionHref="/best-sellers" />
        <ProductGrid products={best?.items || []} loading={bestLoading} onQuickView={setQuick} />
      </section>

      {recent.length > 0 && (
        <section className="container-page pt-7">
          <SectionBar title="Recently viewed" subtitle="Pick up where you left off." />
          <ProductGrid products={recent} loading={false} onQuickView={setQuick} />
        </section>
      )}

      <BrandRow brands={brands} />
      <Editorial />
      <Testimonials reviews={reviews} />

      <div className="pt-7" />
      <FooterStrip />
      {quick && <QuickView product={quick} onClose={() => setQuick(null)} />}
    </>
  );
}
