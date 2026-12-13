import express from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';
import User from '../models/User.js';
import { AbandonedCart } from '../models/Commerce.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateTotals, addBusinessDays, SHIPPING, COD_MAX_TOTAL } from '../utils/pricing.js';
import { sendMail, templates } from '../utils/email.js';
import { validateAddress } from '../utils/validate.js';
import { reserveStock, releaseStock } from '../services/inventory.js';
import { getSettings, redemptionValue, redeemPoints, reverseOrderPoints } from '../services/loyalty.js';
import { notify, notifyAdmins } from '../services/notify.js';

/** A refund or a replacement moves the order through the same pickups. */
const OPEN_RETURN = ['return_requested', 'exchange_requested'];

const router = express.Router();

const GST_RATE = 0.18;

function orderNumber() {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  return `NM-${stamp}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

/** Turn client line items into trusted lines with database prices. */
async function buildLines(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw new ApiError(422, 'Your cart is empty');
  const products = await Product.find({
    _id: { $in: rawItems.map((i) => i.productId).filter((id) => mongoose.isValidObjectId(id)) },
  });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const lines = [];
  for (const raw of rawItems) {
    const product = byId.get(String(raw.productId));
    if (!product || !product.isActive) throw new ApiError(409, 'One product in the cart is no longer available');
    const quantity = Math.max(1, Math.min(Number(raw.quantity) || 1, 10));
    if (product.stock < quantity)
      throw new ApiError(409, `${product.name} has only ${product.stock} left in stock`);
    const variant = raw.variant || {};
    const delta = Number(variant.priceDelta) || 0;
    const unitPrice = product.price + delta;
    lines.push({
      product: product._id,
      name: product.name,
      slug: product.slug,
      brand: product.brand,
      category: product.category,
      image: product.images[0],
      variant,
      unitPrice,
      unitMrp: product.mrp,
      quantity,
      lineTotal: unitPrice * quantity,
    });
  }
  return lines;
}

async function resolveCoupon(code) {
  if (!code) return null;
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase() });
  if (!coupon) throw new ApiError(422, 'Coupon code is not valid');
  return coupon;
}

/** Facts the coupon rules need: first order or not, and earlier uses by this customer. */
async function couponContextFor(userId) {
  if (!userId) return { isFirstOrder: true, usedByCustomer: 0 };
  const [orders, used] = await Promise.all([
    Order.countDocuments({ customer: userId, status: { $nin: ['cancelled'] } }),
    Order.countDocuments({ customer: userId, couponCode: { $ne: '' } }),
  ]);
  return { isFirstOrder: orders === 0, usedByCustomer: used };
}

async function pointsFor(userId, subtotal, requested, totalsDraft) {
  if (!userId || !requested) return { points: 0, discount: 0, reason: '' };
  const user = await User.findById(userId).select('loyaltyBalance');
  const settings = await getSettings();
  const available = Math.min(Number(requested) || 0, user?.loyaltyBalance || 0);
  const result = redemptionValue({ subtotal: totalsDraft, points: available, settings });
  return { points: result.usablePoints, discount: result.discount, reason: result.reason };
}

router.post(
  '/quote',
  asyncHandler(async (req, res) => {
    const { items, couponCode, shippingMethod = 'standard', paymentMethod = 'razorpay', usePoints = 0 } = req.body || {};
    const lines = await buildLines(items);
    let coupon = null;
    let couponMessage = '';
    if (couponCode) {
      coupon = await Coupon.findOne({ code: String(couponCode).toUpperCase() });
      if (!coupon) couponMessage = 'Coupon code is not valid';
    }
    const context = await couponContextFor(req.user?._id);
    const base = calculateTotals({ items: lines, coupon, shippingMethod, paymentMethod, couponContext: context });
    const redeem = await pointsFor(req.user?._id, base.itemsTotal, usePoints, base.total);
    const totals = calculateTotals({
      items: lines,
      coupon,
      shippingMethod,
      paymentMethod,
      couponContext: context,
      pointsDiscount: redeem.discount,
      pointsRedeemed: redeem.points,
    });
    res.json({
      lines,
      totals: {
        ...totals,
        couponMessage: totals.couponMessage || couponMessage,
        pointsMessage: redeem.reason,
        pointsAvailable: req.user?.loyaltyBalance || 0,
      },
      shippingOptions: Object.entries(SHIPPING).map(([key, v]) => ({
        key,
        label: v.label,
        cost: v.cost,
        freeAbove: v.freeAbove === Infinity ? null : v.freeAbove,
      })),
      codAvailable: paymentMethod === 'cod' ? totals.total <= COD_MAX_TOTAL : true,
    });
  })
);

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = { customer: req.user._id };
    if (req.query.status && req.query.status !== 'all') {
      if (req.query.status === 'active')
        filter.status = { $in: ['pending', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery'] };
      else filter.status = req.query.status;
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json({ orders });
  })
);

const trackLimiter = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });

/** Public tracking. The order number and the email on the order must both match. */
router.get(
  '/track/:orderNumber',
  trackLimiter,
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!orderNumber) throw new ApiError(422, 'Enter the order number');
    if (!email) throw new ApiError(422, 'Enter the email used on the order');
    const order = await Order.findOne({ orderNumber });
    if (!order || String(order.email).toLowerCase() !== email) {
      throw new ApiError(404, 'No order matches that number and email');
    }
    res.json({
      order: {
        orderNumber: order.orderNumber,
        status: order.status,
        statusHistory: order.statusHistory,
        estimatedDelivery: order.estimatedDelivery,
        trackingId: order.trackingId,
        shippingMethod: order.shippingMethod,
        paymentMethod: order.paymentMethod,
        paymentPlan: order.paymentPlan,
        payLaterDueAt: order.payLaterDueAt,
        paymentStatus: order.paymentStatus,
        returnType: order.returnType,
        returnPickupAt: order.returnPickupAt,
        refundStatus: order.refundStatus,
        refundAmount: order.refundAmount,
        refundedAt: order.refundedAt,
        total: order.total,
        createdAt: order.createdAt,
        city: order.address?.city,
        state: order.address?.state,
        pinCode: order.address?.pinCode,
        items: order.items.map((i) => ({
          name: i.name,
          slug: i.slug,
          image: i.image,
          quantity: i.quantity,
          lineTotal: i.lineTotal,
        })),
      },
    });
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = mongoose.isValidObjectId(req.params.id)
      ? { _id: req.params.id }
      : { orderNumber: req.params.id };
    const order = await Order.findOne(query).populate('items.product', 'slug images');
    if (!order) throw new ApiError(404, 'Order not found');
    const isOwner = String(order.customer) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') throw new ApiError(403, 'You cannot view this order');
    res.json({ order });
  })
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const {
      items,
      address,
      shippingMethod = 'standard',
      paymentMethod = 'razorpay',
      couponCode,
      usePoints = 0,
      paymentPlan = '',
    } = req.body || {};
    const addressErrors = validateAddress(address);
    if (Object.keys(addressErrors).length) throw new ApiError(422, 'Please check the delivery address', addressErrors);
    if (!['standard', 'express'].includes(shippingMethod)) throw new ApiError(422, 'Choose a shipping method');
    if (!['razorpay', 'cod', 'paylater'].includes(paymentMethod)) throw new ApiError(422, 'Choose a payment method');

    const lines = await buildLines(items);
    const coupon = await resolveCoupon(couponCode);
    const context = await couponContextFor(req.user._id);

    const base = calculateTotals({ items: lines, coupon, shippingMethod, paymentMethod, couponContext: context });
    if (coupon && !base.couponValid) throw new ApiError(422, base.couponMessage || 'Coupon is not valid');

    const redeem = await pointsFor(req.user._id, base.itemsTotal, usePoints, base.total);
    if (Number(usePoints) > 0 && redeem.points === 0)
      throw new ApiError(422, redeem.reason || 'These points cannot be used on this order');

    const totals = calculateTotals({
      items: lines,
      coupon,
      shippingMethod,
      paymentMethod,
      couponContext: context,
      pointsDiscount: redeem.discount,
      pointsRedeemed: redeem.points,
    });
    if (paymentMethod === 'cod' && totals.total > COD_MAX_TOTAL)
      throw new ApiError(422, 'Cash on delivery is not available above ₹20,000. Choose online payment.');

    const order = await Order.create({
      orderNumber: orderNumber(),
      customer: req.user._id,
      email: req.user.email,
      items: lines,
      address: {
        fullName: address.fullName.trim(),
        phone: String(address.phone).replace(/\D/g, '').slice(-10),
        pinCode: String(address.pinCode),
        house: address.house.trim(),
        street: address.street.trim(),
        landmark: address.landmark?.trim() || '',
        city: address.city.trim(),
        state: address.state.trim(),
        country: address.country?.trim() || 'India',
      },
      shippingMethod,
      paymentMethod,
      paymentPlan: String(paymentPlan || '').slice(0, 60),
      payLaterDueAt:
        paymentMethod === 'paylater' ? new Date(Date.now() + 15 * 86400000) : undefined,
      paymentStatus: 'pending',
      status: 'pending',
      statusHistory: [{ status: 'pending', note: 'Order placed' }],
      itemsTotal: totals.itemsTotal,
      discount: totals.discount + totals.prepaidDiscount,
      pointsRedeemed: totals.pointsRedeemed,
      pointsDiscount: totals.pointsDiscount,
      couponCode: totals.couponCode,
      shipping: totals.shipping,
      tax: totals.tax,
      total: totals.total,
      estimatedDelivery: addBusinessDays(new Date(), SHIPPING[shippingMethod].days),
    });

    // Stock is taken with atomic updates. If any line fails, the order is removed.
    try {
      await reserveStock(lines, { order: order._id, actor: req.user._id });
    } catch (error) {
      order.statusHistory.push({ status: 'cancelled', note: 'Stock unavailable during checkout' });
      order.status = 'cancelled';
      await order.save();
      throw new ApiError(error.status || 409, error.message || 'Stock is not available for one item');
    }

    if (coupon) {
      await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: 1 }, $addToSet: { usedBy: req.user._id } });
    }
    if (totals.pointsRedeemed > 0) {
      const ok = await redeemPoints(req.user._id, totals.pointsRedeemed, {
        order: order._id,
        refKey: `order:${order._id}:redeem`,
      });
      if (!ok) {
        // The balance changed between the quote and the debit. Charge the full amount instead.
        order.total = Math.round((order.total + order.pointsDiscount) * 100) / 100;
        order.pointsRedeemed = 0;
        order.pointsDiscount = 0;
        await order.save();
      }
    }

    // Clear purchased lines from the cart and recover any abandoned cart row.
    req.user.cart = req.user.cart.filter(
      (line) => !lines.some((l) => String(l.product) === String(line.product) && !line.savedForLater)
    );
    await req.user.save();
    await AbandonedCart.updateMany(
      { user: req.user._id, status: { $in: ['open', 'reminded'] } },
      { $set: { status: 'recovered', recoveredOrder: order._id, recoveredAt: new Date() } }
    );

    await notify(req.user._id, {
      type: 'order',
      title: 'Order placed',
      body: `${order.orderNumber} for ₹${order.total.toFixed(2)} is confirmed.`,
      link: `/account/orders/${order._id}`,
      meta: { order: String(order._id) },
      force: true,
    });
    await notifyAdmins({
      type: 'order',
      title: 'New order',
      body: `${order.orderNumber} · ₹${order.total.toFixed(2)} · ${req.user.name}`,
      link: `/admin/orders/${order._id}`,
      meta: { order: String(order._id) },
    });

    await sendMail({ to: order.email, ...templates.order(order) }).catch(() => {});

    res.status(201).json({ order });
  })
);

router.post(
  '/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new ApiError(404, 'Order not found');
    if (String(order.customer) !== String(req.user._id)) throw new ApiError(403, 'You cannot cancel this order');
    if (!['pending', 'confirmed', 'processing'].includes(order.status))
      throw new ApiError(409, 'This order can no longer be cancelled. Contact support.');
    order.status = 'cancelled';
    order.cancelReason = String(req.body?.reason || 'Customer cancelled').slice(0, 300);
    order.statusHistory.push({ status: 'cancelled', note: order.cancelReason });
    if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded';
    await order.save();
    await releaseStock(order.items, { order: order._id, actor: req.user._id, type: 'cancel', note: 'Order cancelled' });
    await reverseOrderPoints(order);
    await notify(req.user._id, {
      type: 'order',
      title: 'Order cancelled',
      body: `${order.orderNumber} was cancelled. A refund appears in 5-7 business days when it was paid.`,
      link: `/account/orders/${order._id}`,
      force: true,
    });
    await notifyAdmins({
      type: 'refund',
      title: 'Order cancelled',
      body: `${order.orderNumber} cancelled by the customer`,
      link: `/admin/orders/${order._id}`,
    });
    res.json({ order });
  })
);

router.post(
  '/:id/return',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new ApiError(404, 'Order not found');
    if (String(order.customer) !== String(req.user._id)) throw new ApiError(403, 'You cannot change this order');
    if (order.status !== 'delivered') throw new ApiError(409, 'Returns open after delivery only');
    const deliveredAt = order.statusHistory.find((h) => h.status === 'delivered')?.at || order.updatedAt;
    if (Date.now() - new Date(deliveredAt).getTime() > 7 * 86400000)
      throw new ApiError(409, 'The 7 day return window has passed');

    const type = req.body?.type === 'exchange' ? 'exchange' : 'refund';
    const status = type === 'exchange' ? 'exchange_requested' : 'return_requested';
    order.returnType = type;
    order.status = status;
    order.returnReason = String(req.body?.reason || 'Return requested').slice(0, 300);
    order.returnPickupAt = addBusinessDays(new Date(), 2);
    order.refundStatus = type === 'refund' ? 'pending' : 'none';
    order.refundAmount = type === 'refund' ? order.total : 0;
    order.statusHistory.push({
      status,
      note: `${type === 'exchange' ? 'Replacement' : 'Refund'} requested: ${order.returnReason}`,
    });
    await order.save();
    await notifyAdmins({
      type: 'refund',
      title: type === 'exchange' ? 'Replacement requested' : 'Return requested',
      body: `${order.orderNumber} · ${order.returnReason}`,
      link: `/admin/orders/${order._id}`,
    });
    await notify(order.customer, {
      type: 'order',
      title: type === 'exchange' ? 'Replacement requested' : 'Return requested',
      body:
        type === 'exchange'
          ? `We will swap the item in ${order.orderNumber} after pickup. Keep the packing ready.`
          : `We will collect ${order.orderNumber} and refund ₹${order.total.toFixed(2)} after the pickup.`,
      link: `/account/orders/${order._id}`,
      force: true,
    });
    res.json({ order });
  })
);

export { GST_RATE };
export default router;
