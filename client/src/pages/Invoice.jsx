import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, ChevronLeft } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { inr, shortDate } from '../lib/format';
import { Spinner } from '../components/ui';

export default function Invoice() {
  const { orderId } = useParams();
  const { data, loading, error } = useFetch(`/orders/${orderId}`, { deps: [orderId] });
  const order = data?.order;

  useEffect(() => {
    if (order) document.title = `NOVAMART — Invoice ${order.orderNumber}`;
  }, [order?.orderNumber]);

  if (loading) {
    return (
      <div className="container-page py-20 text-center">
        <Spinner className="mx-auto text-brand" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container-page py-20 text-center">
        <p className="text-[14px] font-medium">Invoice not found.</p>
        <Link to="/account/orders" className="btn-secondary btn-sm mt-4 inline-flex">
          Back to orders
        </Link>
      </div>
    );
  }

  const gst = Math.round(order.tax * 100) / 100;

  return (
    <div className="container-page py-6 md:py-8">
      <style>{`@media print{header,footer,[role="dialog"],.no-print{display:none!important}body{background:#fff}.print-sheet{border:0!important;padding:0!important;box-shadow:none!important}@page{margin:14mm}}`}</style>

      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link to={`/account/orders/${order._id}`} className="inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-ink">
          <ChevronLeft size={14} /> Back to the order
        </Link>
        <button onClick={() => window.print()} className="btn-dark btn-sm">
          <Printer size={14} /> Print or save as PDF
        </button>
      </div>

      <article className="print-sheet mx-auto max-w-3xl rounded-2xl border border-line bg-white p-6 md:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <p className="font-display text-[20px] font-extrabold tracking-tight">NOVAMART</p>
            <p className="mt-1 text-[11.5px] leading-5 text-muted">
              NOVAMART Retail Pvt Ltd
              <br />
              4th Floor, 12 Residency Road, Bengaluru 560001
              <br />
              GSTIN 29AABCN1234M1ZX · support@novamart.example
            </p>
          </div>
          <div className="text-right">
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">Tax invoice</p>
            <p className="mt-1 text-[14px] font-bold">{order.orderNumber}</p>
            <p className="text-[11.5px] text-muted">Placed {shortDate(order.createdAt)}</p>
            <p className="text-[11.5px] text-muted">
              {order.paymentMethod === 'cod'
                ? 'Cash on delivery'
                : order.paymentMethod === 'paylater'
                  ? `Pay later${order.payLaterDueAt ? ` · due ${shortDate(order.payLaterDueAt)}` : ''}`
                  : `Online${order.paymentPlan ? ` · ${order.paymentPlan}` : ''}`}
            </p>
            <p className="text-[11.5px] text-muted">Payment: {order.paymentStatus}</p>
          </div>
        </header>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Billed to</p>
            <p className="mt-1 text-[13px] font-semibold">{order.address?.fullName}</p>
            <p className="text-[12px] leading-5 text-muted">
              {order.address?.house}, {order.address?.street}
              {order.address?.landmark ? `, ${order.address.landmark}` : ''}
              <br />
              {order.address?.city}, {order.address?.state} — {order.address?.pinCode}
              <br />
              {order.address?.phone}
            </p>
          </div>
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Delivery</p>
            <p className="mt-1 text-[12px] leading-5 text-muted">
              {order.shippingMethod === 'express' ? 'Express (1-2 days)' : 'Standard (4-6 days)'}
              <br />
              {order.estimatedDelivery ? `Expected ${shortDate(order.estimatedDelivery)}` : ''}
              {order.trackingId ? (
                <>
                  <br />
                  Tracking {order.trackingId}
                </>
              ) : null}
            </p>
          </div>
        </div>

        <table className="mt-5 w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="border-y border-line bg-canvas/60">
              <th className="p-2.5 text-left font-semibold">Item</th>
              <th className="p-2.5 text-right font-semibold">Qty</th>
              <th className="p-2.5 text-right font-semibold">Rate</th>
              <th className="p-2.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i._id} className="border-b border-line">
                <td className="p-2.5">
                  <span className="font-medium">{i.name}</span>
                  <span className="block text-[11px] text-muted">
                    {i.brand}
                    {[i.variant?.color, i.variant?.size, i.variant?.storage].filter(Boolean).length
                      ? ` · ${[i.variant?.color, i.variant?.size, i.variant?.storage].filter(Boolean).join(' / ')}`
                      : ''}
                  </span>
                </td>
                <td className="p-2.5 text-right">{i.quantity}</td>
                <td className="p-2.5 text-right">{inr(i.unitPrice)}</td>
                <td className="p-2.5 text-right font-medium">{inr(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-4 ml-auto max-w-xs space-y-1.5 text-[12.5px]">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd>{inr(order.itemsTotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-success">
              <dt>Discount {order.couponCode ? `(${order.couponCode})` : ''}</dt>
              <dd>− {inr(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">Shipping</dt>
            <dd>{order.shipping === 0 ? 'Free' : inr(order.shipping)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">GST included (18%)</dt>
            <dd>{inr(gst)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-1.5 text-[14px] font-bold">
            <dt>Total paid</dt>
            <dd>{inr(order.total)}</dd>
          </div>
        </dl>

        <p className="mt-6 border-t border-line pt-3 text-[10.5px] leading-5 text-muted">
          This is a computer generated invoice. Prices include GST. Returns are accepted within 7 days of
          delivery. For help, write to support@novamart.example and quote {order.orderNumber}.
        </p>
      </article>
    </div>
  );
}
