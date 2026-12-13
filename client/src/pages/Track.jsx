import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Package, Truck, Check, MapPin, AlertCircle, Loader2, Search } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { inr, shortDate, dateTime, orderStatusLabel, statusTone } from '../lib/format';
import { Breadcrumbs } from '../components/ui';

const STEPS = ['pending', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

export default function Track() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({ orderNumber: params.get('order') || '', email: '' });
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setOrder(null);
    try {
      const res = await api.get(`/orders/track/${encodeURIComponent(form.orderNumber.trim())}`, {
        params: { email: form.email.trim() },
      });
      setOrder(res.data.order);
    } catch (err) {
      setError(apiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = order ? STEPS.indexOf(order.status) : -1;
  const stopped = order && ['cancelled', 'return_requested', 'returned', 'refunded'].includes(order.status);

  return (
    <div className="container-page py-6 md:py-10">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Track order' }]} />

      <div className="mx-auto max-w-2xl">
        <h1 className="text-[26px] font-bold md:text-[32px]">Track your order</h1>
        <p className="mt-1.5 text-[13px] text-muted">
          Enter the order number and the email you used. You can also{' '}
          <Link to="/account/orders" className="font-medium text-brand hover:underline">
            open your orders
          </Link>
          .
        </p>

        <form onSubmit={submit} className="mt-5 grid gap-3 rounded-2xl border border-line bg-white p-5 sm:grid-cols-[1fr_1fr_auto]">
          <label className="block">
            <span className="label">Order number</span>
            <input
              className="input"
              value={form.orderNumber}
              onChange={(e) => setForm({ ...form, orderNumber: e.target.value.toUpperCase() })}
              placeholder="NM-202612-AB12CD"
              required
            />
          </label>
          <label className="block">
            <span className="label">Email on the order</span>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              required
            />
          </label>
          <button className="btn-primary self-end" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Track
          </button>
        </form>

        {error && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-danger/10 px-3 py-2.5 text-[12.5px] text-danger">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}

        {order && (
          <div className="mt-5 rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-display text-[17px] font-bold">{order.orderNumber}</p>
                <p className="mt-0.5 text-[12px] text-muted">Placed {dateTime(order.createdAt)}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${statusTone[order.status]}`}>
                {orderStatusLabel[order.status]}
              </span>
            </div>

            {stopped ? (
              <p className="mt-4 rounded-xl bg-canvas p-3 text-[12.5px] text-muted">
                {order.status === 'cancelled'
                  ? 'This order was cancelled. A paid order is refunded in 5-7 business days.'
                  : order.status === 'return_requested'
                    ? 'A return is open. Our courier will collect the parcel in 2-4 days.'
                    : 'This order was returned and refunded.'}
              </p>
            ) : (
              <>
                <ol className="mt-5 flex flex-wrap gap-y-4">
                  {STEPS.map((s, i) => {
                    const done = i <= stepIndex;
                    return (
                      <li key={s} className="relative flex flex-1 basis-1/3 flex-col items-center text-center sm:basis-auto">
                        <span
                          className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold ${
                            done ? 'bg-success text-white' : 'bg-canvas text-muted'
                          }`}
                        >
                          {done ? <Check size={13} /> : i + 1}
                        </span>
                        <span className={`mt-1.5 text-[10.5px] ${done ? 'font-medium text-ink' : 'text-muted'}`}>
                          {orderStatusLabel[s]}
                        </span>
                        {i < STEPS.length - 1 && (
                          <span className={`absolute left-1/2 top-3.5 hidden h-px w-full sm:block ${done ? 'bg-success/40' : 'bg-line'}`} />
                        )}
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-5 grid gap-2 border-t border-line pt-4 text-[12.5px] sm:grid-cols-2">
                  <p className="flex items-center gap-1.5">
                    <Truck size={14} className="text-muted" />
                    {order.status === 'delivered'
                      ? 'Delivered'
                      : `Expected by ${shortDate(order.estimatedDelivery)}`}
                  </p>
                  <p className="flex items-center gap-1.5 text-muted">
                    <MapPin size={14} /> {order.city}, {order.state} — {order.pinCode}
                  </p>
                  {order.trackingId && (
                    <p className="text-muted sm:col-span-2">
                      Carrier tracking ID: <span className="font-semibold text-ink">{order.trackingId}</span>
                    </p>
                  )}
                </div>
              </>
            )}

            <ul className="mt-4 divide-y divide-line border-t border-line">
              {order.items.map((i) => (
                <li key={i.slug + i.name} className="flex items-center gap-3 py-3">
                  <img src={i.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/product/${i.slug}`} className="line-clamp-1 text-[12.5px] font-medium hover:text-brand">
                      {i.name}
                    </Link>
                    <p className="text-[11px] text-muted">Qty {i.quantity}</p>
                  </div>
                  <span className="text-[12.5px] font-semibold">{inr(i.lineTotal)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-muted">Order total</span>
              <span className="font-display text-[16px] font-bold">{inr(order.total)}</span>
            </div>

            <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted">
              <Package size={13} className="mt-0.5 shrink-0" />
              Signed in? Open{' '}
              <Link to="/account/orders" className="font-medium text-brand hover:underline">
                My orders
              </Link>{' '}
              for cancel and return actions.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
