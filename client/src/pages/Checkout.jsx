import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check, MapPin, CreditCard, Truck, ShieldCheck, Lock, ChevronLeft, Plus, Loader2, Banknote, Wallet, LocateFixed,
} from 'lucide-react';
import { locateAddress, pinLookup } from '../lib/geo';
import CitySelect from '../components/CitySelect';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { apiError } from '../lib/api';
import { inr } from '../lib/format';
import { addressErrors, contactErrors, hasErrors } from '../lib/validate';
import { Spinner } from '../components/ui';

const STEPS = ['Contact', 'Address', 'Shipping', 'Payment', 'Review'];

const emptyAddress = {
  label: 'Home',
  fullName: '',
  phone: '',
  pinCode: '',
  house: '',
  street: '',
  landmark: '',
  city: '',
  state: '',
  country: 'India',
  isDefault: false,
};

function Field({ label, error, children, hint }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

export default function Checkout() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const { items, totals, coupon, removeCoupon, refresh } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [contact, setContact] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' });
  const [address, setAddress] = useState(() => {
    const def = user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0];
    return def ? { ...def, _id: def._id } : { ...emptyAddress, fullName: user?.name || '' };
  });
  const [saveAddress, setSaveAddress] = useState(true);
  const [shippingMethod, setShippingMethod] = useState('standard');
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [emiOn, setEmiOn] = useState(false);
  const [emiMonths, setEmiMonths] = useState(6);
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [pinInfo, setPinInfo] = useState(null);
  const [errors, setErrors] = useState({});
  const [placing, setPlacing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gateway, setGateway] = useState({ mode: 'demo', keyId: null });

  useEffect(() => {
    api
      .get('/payments/config')
      .then((res) => setGateway(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) navigate('/login?next=/checkout', { replace: true });
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;
    setContact((c) => ({ name: c.name || user.name, email: c.email || user.email, phone: c.phone || user.phone }));
    // The session loads after the first render, so the saved address arrives late.
    setAddress((a) => {
      if (a.city || a.pinCode) return a;
      const def = user.addresses?.find((x) => x.isDefault) || user.addresses?.[0];
      if (def) return { ...def, _id: def._id };
      return { ...a, fullName: a.fullName || user.name, phone: a.phone || user.phone };
    });
  }, [user]);

  const cartItems = useMemo(
    () =>
      items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        variant: i.variant || {},
      })),
    [items]
  );

  useEffect(() => {
    if (!cartItems.length) return;
    let cancelled = false;
    setQuoteLoading(true);
    api
      .post('/orders/quote', { items: cartItems, couponCode: coupon, shippingMethod, paymentMethod })
      .then((res) => !cancelled && setQuote(res.data))
      .catch((err) => !cancelled && toast.error(apiError(err).message))
      .finally(() => !cancelled && setQuoteLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(cartItems), coupon, shippingMethod, paymentMethod]);

  const computed = quote?.totals || totals;

  // EMI at 13% a year. The gateway charges the same total; the plan splits it.
  const emiPerMonth = useMemo(() => {
    const principal = Number(computed.total) || 0;
    const monthlyRate = 0.13 / 12;
    const n = emiMonths;
    const factor = Math.pow(1 + monthlyRate, n);
    return Math.round((principal * monthlyRate * factor) / (factor - 1)) || 0;
  }, [computed.total, emiMonths]);

  const fillFromGps = async () => {
    setLocating(true);
    try {
      const loc = await locateAddress();
      setAddress((a) => ({
        ...a,
        fullName: a.fullName || contact.name,
        phone: a.phone || contact.phone,
        pinCode: loc.pinCode || a.pinCode,
        city: loc.city || a.city,
        state: loc.state || a.state,
        street: loc.street || a.street,
        house: loc.house || a.house,
        landmark: loc.landmark || a.landmark,
      }));
      toast.success('Location filled. Add the house or flat number.');
    } catch (err) {
      toast.error(err.message || 'Could not find your location');
    } finally {
      setLocating(false);
    }
  };

  const fillFromPin = async (pin) => {
    try {
      const info = await pinLookup(pin);
      setAddress((a) => ({ ...a, city: a.city || info.city, state: a.state || info.state }));
    } catch {
      /* the PIN may be new; the user can type the city */
    }
  };

  const checkPin = async () => {
    if (!/^[1-9]\d{5}$/.test(address.pinCode || '')) {
      setErrors((e) => ({ ...e, pinCode: 'Enter a valid 6 digit PIN code' }));
      return;
    }
    try {
      const res = await api.post('/check-pin', { pinCode: address.pinCode });
      setPinInfo(res.data);
      setErrors((e) => ({ ...e, pinCode: undefined }));
    } catch (err) {
      setErrors((e) => ({ ...e, pinCode: apiError(err).message }));
    }
  };

  const validateContact = () => {
    const e = contactErrors(contact);
    setErrors(e);
    return !hasErrors(e);
  };

  const validateAddress = () => {
    const e = addressErrors(address);
    setErrors(e);
    return !hasErrors(e);
  };

  const next = async () => {
    if (step === 0 && !validateContact()) return;
    if (step === 1) {
      if (!validateAddress()) return;
      if (saveAddress && user) {
        try {
          const payload = { ...address };
          const id = payload._id;
          delete payload._id;
          const res = id
            ? await api.patch(`/account/addresses/${id}`, payload)
            : await api.post('/account/addresses', payload);
          await refreshUser();
          if (res.data.addresses) {
            const saved = res.data.addresses.find((a) => a.pinCode === payload.pinCode && a.house === payload.house);
            if (saved) setAddress({ ...saved });
          }
        } catch (err) {
          toast.error(apiError(err).message);
          return;
        }
      }
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const loadRazorpay = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });

  const placeOrder = async () => {
    setPlacing(true);
    setErrors({});
    try {
      const payload = {
        items: cartItems,
        address,
        shippingMethod,
        paymentMethod,
        paymentPlan: emiOn && paymentMethod === 'razorpay' ? `EMI ${emiMonths} months` : '',
        couponCode: coupon || undefined,
      };
      const { data } = await api.post('/orders', payload);
      const order = data.order;

      if (paymentMethod === 'cod') {
        await api.post(`/payments/cod/confirm/${order._id}`);
        await refresh();
        toast.success('Order placed. Pay on delivery.');
        navigate(`/order-success/${order._id}`);
        return;
      }

      if (paymentMethod === 'paylater') {
        await api.post(`/payments/paylater/confirm/${order._id}`);
        await refresh();
        toast.success('Order placed. Pay within 15 days.');
        navigate(`/order-success/${order._id}`);
        return;
      }

      // Create the gateway payment.
      const pay = await api.post(`/payments/razorpay/create/${order._id}`);
      if (pay.data.mode === 'demo') {
        const confirmed = window.confirm(
          'Razorpay test keys are not configured. Continue with a demo payment for this order?'
        );
        if (!confirmed) {
          await api.post(`/orders/${order._id}/cancel`, { reason: 'Payment cancelled by customer' });
          setPlacing(false);
          return;
        }
        await api.post('/payments/razorpay/verify', {
          orderId: order._id,
          demo: true,
          razorpay_payment_id: pay.data.demoPaymentId,
          razorpay_order_id: `order_demo_${order._id}`,
        });
        await refresh();
        toast.success('Demo payment complete');
        navigate(`/order-success/${order._id}`);
        return;
      }

      const ok = await loadRazorpay();
      if (!ok) throw new Error('Cannot load the payment window. Check your connection.');

      const rzp = new window.Razorpay({
        key: pay.data.keyId,
        amount: pay.data.amount,
        currency: pay.data.currency,
        name: 'NOVAMART',
        description: `Order ${order.orderNumber}`,
        order_id: pay.data.order.id,
        prefill: { name: contact.name, email: contact.email, contact: contact.phone },
        theme: { color: '#6D5DFB' },
        handler: async (response) => {
          try {
            await api.post('/payments/razorpay/verify', {
              orderId: order._id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            });
            await refresh();
            navigate(`/order-success/${order._id}`);
          } catch (err) {
            toast.error(apiError(err).message);
          }
        },
        modal: {
          ondismiss: async () => {
            await api.post(`/orders/${order._id}/cancel`, { reason: 'Payment window closed' }).catch(() => {});
            toast.info('Payment cancelled. The order was not confirmed.');
            setPlacing(false);
          },
        },
      });
      rzp.open();
    } catch (err) {
      const e = apiError(err);
      setErrors(e.fields || {});
      toast.error(e.message);
      setPlacing(false);
    }
  };

  if (authLoading) return <div className="container-page py-20 text-center text-muted">Loading…</div>;
  if (!user) return null;

  if (items.length === 0)
    return (
      <div className="container-page py-20 text-center">
        <p className="font-display text-xl font-bold">Your cart is empty</p>
        <Link to="/shop" className="btn-primary mt-4">
          Go to shop
        </Link>
      </div>
    );

  return (
    <div className="container-page py-6 md:py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-[26px] font-bold md:text-[32px]">Checkout</h1>
        <Link to="/cart" className="inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-ink">
          <ChevronLeft size={15} /> Back to cart
        </Link>
      </div>

      <ol className="mb-7 flex flex-wrap items-center gap-2 text-[11.5px]">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${
                i < step ? 'bg-success text-white' : i === step ? 'bg-ink text-white' : 'bg-canvas text-muted'
              }`}
            >
              {i < step ? <Check size={12} /> : i + 1}
            </span>
            <span className={i === step ? 'font-semibold text-ink' : 'text-muted'}>{s}</span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-line sm:w-10" />}
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-line bg-white p-5">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-[16px] font-bold">Contact details</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name" error={errors.name}>
                  <input
                    className={`input ${errors.name ? 'input-error' : ''}`}
                    value={contact.name}
                    onChange={(e) => setContact({ ...contact, name: e.target.value })}
                    autoComplete="name"
                  />
                </Field>
                <Field label="Email address" error={errors.email}>
                  <input
                    type="email"
                    className={`input ${errors.email ? 'input-error' : ''}`}
                    value={contact.email}
                    onChange={(e) => setContact({ ...contact, email: e.target.value })}
                    autoComplete="email"
                  />
                </Field>
              </div>
              <Field label="Mobile number" error={errors.phone} hint="We send delivery updates to this number.">
                <input
                  className={`input ${errors.phone ? 'input-error' : ''}`}
                  value={contact.phone}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value.replace(/[^\d+ ]/g, '') })}
                  inputMode="tel"
                  autoComplete="tel"
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-[16px] font-bold">Delivery address</h2>
                <button type="button" onClick={fillFromGps} disabled={locating} className="btn-secondary btn-sm">
                  {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />} Use my current location
                </button>
              </div>
              {user.addresses?.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {user.addresses.map((a) => (
                    <button
                      key={a._id}
                      onClick={() => setAddress({ ...a })}
                      className={`rounded-xl border p-3 text-left text-[12.5px] transition ${
                        address.pinCode === a.pinCode && address.house === a.house
                          ? 'border-ink bg-canvas'
                          : 'border-line hover:border-ink/30'
                      }`}
                    >
                      <p className="font-semibold">
                        {a.fullName} <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] text-muted">{a.label}</span>
                      </p>
                      <p className="mt-1 leading-5 text-muted">
                        {a.house}, {a.street}
                        <br />
                        {a.city}, {a.state} — {a.pinCode}
                      </p>
                    </button>
                  ))}
                  <button
                    onClick={() => setAddress({ ...emptyAddress, fullName: contact.name, phone: contact.phone })}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-line p-3 text-[12.5px] font-medium text-brand hover:border-brand/40"
                  >
                    <Plus size={14} /> Add new address
                  </button>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name" error={errors.fullName}>
                  <input
                    className={`input ${errors.fullName ? 'input-error' : ''}`}
                    value={address.fullName || ''}
                    onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                  />
                </Field>
                <Field label="Mobile number" error={errors.phone}>
                  <input
                    className={`input ${errors.phone ? 'input-error' : ''}`}
                    value={address.phone || ''}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    inputMode="tel"
                  />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="PIN code" error={errors.pinCode}>
                  <div className="flex gap-2">
                    <input
                      className={`input ${errors.pinCode ? 'input-error' : ''}`}
                      value={address.pinCode || ''}
                      onChange={(e) => {
                        const pin = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setAddress({ ...address, pinCode: pin });
                        setPinInfo(null);
                        if (/^[1-9]\d{5}$/.test(pin)) fillFromPin(pin);
                      }}
                      inputMode="numeric"
                    />
                    <button type="button" onClick={checkPin} className="btn-secondary shrink-0">
                      Check
                    </button>
                  </div>
                </Field>
                <Field label="House / flat / building" error={errors.house}>
                  <input
                    className={`input ${errors.house ? 'input-error' : ''}`}
                    value={address.house || ''}
                    onChange={(e) => setAddress({ ...address, house: e.target.value })}
                  />
                </Field>
              </div>

              {pinInfo && (
                <p className={`text-[12px] ${pinInfo.serviceable ? 'text-success' : 'text-danger'}`}>
                  {pinInfo.serviceable
                    ? `Delivers to ${pinInfo.city} by ${new Date(pinInfo.estimatedDelivery).toDateString()}.`
                    : pinInfo.message}
                </p>
              )}

              <Field label="Street / area" error={errors.street}>
                <input
                  className={`input ${errors.street ? 'input-error' : ''}`}
                  value={address.street || ''}
                  onChange={(e) => setAddress({ ...address, street: e.target.value })}
                />
              </Field>

              <Field label="Landmark" hint="Optional">
                <input
                  className="input"
                  value={address.landmark || ''}
                  onChange={(e) => setAddress({ ...address, landmark: e.target.value })}
                />
              </Field>

              <CitySelect
                city={address.city}
                state={address.state}
                error={errors.city || errors.state}
                onChange={({ city, state }) => setAddress({ ...address, city, state })}
              />

              <label className="flex items-center gap-2 text-[12.5px]">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="h-4 w-4 rounded border-line text-brand focus:ring-brand/30"
                />
                Save this address to my account
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-display text-[16px] font-bold">Shipping method</h2>
              {(quote?.shippingOptions || []).map((o) => (
                <label
                  key={o.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                    shippingMethod === o.key ? 'border-ink bg-canvas' : 'border-line hover:border-ink/25'
                  }`}
                >
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethod === o.key}
                    onChange={() => setShippingMethod(o.key)}
                    className="mt-0.5 h-4 w-4 border-line text-brand focus:ring-brand/30"
                  />
                  <span className="flex-1">
                    <span className="flex items-center gap-2 text-[13.5px] font-semibold">
                      <Truck size={15} /> {o.label}
                    </span>
                    <span className="mt-1 block text-[12px] text-muted">
                      {o.freeAbove && computed.itemsTotal >= o.freeAbove
                        ? 'Free on this order'
                        : `${inr(o.cost)} · ${o.key === 'express' ? '1–2 business days' : '4–6 business days'}`}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-display text-[16px] font-bold">Payment method</h2>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                  paymentMethod === 'razorpay' ? 'border-ink bg-canvas' : 'border-line hover:border-ink/25'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="mt-0.5 h-4 w-4 border-line text-brand focus:ring-brand/30"
                />
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-[13.5px] font-semibold">
                    <CreditCard size={15} /> UPI, cards and net banking
                  </span>
                  <span className="mt-1 block text-[12px] leading-5 text-muted">
                    Secure Razorpay payment. Save 3% with prepaid payment. Your card details go straight to the
                    gateway and are never stored on our servers.
                  </span>
                  <span className="mt-1 block text-[11px] text-muted">
                    {gateway.mode === 'demo' ? 'Demo mode: no live keys configured.' : 'Razorpay test mode active.'}
                  </span>
                </span>
              </label>

              {paymentMethod === 'razorpay' && (
                <div className="rounded-xl border border-line bg-canvas/60 p-4">
                  <label className="flex items-center gap-2 text-[12.5px] font-medium">
                    <input
                      type="checkbox"
                      checked={emiOn}
                      onChange={(e) => setEmiOn(e.target.checked)}
                      className="h-4 w-4 rounded border-line text-brand focus:ring-brand/30"
                    />
                    Pay in EMI
                  </label>
                  {emiOn && (
                    <>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {[3, 6, 9].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setEmiMonths(m)}
                            className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
                              emiMonths === m ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/30'
                            }`}
                          >
                            {m} months
                          </button>
                        ))}
                      </div>
                      <p className="mt-2 text-[11.5px] text-muted">
                        {inr(emiPerMonth)} a month for {emiMonths} months at 13% a year. Total {inr(computed.total)}.
                      </p>
                    </>
                  )}
                </div>
              )}

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                  paymentMethod === 'cod' ? 'border-ink bg-canvas' : 'border-line hover:border-ink/25'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mt-0.5 h-4 w-4 border-line text-brand focus:ring-brand/30"
                />
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-[13.5px] font-semibold">
                    <Banknote size={15} /> Cash on delivery
                  </span>
                  <span className="mt-1 block text-[12px] text-muted">
                    Available on orders up to ₹20,000. Pay the courier when the parcel arrives.
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                  paymentMethod === 'paylater' ? 'border-ink bg-canvas' : 'border-line hover:border-ink/25'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'paylater'}
                  onChange={() => setPaymentMethod('paylater')}
                  className="mt-0.5 h-4 w-4 border-line text-brand focus:ring-brand/30"
                />
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-[13.5px] font-semibold">
                    <Wallet size={15} /> Pay later in 15 days
                  </span>
                  <span className="mt-1 block text-[12px] text-muted">
                    Get the order now and pay {inr(computed.total)} within 15 days. No card needed.
                  </span>
                </span>
              </label>

              <div className="flex items-start gap-2 rounded-xl bg-canvas p-3 text-[11.5px] text-muted">
                <Lock size={14} className="mt-0.5 shrink-0" />
                Payments are processed by Razorpay. NOVAMART never sees or stores your card number.
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="font-display text-[16px] font-bold">Review your order</h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line p-3.5 text-[12.5px]">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold">
                    <MapPin size={14} /> Delivery to
                  </p>
                  <p className="font-medium">{address.fullName}</p>
                  <p className="mt-1 leading-5 text-muted">
                    {address.house}, {address.street}
                    {address.landmark ? `, ${address.landmark}` : ''}
                    <br />
                    {address.city}, {address.state} — {address.pinCode}
                    <br />
                    {address.phone}
                  </p>
                </div>
                <div className="rounded-xl border border-line p-3.5 text-[12.5px]">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold">
                    <Wallet size={14} /> Payment
                  </p>
                  <p className="text-muted">
                    {paymentMethod === 'cod' ? 'Cash on delivery' : 'UPI / card / net banking (Razorpay)'}
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 font-semibold">
                    <Truck size={14} /> Shipping
                  </p>
                  <p className="text-muted">{quote?.totals?.shippingLabel || 'Standard'}</p>
                </div>
              </div>

              <ul className="divide-y divide-line rounded-xl border border-line">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 p-3">
                    <img src={i.image} alt={i.name} className="h-14 w-14 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[12.5px] font-medium">{i.name}</p>
                      <p className="text-[11px] text-muted">
                        {i.variantLabel ? `${i.variantLabel} · ` : ''}Qty {i.quantity}
                      </p>
                    </div>
                    <p className="text-[12.5px] font-semibold">{inr(i.unitPrice * i.quantity)}</p>
                  </li>
                ))}
              </ul>

              <label className="flex items-start gap-2 text-[12px] text-muted">
                <input type="checkbox" defaultChecked className="mt-0.5 h-4 w-4 rounded border-line text-brand" />
                <span>
                  I agree to the{' '}
                  <Link to="/terms" className="font-medium text-ink underline">
                    terms of sale
                  </Link>{' '}
                  and the{' '}
                  <Link to="/return-policy" className="font-medium text-ink underline">
                    return policy
                  </Link>
                  .
                </span>
              </label>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            {step > 0 ? (
              <button onClick={() => setStep((s) => s - 1)} className="btn-secondary btn-sm" disabled={placing}>
                <ChevronLeft size={14} /> Back
              </button>
            ) : (
              <span />
            )}
            {step < STEPS.length - 1 ? (
              <button onClick={next} className="btn-primary">
                Continue
              </button>
            ) : (
              <button onClick={placeOrder} className="btn-primary min-w-40" disabled={placing || quoteLoading}>
                {placing ? (
                  <>
                    <Spinner /> Placing order
                  </>
                ) : (
                  <>Place order · {inr(computed.total)}</>
                )}
              </button>
            )}
          </div>
        </div>

        <aside className="rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-32 lg:self-start">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[15px] font-bold">Order summary</h2>
            {quoteLoading && <Loader2 size={14} className="animate-spin text-muted" />}
          </div>

          <ul className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-2.5">
                <img src={i.image} alt="" className="h-11 w-11 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-[12px] font-medium">{i.name}</p>
                  <p className="text-[11px] text-muted">Qty {i.quantity}</p>
                </div>
                <span className="text-[12px] font-semibold">{inr(i.unitPrice * i.quantity)}</span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-2 border-t border-line pt-3 text-[12.5px]">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-medium">{inr(computed.itemsTotal)}</dd>
            </div>
            {computed.discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Coupon {computed.couponCode || coupon}</dt>
                <dd className="font-medium">− {inr(computed.discount)}</dd>
              </div>
            )}
            {computed.prepaidDiscount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Prepaid discount (3%)</dt>
                <dd className="font-medium">− {inr(computed.prepaidDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Shipping</dt>
              <dd className="font-medium">{computed.shipping === 0 ? 'Free' : inr(computed.shipping)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">GST included</dt>
              <dd className="font-medium">{inr(computed.tax)}</dd>
            </div>
          </dl>

          <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-[13.5px] font-semibold">Total</span>
            <span className="font-display text-[21px] font-bold">{inr(computed.total)}</span>
          </div>

          {coupon && (
            <button onClick={removeCoupon} className="mt-2 text-[11.5px] font-medium text-brand hover:underline">
              Remove coupon {coupon}
            </button>
          )}

          <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted">
            <ShieldCheck size={13} className="mt-0.5 shrink-0" />
            Totals are recalculated on the server before payment. The client cannot change prices.
          </p>
        </aside>
      </div>
    </div>
  );
}
