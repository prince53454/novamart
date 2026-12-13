export const inr = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

export const inr2 = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);

export const shortDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

export const dateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

export const discountPercent = (price, mrp) =>
  !mrp || mrp <= price ? 0 : Math.round(((mrp - price) / mrp) * 100);

export const titleCase = (s = '') => s.replace(/\b\w/g, (c) => c.toUpperCase());

export const orderStatusLabel = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  return_requested: 'Return requested',
  returned: 'Returned',
  refunded: 'Refunded',
};

export const statusTone = {
  pending: 'bg-warn/10 text-[#8a5c10]',
  confirmed: 'bg-brand-soft text-brand',
  processing: 'bg-brand-soft text-brand',
  packed: 'bg-brand-soft text-brand',
  shipped: 'bg-[#E8F1FB] text-[#25639A]',
  out_for_delivery: 'bg-[#E8F1FB] text-[#25639A]',
  delivered: 'bg-success/10 text-success',
  cancelled: 'bg-danger/10 text-danger',
  return_requested: 'bg-warn/10 text-[#8a5c10]',
  returned: 'bg-canvas text-muted',
  refunded: 'bg-canvas text-muted',
};

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
