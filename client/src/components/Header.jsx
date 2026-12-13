import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Search, ShoppingBag, Heart, User, Menu, X, ChevronDown, Bell, Sparkles,
  Truck, RotateCcw, ShieldCheck, CircleHelp, Zap, Clock3, TrendingUp, ArrowUpRight,
  LayoutDashboard, Package, MapPin, LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import { useLang } from '../context/LangContext';
import { useDebounced } from '../hooks/useFetch';
import api, { apiError } from '../lib/api';
import { inr } from '../lib/format';

const NAV = [
  ['New arrivals', '/new-arrivals'],
  ['Best sellers', '/best-sellers'],
  ['Deals', '/deals'],
  ['Brands', '/brands'],
];

function Badge({ n }) {
  if (!n) return null;
  return <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">{n > 99 ? '99+' : n}</span>;
}

export default function Header({ onOpenCart }) {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useLang();
  const { count } = useCart();
  const { count: wishCount } = useWishlist();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [sug, setSug] = useState(null);
  const [focused, setFocused] = useState(false);
  const [menu, setMenu] = useState(false);
  const [unread, setUnread] = useState(0);
  const [nova, setNova] = useState(null);
  const [accountMenu, setAccountMenu] = useState(false);
  const boxRef = useRef(null);
  const accountRef = useRef(null);
  const debounced = useDebounced(query, 250);

  useEffect(() => { setMenu(false); setFocused(false); setAccountMenu(false); }, [location.pathname]);
  useEffect(() => {
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setFocused(false);
      if (accountRef.current && !accountRef.current.contains(e.target)) setAccountMenu(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  useEffect(() => {
    if (!debounced?.trim()) { setSug(null); return; }
    let live = true;
    api.get('/search/suggest', { params: { q: debounced } })
      .then((r) => live && setSug(r.data))
      .catch(() => live && setSug(null));
    return () => { live = false; };
  }, [debounced]);
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    api.get('/notifications/unread-count').then((r) => setUnread(r.data.unread ?? r.data.count ?? 0)).catch(() => {});
  }, [user]);

  const submitSearch = (term) => {
    const q = (term || query).trim();
    if (!q) return;
    setFocused(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const askNova = async (term) => {
    const q = (term || query).trim();
    if (!q) return;
    setNova({ loading: true, text: '', products: [], asked: q });
    try {
      const r = await api.post('/assistant/chat', { message: q });
      const d = r.data.reply || {};
      setNova({ loading: false, text: d.text || '', products: d.products || [], asked: q });
    } catch (err) {
      setNova({ loading: false, text: apiError(err).message, products: [], asked: q });
    }
  };

  const isQuestion = (q) => /\?|\b(how|what|where|when|why|which|who|can|do|does|find|recommend|suggest|under|below|gift|compare|return|refund|deliver|shipping|order)\b/i.test(q);

  return (
    <>
      <div className="bg-gradient-to-r from-[#3A2CB8] via-brand-hover to-brand text-white">
        <div className="container-page flex h-9 items-center justify-between gap-4 text-[11px]">
          <p className="flex items-center gap-1.5 font-medium"><Truck size={13} className="text-brand-soft" /> Free delivery over {inr(999)} · Easy 7-day returns</p>
          <div className="hidden items-center gap-5 text-white/70 md:flex">
            <Link to="/track" className="flex items-center gap-1.5 transition hover:text-white"><Clock3 size={13} /> {t('Track order')}</Link>
            <Link to="/help" className="flex items-center gap-1.5 transition hover:text-white"><CircleHelp size={13} /> {t('Help')}</Link>
            <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} className="rounded-full border border-white/25 px-2 py-0.5 text-[10.5px] font-semibold transition hover:border-white/60" aria-label="Change language">
              {lang === 'hi' ? 'English' : 'हिंदी'}
            </button>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-[60] border-b border-brand/15 bg-white/95 backdrop-blur">
        <div className="container-page">
          <div className="flex h-16 items-center gap-3 md:gap-6">
            <button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line md:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={19} /></button>
            <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="NOVAMART home">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-ink font-display text-[17px] font-extrabold text-white shadow-card">N</span>
              <span className="hidden leading-none xs:block">
                <span className="block font-display text-[19px] font-extrabold tracking-[0.02em]">NOVAMART</span>
                <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.24em] text-muted">Everyday essentials</span>
              </span>
            </Link>

            <div ref={boxRef} className="relative hidden min-w-0 flex-1 md:block">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = query.trim();
                  if (q && isQuestion(q)) { askNova(q); return; }
                  submitSearch();
                }}
                role="search"
                aria-label="Search NOVAMART"
              >
                <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                <input value={query} onChange={(e) => { setQuery(e.target.value); setNova(null); }} onFocus={() => setFocused(true)} onKeyDown={(e) => e.key === 'Escape' && setFocused(false)} placeholder={t('Search products, or ask Nova anything…')} aria-label="Search" className="h-11 w-full rounded-full border border-line bg-canvas pl-11 pr-24 text-sm outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10" />
                <button type="submit" className="absolute right-1.5 top-1/2 h-8 -translate-y-1/2 rounded-full bg-ink px-4 text-xs font-semibold text-white transition hover:bg-brand">{t('Search')}</button>
              </form>
              {focused && (
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-white shadow-lift">
                  {query.trim() && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => askNova(query)}
                      className="flex w-full items-center gap-2.5 border-b border-line bg-gradient-to-r from-brand/10 via-brand/5 to-transparent px-4 py-3 text-left text-sm font-medium text-ink transition hover:from-brand/15"
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-white"><Sparkles size={14} /></span>
                      <span className="min-w-0 flex-1 truncate">Ask Nova: “{query.trim()}”</span>
                      <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-brand">AI</span>
                    </button>
                  )}

                  {nova && (
                    <div className="border-b border-line bg-canvas/60 px-4 py-3">
                      <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted"><Sparkles size={12} className="text-brand" /> Nova</p>
                      {nova.loading ? (
                        <p className="py-2 text-sm text-muted">Nova is thinking…</p>
                      ) : (
                        <>
                          <p className="text-sm leading-6 text-ink">{nova.text}</p>
                          {nova.products?.length > 0 && (
                            <div className="mt-2 space-y-1">
                              {nova.products.slice(0, 4).map((p) => (
                                <Link key={p.slug} to={`/product/${p.slug}`} onClick={() => setFocused(false)} className="flex items-center gap-3 rounded-xl px-1 py-1.5 transition hover:bg-brand-soft">
                                  <img src={p.images?.[0]} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-line object-cover" />
                                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{p.name}</span><span className="text-[11px] text-muted">{p.brand}</span></span>
                                  <span className="shrink-0 text-[13px] font-semibold">{inr(p.price)}</span>
                                </Link>
                              ))}
                            </div>
                          )}
                          <Link to="/assistant" onClick={() => setFocused(false)} className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand hover:underline">Open full chat <ArrowUpRight size={12} /></Link>
                        </>
                      )}
                    </div>
                  )}

                  {query.trim() && sug?.corrected && <button onClick={() => { setQuery(sug.corrected); submitSearch(sug.corrected); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm transition hover:bg-brand-soft"><Sparkles size={15} className="text-brand" /> Did you mean <b>{sug.corrected}</b>?</button>}
                  {sug?.products?.length ? sug.products.slice(0, 5).map((p) => (
                    <button key={p.id || p.slug} onClick={() => submitSearch(p.name)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-brand-soft">
                      <img src={p.images?.[0]} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="text-xs text-muted">{p.brand} · {p.category}</span></span>
                      <span className="text-sm font-semibold">{inr(p.price)}</span>
                    </button>
                  )) : query.trim() ? <p className="px-4 py-4 text-sm text-muted">No matches yet. Press Enter to search.</p> : (
                    <div className="p-4">
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"><TrendingUp size={13} /> Popular right now</p>
                      <div className="flex flex-wrap gap-1.5">{['Headphones', 'Sneakers', 'Watch', 'Serum', 'Coffee'].map((t) => <button key={t} onClick={() => submitSearch(t)} className="chip hover:border-ink/30">{t}</button>)}</div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="ml-auto flex items-center gap-1 md:ml-0 md:gap-2">
              <Link to="/account/wishlist" className="relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-brand-soft hover:text-brand" aria-label={`Wishlist, ${wishCount} items`}><Heart size={20} /><Badge n={wishCount} /></Link>
              {user && <Link to="/account/notifications" className="relative hidden h-10 w-10 place-items-center rounded-full transition hover:bg-canvas sm:grid" aria-label="Notifications"><Bell size={20} /><Badge n={unread} /></Link>}
              <button onClick={onOpenCart} className="relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-brand-soft hover:text-brand" aria-label={`Cart, ${count} items`}><ShoppingBag size={20} /><Badge n={count} /></button>
              {user ? (
                <div ref={accountRef} className="relative ml-1 hidden sm:block">
                  <button
                    onClick={() => setAccountMenu((v) => !v)}
                    aria-haspopup="menu"
                    aria-expanded={accountMenu}
                    className="flex items-center gap-2 rounded-full border border-line py-1.5 pl-1.5 pr-3 transition hover:border-brand/40 hover:bg-brand-soft"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">{(user.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                    <span className="max-w-24 truncate text-[13px] font-medium">{user.name.split(' ')[0]}</span>
                    <ChevronDown size={14} className={`text-muted transition ${accountMenu ? 'rotate-180' : ''}`} />
                  </button>
                  {accountMenu && (
                    <div role="menu" className="absolute right-0 top-[calc(100%+8px)] w-60 overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
                      <div className="border-b border-line bg-canvas/60 px-4 py-3">
                        <p className="truncate text-[13px] font-semibold">{user.name}</p>
                        <p className="truncate text-[11.5px] text-muted">{user.email}</p>
                      </div>
                      <div className="p-1.5">
                        {[
                          ['My account', '/account', LayoutDashboard],
                          ['My orders', '/account/orders', Package],
                          ['Addresses', '/account/addresses', MapPin],
                          ['Wishlist', '/account/wishlist', Heart],
                          ['Notifications', '/account/notifications', Bell],
                          ['Profile', '/account/profile', User],
                        ].map(([label, to, Icon]) => (
                          <Link key={to} to={to} role="menuitem" className="group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-ink/80 transition hover:bg-brand-soft hover:text-brand">
                            <Icon size={15} className="text-muted transition group-hover:text-brand" /> {t(label)}
                          </Link>
                        ))}
                      </div>
                      <button
                        onClick={async () => { setAccountMenu(false); await logout(); navigate('/'); }}
                        className="flex w-full items-center gap-2.5 border-t border-line px-4 py-2.5 text-[13px] text-ink/80 transition hover:bg-canvas hover:text-danger"
                      >
                        <LogOut size={15} className="text-muted" /> {t('Sign out')}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link to="/login" className="btn-dark btn-sm ml-1 hidden sm:inline-flex"><User size={15} /> {t('Sign in')}</Link>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = query.trim();
              if (q && isQuestion(q)) { setFocused(false); navigate(`/assistant?q=${encodeURIComponent(q)}`); return; }
              submitSearch();
            }}
            className="relative pb-3 md:hidden"
            role="search"
          >
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-[calc(50%+6px)] text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search or ask Nova')} aria-label="Search" className="h-10 w-full rounded-full border border-line bg-canvas pl-10 pr-4 text-sm outline-none focus:border-brand focus:bg-white" />
          </form>

          <nav className="hidden items-center gap-1 overflow-x-auto pb-3 no-scrollbar md:flex" aria-label="Main">
            <NavLink to="/shop" className={({ isActive }) => `rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${isActive ? 'bg-ink text-white' : 'text-ink/75 hover:bg-brand-soft hover:text-brand'}`}>{t('Shop all')}</NavLink>
            {NAV.map(([label, to]) => (
              <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${isActive ? 'bg-ink text-white' : 'text-ink/75 hover:bg-brand-soft hover:text-brand'}`}>
                {label === 'Deals' && <Zap size={13} className="text-brand" />}{t(label)}
              </NavLink>
            ))}
            <span className="ml-auto hidden items-center gap-4 text-[12px] text-muted xl:flex">
              <span className="flex items-center gap-1.5"><ShieldCheck size={14} /> Secure checkout</span>
              <span className="flex items-center gap-1.5"><RotateCcw size={14} /> 7-day returns</span>
            </span>
          </nav>
        </div>
      </header>

      {menu && (
        <div className="fixed inset-0 z-[80] md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={() => setMenu(false)} aria-label="Close menu" />
          <aside className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-drawer animate-[slide-in-left_.25s_ease_both]">
            <div className="flex items-center justify-between border-b border-line p-4">
              <span className="font-display text-lg font-extrabold">NOVAMART</span>
              <button onClick={() => setMenu(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-canvas" aria-label="Close menu"><X size={19} /></button>
            </div>
            <nav className="space-y-1 overflow-y-auto p-4" aria-label="Mobile">
              {[['Shop all', '/shop'], ...NAV, ['Cart', '/cart']].map(([label, to]) => (
                <Link key={to + label} to={to} className="group flex items-center justify-between rounded-xl px-3 py-3 text-[15px] font-medium transition hover:bg-brand-soft hover:text-brand">{t(label)}<ChevronDown size={16} className="-rotate-90 text-muted" /></Link>
              ))}
              <p className="px-3 pb-1 pt-4 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">{t('My account')}</p>
              {[
                ['My orders', '/account/orders', Package],
                ['Addresses', '/account/addresses', MapPin],
                ['Wishlist', '/account/wishlist', Heart],
                ['Profile', '/account/profile', User],
                ['Notifications', '/account/notifications', Bell],
                ['Loyalty & referrals', '/account/loyalty-referrals', Sparkles],
              ].map(([label, to, Icon]) => (
                <Link key={to + label} to={to} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[14px] font-medium transition hover:bg-brand-soft hover:text-brand"><Icon size={16} className="text-muted" /> {t(label)}</Link>
              ))}
            </nav>
            <div className="mt-auto border-t border-line p-4">
              {user ? (
                <>
                  <Link to="/account" className="btn-primary w-full">My account</Link>
                  <button onClick={async () => { setMenu(false); await logout(); navigate('/'); }} className="btn-secondary mt-2 w-full"><LogOut size={15} /> Sign out</button>
                </>
              ) : (
                <Link to="/login" className="btn-primary w-full">Sign in</Link>
              )}
              <p className="mt-3 text-center text-[11px] text-muted">Free delivery over {inr(999)}</p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
