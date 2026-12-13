import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Package, Truck, Home, ShoppingBag, Download, Copy, CheckCircle2 } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { inr, shortDate, orderStatusLabel, statusTone } from '../lib/format';
import { Spinner } from '../components/ui';

export default function OrderSuccess() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .get(`/orders/${orderId}`)
      .then((res) => setOrder(res.data.order))
      .catch((err) => setError(apiError(err).message));
  }, [orderId]);

  if (error)
    return (
      <div className="container-page py-20 text-center">
        <p className="font-display text-xl font-bold">{error}</p>
        <Link to="/account/orders" className="btn-primary mt-4">My orders</Link>
      </div>
    );

  if (!order)
    return (
      <div className="container-page py-20 text-center">
        <Spinner size={24} className="mx-auto text-brand" />
      </div>
    );

  return (
    <div className="container-page max-w-3xl py-10 md:py-14">
      <div className="text-center">
        <CheckCircle2 className="mx-auto w-48 h-48 text-success" />
        <h1 className="mt-4 text-[28px] font-bold md:text-[34px]">Order placed</h1>
        <p className="mt-2 text-[13.5px] text-muted">
          Thank you, {order.address?.fullName?.split(' ')[0]}. We sent the confirmation to {order.email}.
        </p>
      </div>

      <div className="mt-7 overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas/60 px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Order number</p>
            <p className="mt-0.5 flex items-center gap-2 font-display text-[16px] font-bold">
              {order.orderNumber}
              <button
                onClick={async () => {
                  await navigator.clipboard?.writeText(order.orderNumber);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                aria-label="Copy order number"
                className="text-muted hover:text-ink"
              >
                {copied ? <CheckCircle2 size={14} className="text-success" /> : <Copy size={14} />}
              </button>
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${statusTone[order.status]}`}>
            {orderStatusLabel[order.status]}
          </span>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Delivery to</p>
            <p className="text-[13px] font-medium">{order.address?.fullName}</p>
            <p className="mt-1 text-[12.5px] leading-5 text-muted">
              {order.address?.house}, {order.address?.street}
              <br />
              {order.address?.city}, {order.address?.state} — {order.address?.pinCode}
              <br />
              {order.address?.phone}
            </p>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Payment</p>
            <p className="text-[13px] font-medium">
              {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Paid online'}
            </p>
            <p className="mt-1 text-[12.5px] text-muted">
              {order.paymentStatus === 'paid' ? `Reference ${order.paymentReference}` : 'Payment due on delivery'}
            </p>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Estimated delivery</p>
            <p className="text-[13px] font-medium">{shortDate(order.estimatedDelivery)}</p>
          </div>
        </div>

        <ul className="divide-y divide-line border-t border-line">
          {order.items.map((i) => (
            <li key={i._id} className="flex items-center gap-3 px-5 py-3">
              <img src={i.image} alt={i.name} className="h-14 w-14 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <Link to={`/product/${i.slug}`} className="line-clamp-1 text-[13px] font-medium hover:text-brand">
                  {i.name}
                </Link>
                <p className="text-[11.5px] text-muted">
                  {[i.variant?.color, i.variant?.size].filter(Boolean).join(' · ')}
                  {i.variant?.color || i.variant?.size ? ' · ' : ''}Qty {i.quantity}
                </p>
              </div>
              <p className="text-[13px] font-semibold">{inr(i.lineTotal)}</p>
            </li>
          ))}
        </ul>

        <div className="border-t border-line px-5 py-4">
          <dl className="ml-auto max-w-xs space-y-1.5 text-[12.5px]">
            <div className="flex justify-between">
              <dt className="text-muted">Items</dt>
              <dd>{inr(order.itemsTotal)}</dd>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Discount</dt>
                <dd>− {inr(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Shipping</dt>
              <dd>{order.shipping === 0 ? 'Free' : inr(order.shipping)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-1.5 text-[14px] font-bold">
              <dt>Total</dt>
              <dd>{inr(order.total)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to={`/account/orders/${order._id}`} className="btn-primary">
          <Truck size={16} /> Track order
        </Link>
        <Link to="/shop" className="btn-secondary">
          <ShoppingBag size={16} /> Continue shopping
        </Link>
        <Link to="/account/orders" className="btn-secondary">
          <Package size={16} /> All orders
        </Link>
        <Link to="/" className="btn-ghost">
          <Home size={16} /> Home
        </Link>
      </div>
    </div>
  );
}