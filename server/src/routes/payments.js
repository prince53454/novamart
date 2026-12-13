import express from 'express';
import crypto from 'node:crypto';
import Order from '../models/Order.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { awardOrderPoints } from '../services/loyalty.js';
import { completeReferralForOrder } from '../services/referral.js';
import { notify, notifyAdmins } from '../services/notify.js';

const router = express.Router();

function client() {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return null;
  return import('razorpay').then(({ default: Razorpay }) => new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  }));
}

router.get(
  '/config',
  asyncHandler(async (req, res) => {
    res.json({
      provider: 'razorpay',
      mode: env.RAZORPAY_KEY_ID ? 'live-keys' : 'demo',
      keyId: env.RAZORPAY_KEY_ID || null,
      currency: 'INR',
    });
  })
);

/**
 * Create a Razorpay order for an existing NOVAMART order.
 * The amount comes from the database, never from the client.
 */
router.post(
  '/razorpay/create/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.orderId);
    if (!order) throw new ApiError(404, 'Order not found');
    if (String(order.customer) !== String(req.user._id)) throw new ApiError(403, 'Not your order');
    if (order.paymentStatus === 'paid') throw new ApiError(409, 'This order is already paid');

    const rzp = await client();
    if (!rzp) {
      // Demo mode: no gateway keys. The client confirms with a signed test payload.
      const demoPaymentId = `pay_demo_${crypto.randomBytes(6).toString('hex')}`;
      return res.json({
        mode: 'demo',
        keyId: null,
        orderId: order._id,
        amount: Math.round(order.total * 100),
        currency: 'INR',
        demoPaymentId,
        note: 'Razorpay test keys are not configured. This is a demo payment.',
      });
    }

    const created = await rzp.orders.create({
      amount: Math.round(order.total * 100),
      currency: 'INR',
      receipt: order.orderNumber,
      notes: { orderId: String(order._id), orderNumber: order.orderNumber },
    });
    order.razorpayOrderId = created.id;
    await order.save();
    res.json({ mode: 'razorpay', keyId: env.RAZORPAY_KEY_ID, order: created, amount: created.amount, currency: 'INR' });
  })
);

/**
 * Verify the payment signature server side and mark the order paid.
 */
router.post(
  '/razorpay/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { orderId, razorpay_payment_id, razorpay_order_id, razorpay_signature, demo } = req.body || {};
    const order = await Order.findById(orderId);
    if (!order) throw new ApiError(404, 'Order not found');
    if (String(order.customer) !== String(req.user._id)) throw new ApiError(403, 'Not your order');

    if (demo) {
      if (env.RAZORPAY_KEY_ID) throw new ApiError(400, 'Demo payments are not accepted when gateway keys are set');
      if (!String(razorpay_payment_id || '').startsWith('pay_demo_'))
        throw new ApiError(400, 'Invalid demo payment reference');
    } else {
      if (!env.RAZORPAY_KEY_SECRET) throw new ApiError(400, 'Payment gateway is not configured');
      const expected = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      const a = Buffer.from(expected);
      const b = Buffer.from(String(razorpay_signature || ''));
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b))
        throw new ApiError(400, 'Payment signature check failed');
      if (order.razorpayOrderId && order.razorpayOrderId !== razorpay_order_id)
        throw new ApiError(400, 'Payment does not match this order');
    }

    order.paymentStatus = 'paid';
    order.paymentReference = razorpay_payment_id;
    order.status = 'confirmed';
    order.statusHistory.push({ status: 'confirmed', note: 'Payment received' });
    await order.save();

    const points = await awardOrderPoints(order);
    await completeReferralForOrder(order);
    await notify(order.customer, {
      type: 'payment',
      title: 'Payment received',
      body: `We received ₹${order.total.toFixed(2)} for ${order.orderNumber}.`,
      link: `/account/orders/${order._id}`,
      force: true,
    });
    if (points > 0) {
      await notify(order.customer, {
        type: 'reward',
        title: `You earned ${points} points`,
        body: 'Use points on your next order from the rewards page.',
        link: '/account/rewards',
      });
    }
    await notifyAdmins({
      type: 'payment',
      title: 'Payment received',
      body: `${order.orderNumber} · ₹${order.total.toFixed(2)}`,
      link: `/admin/orders/${order._id}`,
    });
    res.json({ order, paid: true, pointsEarned: points });
  })
);

/** Pay later: the order is booked now and paid within 15 days. */
router.post(
  '/paylater/confirm/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.orderId);
    if (!order) throw new ApiError(404, 'Order not found');
    if (String(order.customer) !== String(req.user._id)) throw new ApiError(403, 'Not your order');
    if (order.paymentMethod !== 'paylater') throw new ApiError(400, 'This order is not pay later');
    order.status = 'confirmed';
    order.statusHistory.push({ status: 'confirmed', note: 'Pay later approved' });
    await order.save();
    await notify(order.customer, {
      type: 'payment',
      title: 'Pay later approved',
      body: `${order.orderNumber} is confirmed. Pay ₹${order.total.toFixed(2)} within 15 days.`,
      link: `/account/orders/${order._id}`,
      force: true,
    });
    res.json({ order, paid: false });
  })
);

router.post(
  '/cod/confirm/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.orderId);
    if (!order) throw new ApiError(404, 'Order not found');
    if (String(order.customer) !== String(req.user._id)) throw new ApiError(403, 'Not your order');
    if (order.paymentMethod !== 'cod') throw new ApiError(400, 'This order is not cash on delivery');
    order.status = 'confirmed';
    order.statusHistory.push({ status: 'confirmed', note: 'Cash on delivery confirmed' });
    await order.save();
    await notify(order.customer, {
      type: 'order',
      title: 'Cash on delivery confirmed',
      body: `${order.orderNumber} is confirmed. Pay ₹${order.total.toFixed(2)} on delivery.`,
      link: `/account/orders/${order._id}`,
      force: true,
    });
    res.json({ order, paid: false });
  })
);

export default router;
