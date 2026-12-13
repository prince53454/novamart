import { useEffect, useState, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Check, ChevronRight, Truck, RotateCcw, ShieldCheck, ThumbsUp, Flag, Bell, MapPin, GitCompareArrows } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';
import { inr, discountPercent, shortDate } from '../lib/format';
import { SmartImage, RatingStars, Spinner } from '../components/ui';
import ProductCard from '../components/ProductCard';
import api, { apiError } from '../lib/api';

export default function Product() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { has, toggle } = useWishlist();
  const { has: inCompare, toggle: toggleCompare } = useCompare();
  const toast = useToast();
  const { user } = useAuth();

  const { data, loading, error } = useFetch(`/products/slug/${slug}`, { deps: [slug] });

  const product = data?.product;
  const colors = product?.colors || [];
  const sizes = product?.sizes || [];
  const variants = product?.variants || [];

  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [tab, setTab] = useState('details');

  useEffect(() => {
    if (product) {
      document.title = `NOVAMART — ${product.name}`;
      setColor(product.colors?.[0]?.name || '');
      setSize(product.sizes?.[0] || '');
      setQty(1);
      setActiveImg(0);
    }
  }, [product?.slug]);

  const selectedVariant = useMemo(() => {
    if (!variants.length) return null;
    return variants.find((v) => (!color || v.color === color) && (!size || v.size === size)) || variants[0];
  }, [variants, color, size]);

  const totalStock = product?.stock ?? 0;
  const variantStock = selectedVariant ? (selectedVariant.stock ?? totalStock) : totalStock;
  const unitPrice = (product?.price || 0) + (selectedVariant?.priceDelta || 0);
  const discount = discountPercent(unitPrice, product?.mrp ? product.mrp + (selectedVariant?.priceDelta || 0) : 0);

  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pin, setPin] = useState('');
  const [pinInfo, setPinInfo] = useState(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [alertBusy, setAlertBusy] = useState(false);

  const checkDelivery = async () => {
    if (!/^[1-9]\d{5}$/.test(pin)) {
      toast.error('Enter a valid 6 digit PIN code');
      return;
    }
    setPinBusy(true);
    try {
      const res = await api.post('/check-pin', { pinCode: pin });
      setPinInfo(res.data);
    } catch (err) {
      toast.error(apiError(err).message);
    } finally {
      setPinBusy(false);
    }
  };

  const watchStock = async () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/product/${slug}`)}`);
      return;
    }
    setAlertBusy(true);
    try {
      await api.post('/alerts', { productId: product._id || product.id, type: 'stock' });
      toast.success('We will tell you when this is back in stock');
    } catch (err) {
      toast.error(apiError(err).message);
    } finally {
      setAlertBusy(false);
    }
  };

  const watchPrice = async () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/product/${slug}`)}`);
      return;
    }
    const input = window.prompt(`Tell us the price you want to pay. Now ${inr(unitPrice)}.`, String(Math.round(unitPrice * 0.9)));
    if (!input) return;
    setAlertBusy(true);
    try {
      await api.post('/alerts', { productId: product._id || product.id, type: 'price', targetPrice: Number(input) });
      toast.success('Price alert saved');
    } catch (err) {
      toast.error(apiError(err).message);
    } finally {
      setAlertBusy(false);
    }
  };

  const handleAdd = async () => {
    if (!product) return;
    setAdding(true);
    await addToCart(product, selectedVariant ? { color: selectedVariant.color, size: selectedVariant.size, storage: selectedVariant.storage || '' } : {}, qty);
    setAdding(false);
  };

  const handleBuyNow = async () => {
    await handleAdd();
    navigate('/checkout');
  };

  const [qa, setQa] = useState([]);
  const [qaLoading, setQaLoading] = useState(false);
  const [qText, setQText] = useState('');
  const [ansText, setAnsText] = useState({});
  const [asking, setAsking] = useState(false);

  const loadQa = async () => {
    if (!slug) return;
    setQaLoading(true);
    try {
      const res = await api.get(`/products/${slug}/questions`);
      setQa(res.data.questions || []);
    } catch { setQa([]); } finally { setQaLoading(false); }
  };

  useEffect(() => { if (tab === 'qa') loadQa(); }, [tab, slug]);

  const ask = async (e) => {
    e.preventDefault();
    if (!qText.trim()) return;
    setAsking(true);
    try {
      await api.post(`/products/${slug}/questions`, { question: qText.trim() });
      toast.success('Question posted');
      setQText('');
      loadQa();
    } catch (err) { toast.error(apiError(err).message); } finally { setAsking(false); }
  };

  const answer = async (qid) => {
    const body = (ansText[qid] || '').trim();
    if (!body) return;
    try {
      await api.post(`/questions/${qid}/answers`, { body });
      toast.success('Answer posted');
      setAnsText((s) => ({ ...s, [qid]: '' }));
      loadQa();
    } catch (err) { toast.error(apiError(err).message); }
  };

  const voteHelpful = async (qid) => {
    try {
      await api.post(`/questions/${qid}/helpful`);
      loadQa();
    } catch (err) { toast.error(apiError(err).message); }
  };

  const report = async (qid) => {
    try {
      await api.post(`/questions/${qid}/report`);
      toast.success('Reported — thank you');
    } catch (err) { toast.error(apiError(err).message); }
  };

  const [reviews, setReviews] = useState([]);
  const [ratingInput, setRatingInput] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState('');
  const [reviewFilter, setReviewFilter] = useState(0);
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [postingReview, setPostingReview] = useState(false);

  useEffect(() => {
    if (tab === 'reviews' && data?.reviews) setReviews(data.reviews);
  }, [tab, data]);

  const postReview = async (e) => {
    e.preventDefault();
    setPostingReview(true);
    try {
      const images = reviewPhotos
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);
      await api.post(`/products/${slug}/reviews`, { rating: ratingInput, title: reviewTitle, body: reviewBody, images });
      toast.success('Review posted — thank you');
      setReviewTitle(''); setReviewBody(''); setReviewPhotos('');
      const res = await api.get(`/products/${slug}/reviews`);
      setReviews(res.data.reviews || []);
    } catch (err) { toast.error(apiError(err).message); } finally { setPostingReview(false); }
  };

  const shownReviews = reviews.filter(
    (r) => (!reviewFilter || Math.round(r.rating) === reviewFilter) && (!onlyPhotos || r.images?.length > 0)
  );

  const voteReviewHelpful = async (id) => {
    try {
      const res = await api.post(`/products/reviews/${id}/helpful`);
      setReviews((rs) => rs.map((r) => (r._id === id ? { ...r, helpfulCount: res.data.helpful } : r)));
    } catch (err) { toast.error(apiError(err).message); }
  };

  const [similar, setSimilar] = useState([]);
  const [freq, setFreq] = useState([]);
  const [recent, setRecent] = useState([]);
  useEffect(() => {
    if (!product) return;
    let live = true;
    api.get(`/recommendations/similar/${slug}`).then((r) => live && setSimilar(r.data.items || r.data || [])).catch(() => {});
    api.get(`/recommendations/frequently-bought/${slug}`).then((r) => live && setFreq(r.data.items || r.data || [])).catch(() => {});
    api.get(`/recommendations/recently-viewed`).then((r) => live && setRecent((r.data.items || []).filter((p) => p.slug !== slug))).catch(() => {});
    const sid = localStorage.getItem('nm_session') || (() => { const v = Math.random().toString(36).slice(2); localStorage.setItem('nm_session', v); return v; })();
    api.post('/recommendations/views', { slug }, { headers: { 'x-session-id': sid } }).catch(() => {});
    return () => { live = false; };
  }, [product?.slug]);

  if (loading) {
    return (
      <div className="container-page py-8">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="aspect-square rounded-2xl skeleton" />
          <div className="space-y-4">
            <div className="h-4 w-32 skeleton rounded" />
            <div className="h-8 w-3/4 skeleton rounded" />
            <div className="h-6 w-24 skeleton rounded" />
            <div className="h-20 skeleton rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-bold">Product not found</h1>
        <p className="mt-2 text-sm text-muted">{error || 'This item may have sold out or been removed.'}</p>
        <Link to="/shop" className="btn-primary mt-6 inline-flex">Browse the shop</Link>
      </div>
    );
  }

  const images = product.images?.length ? product.images : [];
  const wished = has(product.id || product._id);

  return (
    <div className="container-page py-6 md:py-8">
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-[12px] text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={12} />
        <Link to={`/shop?category=${encodeURIComponent(product.category || '')}`} className="hover:text-ink">{product.category || 'Shop'}</Link>
        <ChevronRight size={12} />
        <span className="text-ink">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="relative overflow-hidden rounded-2xl border border-line bg-canvas">
            <SmartImage src={images[activeImg]} alt={product.name} ratio="1 / 1" priority className="rounded-2xl" />
            {discount > 0 && <span className="absolute left-3 top-3 rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-white">-{discount}%</span>}
            {product.badge && <span className="absolute left-3 top-11 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">{product.badge}</span>}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button key={src + i} onClick={() => setActiveImg(i)} className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${i === activeImg ? 'border-ink' : 'border-line hover:border-brand/45'}`} aria-label={`View image ${i + 1}`}>
                  <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            <Link to={`/brands/${encodeURIComponent(product.brand || '')}`} className="hover:text-brand">{product.brand}</Link>
            {product.subcategory && ` · ${product.subcategory}`}
          </p>
          <h1 className="mt-1 font-display text-[26px] font-bold leading-tight md:text-[32px]">{product.name}</h1>
          <div className="mt-2 flex items-center gap-2">
            <RatingStars rating={product.rating} size={15} />
            <span className="text-[13px] font-medium">{Number(product.rating || 0).toFixed(1)}</span>
            <button onClick={() => setTab('reviews')} className="text-[13px] text-brand hover:underline">{product.reviewCount || 0} reviews</button>
            <span className="text-[12px] text-muted">· {product.sold || 0} sold</span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-[30px] font-bold text-brand">{inr(unitPrice)}</span>
            {product.mrp && product.mrp > unitPrice && <span className="text-[15px] text-muted line-through">{inr(product.mrp + (selectedVariant?.priceDelta || 0))}</span>}
            {discount > 0 && <span className="rounded-full bg-success/10 px-2 py-0.5 text-[12px] font-bold text-success">{discount}% off</span>}
          </div>
          <p className="mt-1 text-[11.5px] text-muted">Inclusive of all taxes</p>
          <button onClick={watchPrice} disabled={alertBusy} className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-brand hover:underline">
            <Bell size={12} /> Get a price drop alert
          </button>

          {product.description && <p className="mt-4 text-[14px] leading-6 text-muted">{product.description}</p>}

          {product.highlights?.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {product.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-[13px] text-ink/80"><Check size={15} className="mt-0.5 shrink-0 text-success" />{h}</li>
              ))}
            </ul>
          )}

          <div className="mt-5 rounded-xl border border-line bg-white p-3.5">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold"><MapPin size={14} /> Delivery</p>
            <div className="mt-2 flex gap-2">
              <input
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setPinInfo(null);
                }}
                placeholder="Enter PIN code"
                inputMode="numeric"
                aria-label="PIN code for delivery"
                className="input h-10 min-w-0 flex-1"
              />
              <button onClick={checkDelivery} disabled={pinBusy} className="btn-secondary btn-sm shrink-0">
                {pinBusy ? <Spinner /> : 'Check'}
              </button>
            </div>
            {pinInfo ? (
              <p className={`mt-2 text-[12px] ${pinInfo.serviceable ? 'text-success' : 'text-danger'}`}>
                {pinInfo.serviceable
                  ? `Delivers to ${pinInfo.city} by ${shortDate(pinInfo.estimatedDelivery)} · ${pinInfo.codAvailable ? 'Cash on delivery available' : 'Prepaid only'}`
                  : pinInfo.message}
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-muted">Free delivery over ₹999 · 7-day returns</p>
            )}
          </div>

          {colors.length > 0 && (
            <div className="mt-5">
              <p className="text-[12px] font-semibold">Colour: <span className="font-normal text-muted">{color}</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {colors.map((c) => (
                  <button key={c.name} onClick={() => setColor(c.name)} aria-label={c.name} aria-pressed={color === c.name} className={`h-9 w-9 rounded-full border-2 transition ${color === c.name ? 'border-ink ring-2 ring-ink/15' : 'border-line hover:border-brand/50'}`} style={{ backgroundColor: c.hex || '#eee' }} />
                ))}
              </div>
            </div>
          )}

          {sizes.length > 0 && (
            <div className="mt-4">
              <p className="text-[12px] font-semibold">Size: <span className="font-normal text-muted">{size}</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button key={s} onClick={() => setSize(s)} aria-pressed={size === s} className={`h-10 min-w-11 rounded-lg border px-3 text-[13px] font-medium transition ${size === s ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-brand/45 hover:text-brand'}`}>{s}</button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 text-[13px]">
            {variantStock > 0 ? (
              totalStock <= 10 ? (
                <span className="font-semibold text-danger">Hurry — only {totalStock} left</span>
              ) : variantStock <= 2 ? (
                <span className="text-success">In stock <span className="text-muted">— {variantStock} left in this colour and size</span></span>
              ) : (
                <span className="text-success">In stock</span>
              )
            ) : (
              <span className="font-medium text-danger">Out of stock for this option</span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-stretch gap-2">
            <div className="flex items-center rounded-xl border border-line bg-white">
              <button className="h-11 w-11 text-[16px] transition hover:bg-brand-soft hover:text-brand" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
              <span className="w-10 text-center text-[14px] font-semibold" aria-live="polite">{qty}</span>
              <button className="h-11 w-11 text-[16px] transition hover:bg-brand-soft hover:text-brand" onClick={() => setQty((q) => Math.min(10, variantStock || 10, q + 1))} aria-label="Increase quantity">+</button>
            </div>
            <button className="btn-primary min-w-[170px] flex-1" onClick={handleAdd} disabled={variantStock <= 0 || adding}>
              {adding ? <Spinner /> : <ShoppingBag size={16} />}
              {variantStock <= 0 ? 'Out of stock' : 'Add to cart'}
            </button>
            <button onClick={() => toggleCompare(product)} aria-pressed={inCompare(product._id || product.id)} aria-label="Compare this product" className="btn-secondary h-11 w-11 px-0">
              <GitCompareArrows size={18} className={inCompare(product._id || product.id) ? 'text-brand' : ''} />
            </button>
            <button onClick={() => toggle(product)} aria-pressed={wished} aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'} className="btn-secondary h-11 w-11 px-0">
              <Heart size={18} className={wished ? 'fill-brand text-brand' : ''} />
            </button>
          </div>
          <button className="btn-dark mt-2 w-full" onClick={handleBuyNow} disabled={variantStock <= 0 || adding}>
            Buy now
          </button>
          {variantStock <= 0 && (
            <button onClick={watchStock} disabled={alertBusy} className="btn-secondary mt-2 w-full">
              <Bell size={15} /> Notify me when back in stock
            </button>
          )}

          <ul className="mt-5 grid grid-cols-3 gap-2 text-center text-[11px] text-muted">
            <li className="flex flex-col items-center gap-1 rounded-xl border border-line bg-white px-2 py-3"><Truck size={17} className="text-ink" /> Free shipping over ₹999</li>
            <li className="flex flex-col items-center gap-1 rounded-xl border border-line bg-white px-2 py-3"><RotateCcw size={17} className="text-ink" /> 7-day returns</li>
            <li className="flex flex-col items-center gap-1 rounded-xl border border-line bg-white px-2 py-3"><ShieldCheck size={17} className="text-ink" /> Secure checkout</li>
          </ul>
        </div>
      </div>

      <div className="mt-10">
        <div className="flex gap-1 border-b border-line" role="tablist">
          {[['details', 'Details'], ['reviews', `Reviews (${product.reviewCount || 0})`], ['qa', 'Questions & answers']].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`px-4 py-2.5 text-[13px] font-semibold transition ${tab === id ? 'border-b-2 border-brand text-brand' : 'text-muted hover:text-brand'}`}>{label}</button>
          ))}
        </div>

        <div className="py-6">
          {tab === 'details' && (
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <h2 className="font-display text-[16px] font-bold">About this item</h2>
                <p className="mt-2 text-[14px] leading-6 text-muted">{product.description || 'No description provided.'}</p>
              </div>
              {product.specs?.length > 0 && (
                <div>
                  <h2 className="font-display text-[16px] font-bold">Specifications</h2>
                  <dl className="mt-2 divide-y divide-line rounded-2xl border border-line bg-white">
                    {product.specs.map((s) => (
                      <div key={s.label} className="flex justify-between gap-4 px-4 py-2.5 text-[13px]">
                        <dt className="text-muted">{s.label}</dt>
                        <dd className="font-medium">{String(s.value)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          )}

          {tab === 'reviews' && (
            <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[[0, 'All'], [5, '5 star'], [4, '4 star'], [3, '3 star'], [2, '2 star'], [1, '1 star']].map(([value, label]) => (
                    <button
                      key={value}
                      onClick={() => setReviewFilter(value)}
                      className={`rounded-full border px-3 py-1 text-[12px] font-medium transition ${
                        reviewFilter === value ? 'border-ink bg-ink text-white' : 'border-line text-ink/75 hover:border-brand/45 hover:text-brand'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    onClick={() => setOnlyPhotos((v) => !v)}
                    aria-pressed={onlyPhotos}
                    className={`rounded-full border px-3 py-1 text-[12px] font-medium transition ${
                      onlyPhotos ? 'border-ink bg-ink text-white' : 'border-line text-ink/75 hover:border-brand/45 hover:text-brand'
                    }`}
                  >
                    With photos
                  </button>
                </div>

                {reviews.length === 0 && <p className="text-sm text-muted">No reviews yet. Be the first to review this item.</p>}
                {reviews.length > 0 && shownReviews.length === 0 && (
                  <p className="text-sm text-muted">No reviews match this filter.</p>
                )}
                {shownReviews.map((r) => (
                  <article key={r._id || r.id} className="rounded-2xl border border-line bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-canvas text-[11px] font-bold">{(r.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                        <div>
                          <p className="text-[13px] font-semibold">{r.name}{r.verifiedPurchase && <span className="ml-2 rounded-full bg-success/10 px-1.5 py-0.5 text-[10px] font-semibold text-success">Verified purchase</span>}</p>
                          <p className="text-[11px] text-muted">{shortDate(r.createdAt)}</p>
                        </div>
                      </div>
                      <RatingStars rating={r.rating} size={12} />
                    </div>
                    {r.title && <p className="mt-2 text-[14px] font-semibold">{r.title}</p>}
                    <p className="mt-1 text-[13px] leading-6 text-muted">{r.body}</p>
                    {r.images?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {r.images.map((src) => (
                          <a key={src} href={src} target="_blank" rel="noreferrer" className="h-16 w-16 overflow-hidden rounded-lg border border-line">
                            <img src={src} alt="Review photo" className="h-full w-full object-cover" loading="lazy" />
                          </a>
                        ))}
                      </div>
                    )}
                    <button onClick={() => voteReviewHelpful(r._id || r.id)} className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-brand">
                      <ThumbsUp size={13} /> Helpful ({r.helpfulCount ?? r.helpfulBy?.length ?? 0})
                    </button>
                  </article>
                ))}
              </div>
              <div>
                {user && user.role !== 'admin' ? (
                  <form onSubmit={postReview} className="rounded-2xl border border-line bg-white p-5">
                    <h3 className="font-display text-[15px] font-bold">Write a review</h3>
                    <div className="mt-3 flex gap-1" aria-label="Your rating">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" onClick={() => setRatingInput(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={`text-[22px] leading-none ${n <= ratingInput ? 'text-warn' : 'text-line'}`}>★</button>
                      ))}
                    </div>
                    <label className="label mt-4" htmlFor="rt">Headline</label>
                    <input id="rt" className="input" value={reviewTitle} onChange={(e) => setReviewTitle(e.target.value)} placeholder="Sum it up" maxLength={120} />
                    <label className="label mt-3" htmlFor="rb">Review</label>
                    <textarea id="rb" className="input min-h-24" value={reviewBody} onChange={(e) => setReviewBody(e.target.value)} placeholder="What did you like?" maxLength={2000} />
                    <label className="label mt-3" htmlFor="rp">Photo links (optional)</label>
                    <input
                      id="rp"
                      className="input"
                      value={reviewPhotos}
                      onChange={(e) => setReviewPhotos(e.target.value)}
                      placeholder="Paste up to three image links, separated by commas"
                    />
                    <button className="btn-primary mt-4 w-full" disabled={postingReview || !reviewBody.trim()}>{postingReview ? <Spinner /> : 'Post review'}</button>
                    <p className="mt-2 text-[11px] text-muted">Earn loyalty points for every review.</p>
                  </form>
                ) : (
                  <div className="rounded-2xl border border-line bg-white p-5 text-[13px] text-muted">
                    <p>Sign in to write a review.</p>
                    <Link to={`/login?next=${encodeURIComponent(`/product/${slug}`)}`} className="btn-dark btn-sm mt-3 inline-flex">Sign in</Link>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'qa' && (
            <div className="max-w-3xl">
              {user ? (
                <form onSubmit={ask} className="mb-6 rounded-2xl border border-line bg-white p-4">
                  <label className="label" htmlFor="q">Ask a question about this product</label>
                  <div className="flex gap-2">
                    <input id="q" className="input" value={qText} onChange={(e) => setQText(e.target.value)} placeholder="e.g. Is this true to size?" maxLength={500} />
                    <button className="btn-primary shrink-0" disabled={asking || !qText.trim()}>{asking ? <Spinner /> : 'Ask'}</button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted">Answers appear after review. Limit 5 questions a day.</p>
                </form>
              ) : (
                <div className="mb-6 rounded-2xl border border-line bg-white p-4 text-[13px] text-muted">
                  <Link to={`/login?next=${encodeURIComponent(`/product/${slug}`)}`} className="font-semibold text-brand hover:underline">Sign in</Link> to ask a question.
                </div>
              )}

              {qaLoading ? <Spinner /> : qa.length === 0 ? (
                <p className="text-sm text-muted">No questions yet for this product.</p>
              ) : (
                <div className="space-y-4">
                  {qa.map((q) => (
                    <article key={q.id} className="rounded-2xl border border-line bg-white p-4">
                      <p className="text-[14px] font-semibold">Q: {q.question}</p>
                      <p className="mt-0.5 text-[11.5px] text-muted">{q.name} · {shortDate(q.createdAt)}</p>
                      <div className="mt-3 space-y-2">
                        {(q.answers || []).map((a) => (
                          <div key={a.id} className="rounded-xl bg-canvas px-3.5 py-2.5">
                            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">{a.isAdmin ? 'NOVAMART team' : a.name}</p>
                            <p className="mt-0.5 text-[13px] leading-5">{a.body}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button onClick={() => voteHelpful(q.id)} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-brand"><ThumbsUp size={13} /> Helpful ({q.helpful || 0})</button>
                        <button onClick={() => report(q.id)} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-danger"><Flag size={13} /> Report</button>
                      </div>
                      {user && (
                        <div className="mt-3 flex gap-2">
                          <input value={ansText[q.id] || ''} onChange={(e) => setAnsText((s) => ({ ...s, [q.id]: e.target.value }))} placeholder="Write an answer…" className="input h-10 flex-1" maxLength={1000} aria-label="Write an answer" />
                          <button onClick={() => answer(q.id)} className="btn-dark btn-sm shrink-0">Answer</button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {freq.length > 0 && (
        <section className="mt-4">
          <h2 className="mb-4 font-display text-[20px] font-bold">Frequently bought together</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            {freq.slice(0, 5).map((p) => <ProductCard key={p.id || p.slug} product={p} />)}
          </div>
        </section>
      )}

      {similar.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-[20px] font-bold">You may also like</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            {similar.slice(0, 5).map((p) => <ProductCard key={p.id || p.slug} product={p} />)}
          </div>
        </section>
      )}

      {recent.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-[20px] font-bold">Recently viewed</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            {recent.slice(0, 5).map((p) => <ProductCard key={p.id || p.slug} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
