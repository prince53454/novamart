export const GST_RATE = 0.18;
export const SHIPPING = {
  standard: { label: 'Standard (4-6 business days)', cost: 79, freeAbove: 999, days: 6 },
  express: { label: 'Express (1-2 business days)', cost: 149, freeAbove: Infinity, days: 2 },
};
export const PREPAID_DISCOUNT_PERCENT = 3;
export const COD_MAX_TOTAL = 20000;

export function money(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function getShippingCost(method, subtotalAfterDiscount) {
  const s = SHIPPING[method] || SHIPPING.standard;
  if (s.cost === 0) return 0;
  if (s.freeAbove !== Infinity && subtotalAfterDiscount >= s.freeAbove) return 0;
  return s.cost;
}

/**
 * Coupon check against the real cart. `context.items` are database-priced lines.
 * context: { items, isFirstOrder, usedByCustomer }
 */
export function couponDiscount(coupon, subtotal, context = {}) {
  if (!coupon) return { valid: false, discount: 0, freeShipping: false, message: 'No coupon applied' };
  if (!coupon.isActive) return { valid: false, discount: 0, freeShipping: false, message: 'This coupon is not active' };
  const now = new Date();
  if (coupon.startsAt && new Date(coupon.startsAt) > now)
    return { valid: false, discount: 0, freeShipping: false, message: 'This coupon is not active yet' };
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now)
    return { valid: false, discount: 0, freeShipping: false, message: 'This coupon has expired' };
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit)
    return { valid: false, discount: 0, freeShipping: false, message: 'This coupon has reached its limit' };
  if (coupon.firstOrderOnly && context.isFirstOrder === false)
    return { valid: false, discount: 0, freeShipping: false, message: 'This coupon is for first orders only' };
  if (coupon.perCustomerLimit > 0 && (context.usedByCustomer || 0) >= coupon.perCustomerLimit)
    return {
      valid: false,
      discount: 0,
      freeShipping: false,
      message: 'You have already used this coupon the maximum number of times',
    };

  const items = context.items || [];
  const eligible = typeof coupon.eligibleSubtotal === 'function' ? coupon.eligibleSubtotal(items) : subtotal;
  if (eligible <= 0)
    return { valid: false, discount: 0, freeShipping: false, message: 'This coupon does not apply to items in your cart' };
  if (eligible < coupon.minSubtotal)
    return {
      valid: false,
      discount: 0,
      freeShipping: false,
      message: `Add items worth ₹${Math.ceil(coupon.minSubtotal - eligible)} more to use this coupon`,
    };

  let discount = coupon.type === 'percent' ? (eligible * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, eligible);
  return {
    valid: true,
    discount: money(discount),
    freeShipping: Boolean(coupon.freeShipping),
    message: `Coupon ${coupon.code} applied`,
  };
}

export function addBusinessDays(from, days) {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0) added += 1;
  }
  return d;
}

/**
 * Calculate an order total. Prices come from the database, never the client.
 * Optional points redemption is passed in already capped by the loyalty service.
 */
export function calculateTotals({
  items,
  coupon = null,
  shippingMethod = 'standard',
  paymentMethod = 'razorpay',
  couponContext = {},
  pointsDiscount = 0,
  pointsRedeemed = 0,
}) {
  const itemsTotal = money(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
  const mrpTotal = money(items.reduce((sum, i) => sum + i.unitMrp * i.quantity, 0));
  const c = couponDiscount(coupon, itemsTotal, { ...couponContext, items });
  const discount = c.valid ? c.discount : 0;
  const afterCoupon = money(itemsTotal - discount);
  let prepaidDiscount = 0;
  if (paymentMethod === 'razorpay') {
    prepaidDiscount = money((afterCoupon * PREPAID_DISCOUNT_PERCENT) / 100);
  }
  let shipping = getShippingCost(shippingMethod, afterCoupon);
  if (c.valid && c.freeShipping && shippingMethod === 'standard') shipping = 0;
  const points = Math.min(money(pointsDiscount), money(afterCoupon - prepaidDiscount));
  const total = money(Math.max(0, afterCoupon - prepaidDiscount - points + shipping));
  const tax = money(total - total / (1 + GST_RATE));
  return {
    itemsTotal,
    mrpTotal,
    productSavings: money(mrpTotal - itemsTotal),
    couponCode: c.valid ? coupon.code : '',
    discount,
    prepaidDiscount,
    pointsRedeemed: points > 0 ? Math.round(pointsRedeemed) : 0,
    pointsDiscount: points,
    shipping,
    shippingLabel: (SHIPPING[shippingMethod] || SHIPPING.standard).label,
    tax,
    total,
    couponMessage: coupon ? c.message : '',
    couponValid: coupon ? c.valid : false,
  };
}
