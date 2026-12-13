import express from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import Review from '../models/Review.js';
import Coupon from '../models/Coupon.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAdmin } from '../middleware/auth.js';
import { slugify } from '../utils/slug.js';
import {
  AbandonedCart,
  InventoryMovement,
  ProductBundle,
  ProductQuestion,
  RewardSettings,
} from '../models/Commerce.js';
import { Notification, ProductView, Referral, LoyaltyTransaction } from '../models/Engagement.js';
import { adjustStock } from '../services/inventory.js';
import { notify, notifyAdmins } from '../services/notify.js';
import { getSettings } from '../services/loyalty.js';
import { SEGMENTS, segmentFor } from '../services/segments.js';

const router = express.Router();
router.use(requireAdmin);

/* ---------------- bundles ---------------- */

async function bundlePayload(body = {}) {
  const name = String(body.name || '').trim();
  if (name.length < 3) throw new ApiError(422, 'Bundle name is required');
  const ids = Array.isArray(body.products) ? body.products.filter((id) => mongoose.isValidObjectId(id)) : [];
  if (ids.length < 2) throw new ApiError(422, 'A bundle needs at least two products');
  const products = await Product.find({ _id: { $in: ids } }).select('price name');
  if (products.length !== ids.length) throw new ApiError(422, 'One product is not valid');
  const regular = products.reduce((sum, p) => sum + p.price, 0);
  const price = Number(body.bundlePrice);
  if (!(price > 0)) throw new ApiError(422, 'Bundle price must be more than zero');
  if (price >= regular) throw new ApiError(422, 'Bundle price must be lower than the sum of products');
  return {
    name,
    slug: body.slug ? slugify(body.slug) : slugify(name),
    description: String(body.description || '').slice(0, 600),
    image: String(body.image || ''),
    products: ids,
    bundlePrice: Math.round(price * 100) / 100,
    isActive: body.isActive !== false,
  };
}

router.get('/bundles', asyncHandler(async (_req, res) => {
  const rows = await ProductBundle.find().sort({ createdAt: -1 }).populate('products', 'name price images stock slug');
  res.json({ bundles: rows });
}));

router.post('/bundles', asyncHandler(async (req, res) => {
  const payload = await bundlePayload(req.body);
  const duplicate = await ProductBundle.exists({ slug: payload.slug });
  if (duplicate) throw new ApiError(409, 'A bundle with that name already exists');
  const bundle = await ProductBundle.create(payload);
  res.status(201).json({ bundle });
}));

router.patch('/bundles/:id', asyncHandler(async (req, res) => {
  const bundle = await ProductBundle.findById(req.params.id);
  if (!bundle) throw new ApiError(404, 'Bundle not found');
  const payload = await bundlePayload({
    name: req.body.name ?? bundle.name,
    description: req.body.description ?? bundle.description,
    image: req.body.image ?? bundle.image,
    products: req.body.products ?? bundle.products.map(String),
    bundlePrice: req.body.bundlePrice ?? bundle.bundlePrice,
    isActive: req.body.isActive ?? bundle.isActive,
  });
  Object.assign(bundle, payload, { slug: req.body.slug ? slugify(req.body.slug) : bundle.slug });
  await bundle.save();
  res.json({ bundle });
}));

router.delete('/bundles/:id', asyncHandler(async (req, res) => {
  const row = await ProductBundle.findByIdAndDelete(req.params.id);
  if (!row) throw new ApiError(404, 'Bundle not found');
  res.json({ deleted: true });
}));

/* ---------------- inventory ---------------- */

router.get('/inventory/movements', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.product && mongoose.isValidObjectId(req.query.product)) filter.product = req.query.product;
  if (req.query.type) filter.type = req.query.type;
  const page = Math.max(1, Number(req.query.page) || 1);
  const perPage = Math.min(Number(req.query.limit) || 25, 100);
  const [moves, total] = await Promise.all([
    InventoryMovement.find(filter).sort({ createdAt: -1 }).skip((page - 1) * perPage).limit(perPage).populate('product', 'name slug'),
    InventoryMovement.countDocuments(filter),
  ]);
  res.json({ movements: moves, total, page, pages: Math.ceil(total / perPage) || 1 });
}));

router.post('/inventory/adjust', asyncHandler(async (req, res) => {
  const { productId, quantity, mode = 'restock', note = '' } = req.body || {};
  if (!mongoose.isValidObjectId(productId)) throw new ApiError(422, 'Choose a product');
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty === 0) throw new ApiError(422, 'Enter a quantity');
  const result = await adjustStock({ productId, quantity: qty, mode, note, actor: req.user._id });
  if (result.next <= 5) {
    const product = await Product.findById(productId).select('name');
    await notifyAdmins({
      type: 'stock',
      title: result.next === 0 ? 'Out of stock' : 'Low stock',
      body: `${product?.name} now has ${result.next} units`,
      link: '/admin/inventory',
    });
  }
  res.json(result);
}));

router.get('/inventory/low-stock', asyncHandler(async (_req, res) => {
  const rows = await Product.find({ $or: [{ stock: { $lte: 5 } }] }).sort({ stock: 1 }).select('name slug images stock sold');
  res.json({ products: rows });
}));

/* ---------------- questions ---------------- */

router.get('/questions', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const rows = await ProductQuestion.find(filter).sort({ createdAt: -1 }).limit(100).populate('product', 'name slug');
  res.json({ questions: rows });
}));

router.patch('/questions/:id', asyncHandler(async (req, res) => {
  const row = await ProductQuestion.findById(req.params.id);
  if (!row) throw new ApiError(404, 'Question not found');
  if (['published', 'hidden'].includes(req.body?.status)) row.status = req.body.status;
  await row.save();
  res.json({ question: row });
}));

router.patch('/questions/:id/answers/:answerId', asyncHandler(async (req, res) => {
  const row = await ProductQuestion.findById(req.params.id);
  if (!row) throw new ApiError(404, 'Question not found');
  const answer = row.answers.id(req.params.answerId);
  if (!answer) throw new ApiError(404, 'Answer not found');
  if (['published', 'hidden'].includes(req.body?.status)) answer.status = req.body.status;
  else row.answers.pull({ _id: req.params.answerId });
  await row.save();
  res.json({ question: row });
}));

/* ---------------- abandoned carts ---------------- */

router.post('/abandoned/scan', asyncHandler(async (req, res) => {
  const hours = Math.min(Math.max(Number(req.body?.hours) || 24, 1), 168);
  const cutoff = new Date(Date.now() - hours * 3600e3);
  const users = await User.find({ 'cart.0': { $exists: true }, updatedAt: { $lte: cutoff } })
    .select('name email cart updatedAt')
    .populate('cart.product', 'name slug images price stock');

  let created = 0;
  let updated = 0;
  for (const user of users) {
    const lines = user.cart.filter((l) => !l.savedForLater && l.product);
    if (!lines.length) continue;
    const items = lines.map((l) => ({
      product: l.product._id,
      name: l.product.name,
      slug: l.product.slug,
      image: l.product.images?.[0],
      quantity: l.quantity,
      unitPrice: l.product.price,
      variant: l.variant,
    }));
    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const existing = await AbandonedCart.findOne({ user: user._id, status: { $in: ['open', 'reminded'] } });
    if (existing) {
      existing.items = items;
      existing.subtotal = subtotal;
      existing.itemCount = items.reduce((n, i) => n + i.quantity, 0);
      existing.lastActivityAt = user.updatedAt;
      existing.email = user.email;
      await existing.save();
      updated += 1;
    } else {
      await AbandonedCart.create({
        user: user._id,
        email: user.email,
        items,
        subtotal,
        itemCount: items.reduce((n, i) => n + i.quantity, 0),
        lastActivityAt: user.updatedAt,
      });
      created += 1;
    }
  }
  res.json({ scanned: users.length, created, updated, hours });
}));

router.get('/abandoned', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const rows = await AbandonedCart.find(filter)
    .sort({ lastActivityAt: -1 })
    .limit(100)
    .populate('user', 'name email');
  res.json({
    carts: rows,
    totals: {
      open: await AbandonedCart.countDocuments({ status: { $in: ['open', 'reminded'] } }),
      recovered: await AbandonedCart.countDocuments({ status: 'recovered' }),
      value: rows.filter((r) => r.status !== 'recovered').reduce((s, r) => s + r.subtotal, 0),
    },
  });
}));

router.patch('/abandoned/:id', asyncHandler(async (req, res) => {
  const row = await AbandonedCart.findById(req.params.id);
  if (!row) throw new ApiError(404, 'Cart not found');
  if (['open', 'reminded', 'dismissed', 'recovered'].includes(req.body?.status)) row.status = req.body.status;
  await row.save();
  res.json({ cart: row });
}));

/** Send one reminder, using the mail helper. Duplicate sends are blocked. */
router.post('/abandoned/:id/remind', asyncHandler(async (req, res) => {
  const cart = await AbandonedCart.findById(req.params.id).populate('user', 'name email notificationPrefs');
  if (!cart) throw new ApiError(404, 'Cart not found');
  if (!cart.user) throw new ApiError(409, 'This customer no longer exists');
  if (cart.remindersSent >= 2) throw new ApiError(409, 'Two reminders were already sent');
  if (cart.lastReminderAt && Date.now() - new Date(cart.lastReminderAt).getTime() < 24 * 3600e3)
    throw new ApiError(409, 'Wait 24 hours before the next reminder');
  if (cart.user.notificationPrefs?.offers === false)
    throw new ApiError(409, 'This customer turned off marketing messages');

  const { sendMail, templates } = await import('../utils/email.js');
  const items = cart.items.map((i) => `${i.name} × ${i.quantity}`).join(', ');
  const result = await sendMail({
    to: cart.user.email,
    subject: 'Your NOVAMART cart is waiting',
    text: `You left these items: ${items}. Total ₹${cart.subtotal}. Return to your cart: /cart`,
    ...(templates.newsletter
      ? templates.newsletter({ title: 'Your cart is waiting', body: `You left ${items} in the cart. Total ₹${cart.subtotal}.` })
      : {}),
  }).catch(() => ({ skipped: true }));

  cart.remindersSent += 1;
  cart.lastReminderAt = new Date();
  cart.status = 'reminded';
  await cart.save();
  await notify(cart.user._id, {
    type: 'coupon',
    title: 'Items still in your cart',
    body: `${cart.itemCount} item(s) are waiting. Total ₹${cart.subtotal}.`,
    link: '/cart',
  });
  res.json({ sent: !result?.skipped, remindersSent: cart.remindersSent });
}));

/* ---------------- loyalty settings ---------------- */

router.get('/loyalty/settings', asyncHandler(async (_req, res) => {
  const settings = await getSettings();
  res.json({ settings });
}));

router.patch('/loyalty/settings', asyncHandler(async (req, res) => {
  const settings = await getSettings();
  const numeric = ['pointsPerHundred', 'reviewPoints', 'referralPoints', 'signupPoints', 'redeemValue', 'minRedeemPoints', 'maxRedeemPercent', 'expiryDays'];
  for (const key of numeric) {
    const value = Number(req.body?.[key]);
    if (Number.isFinite(value) && value >= 0) settings[key] = value;
  }
  if (Number(settings.maxRedeemPercent) > 100) throw new ApiError(422, 'Maximum redemption cannot exceed 100%');
  await settings.save();
  res.json({ settings });
}));

router.get('/loyalty/stats', asyncHandler(async (_req, res) => {
  const [issued, redeemed, holders] = await Promise.all([
    LoyaltyTransaction.aggregate([{ $match: { points: { $gt: 0 } } }, { $group: { _id: null, total: { $sum: '$points' } } }]),
    LoyaltyTransaction.aggregate([{ $match: { type: 'redeem' } }, { $group: { _id: null, total: { $sum: '$points' } } }]),
    User.countDocuments({ loyaltyBalance: { $gt: 0 } }),
  ]);
  res.json({
    issued: issued[0]?.total || 0,
    redeemed: Math.abs(redeemed[0]?.total || 0),
    holders,
    outstanding: await User.aggregate([{ $group: { _id: null, total: { $sum: '$loyaltyBalance' } } }]).then((r) => r[0]?.total || 0),
  });
}));

/* ---------------- referrals ---------------- */

router.get('/referrals', asyncHandler(async (_req, res) => {
  const [rows, byStatus] = await Promise.all([
    Referral.find().sort({ createdAt: -1 }).limit(100).populate('referrer', 'name email').populate('referee', 'name email'),
    Referral.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  res.json({
    referrals: rows,
    totals: Object.fromEntries(byStatus.map((r) => [r._id, r.count])),
    minOrder: 499,
  });
}));

/* ---------------- notifications ---------------- */

router.get('/notifications', asyncHandler(async (req, res) => {
  const filter = { scope: 'admin' };
  if (req.query.unread === 'true') filter.read = false;
  const rows = await Notification.find(filter).sort({ createdAt: -1 }).limit(50);
  res.json({ notifications: rows, unread: await Notification.countDocuments({ scope: 'admin', read: false }) });
}));

router.patch('/notifications/read-all', asyncHandler(async (_req, res) => {
  const result = await Notification.updateMany({ scope: 'admin', read: false }, { $set: { read: true } });
  res.json({ updated: result.modifiedCount });
}));

/* ---------------- customers and segments ---------------- */

router.get('/segments', asyncHandler(async (_req, res) => {
  const rows = await customerRows();
  const counts = Object.fromEntries(SEGMENTS.map((s) => [s.key, 0]));
  for (const row of rows) for (const tag of row.segments) counts[tag] = (counts[tag] || 0) + 1;
  res.json({ segments: SEGMENTS.map((s) => ({ ...s, count: counts[s.key] || 0 })) });
}));

router.get('/customers/segmented', asyncHandler(async (req, res) => {
  const rows = await customerRows();
  const wanted = req.query.segment;
  const filtered = wanted ? rows.filter((r) => r.segments.includes(wanted)) : rows;
  res.json({ customers: filtered.slice(0, 200), total: filtered.length });
}));

async function customerRows() {
  const [users, orderAgg, abandoned] = await Promise.all([
    User.find({ role: 'customer' }).select('name email phone createdAt').lean(),
    Order.aggregate([
      { $match: { status: { $nin: ['cancelled', 'refunded'] }, paymentStatus: { $in: ['paid', 'pending'] } } },
      {
        $group: {
          _id: '$customer',
          orders: { $sum: 1 },
          revenue: { $sum: '$total' },
          last: { $max: '$createdAt' },
          recent: { $sum: { $cond: [{ $gte: ['$createdAt', new Date(Date.now() - 90 * 864e5)] }, 1, 0] } },
          categories: { $push: { $arrayElemAt: ['$items.category', 0] } },
        },
      },
    ]),
    AbandonedCart.distinct('user', { status: { $in: ['open', 'reminded'] } }),
  ]);
  const ordersById = new Map(orderAgg.map((o) => [String(o._id), o]));
  const abandonedSet = new Set(abandoned.map(String));
  const now = Date.now();

  return users.map((u) => {
    const stats = ordersById.get(String(u._id)) || {};
    const catCounts = new Map();
    for (const c of stats.categories || []) if (c) catCounts.set(c, (catCounts.get(c) || 0) + 1);
    const top = Math.max(0, ...catCounts.values());
    const row = {
      id: u._id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      joinedAt: u.createdAt,
      orderCount: stats.orders || 0,
      revenue: Math.round(stats.revenue || 0),
      lastOrderAt: stats.last || null,
      daysSinceLastOrder: stats.last ? Math.round((now - new Date(stats.last).getTime()) / 864e5) : null,
      joinedDaysAgo: Math.round((now - new Date(u.createdAt).getTime()) / 864e5),
      recentOrders: stats.recent || 0,
      hasAbandoned: abandonedSet.has(String(u._id)),
      topCategoryShare: stats.orders ? top / stats.orders : 0,
    };
    row.segments = segmentFor(row);
    row.averageOrderValue = row.orderCount ? Math.round(row.revenue / row.orderCount) : 0;
    return row;
  });
}

/* ---------------- analytics ---------------- */

function rangeFromQuery(query) {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from ? new Date(query.from) : new Date(Date.now() - 29 * 864e5);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from, to, days: Math.max(1, Math.round((to - from) / 864e5)) };
}

function bucketFormat(granularity) {
  if (granularity === 'month') return '%Y-%m';
  if (granularity === 'week') return '%G-W%V';
  if (granularity === 'year') return '%Y';
  return '%Y-%m-%d';
}

router.get('/analytics', asyncHandler(async (req, res) => {
  const { from, to, days } = rangeFromQuery(req.query);
  const granularity = ['day', 'week', 'month', 'year'].includes(req.query.granularity) ? req.query.granularity : 'day';
  const match = { createdAt: { $gte: from, $lte: to } };
  const completed = { ...match, status: { $nin: ['cancelled', 'refunded', 'returned'] }, paymentStatus: { $in: ['paid'] } };

  const [salesAgg, refundsAgg, byDay, statusAgg, newCustomers, ordersPerCustomer, topProducts, lowStock, viewAgg, wishAgg, couponAgg, referralAgg, cartAgg] =
    await Promise.all([
      Order.aggregate([
        { $match: completed },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 }, items: { $sum: { $sum: '$items.quantity' } }, discount: { $sum: '$discount' }, points: { $sum: '$pointsDiscount' }, shipping: { $sum: '$shipping' }, tax: { $sum: '$tax' } } },
      ]),
      Order.aggregate([
        { $match: { ...match, $or: [{ paymentStatus: 'refunded' }, { status: 'refunded' }, { status: 'returned' }] } },
        { $group: { _id: null, refunds: { $sum: '$total' }, count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: completed },
        { $group: { _id: { $dateToString: { format: bucketFormat(granularity), date: '$createdAt' } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$total' } } }]),
      User.countDocuments({ role: 'customer', createdAt: { $gte: from, $lte: to } }),
      Order.aggregate([
        { $match: completed },
        { $group: { _id: '$customer', orders: { $sum: 1 }, spend: { $sum: '$total' } } },
      ]),
      Order.aggregate([
        { $match: completed },
        { $unwind: '$items' },
        { $group: { _id: '$items.product', name: { $first: '$items.name' }, units: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
      ]),
      Product.find({ stock: { $lte: 5 } }).sort({ stock: 1 }).limit(10).select('name slug stock sold price'),
      ProductView.aggregate([{ $match: { createdAt: { $gte: from } } }, { $group: { _id: '$product', views: { $sum: 1 } } }, { $sort: { views: -1 } }, { $limit: 10 }]),
      (await import('../models/Commerce.js')).Wishlist.aggregate([
        { $unwind: '$items' },
        { $group: { _id: '$items.product', saves: { $sum: 1 } } },
        { $sort: { saves: -1 } },
        { $limit: 10 },
      ]),
      Order.aggregate([
        { $match: { ...completed, couponCode: { $ne: '' } } },
        { $group: { _id: '$couponCode', orders: { $sum: 1 }, discount: { $sum: '$discount' } } },
        { $sort: { orders: -1 } },
      ]),
      Referral.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      AbandonedCart.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$subtotal' } } }]),
    ]);

  const sales = salesAgg[0] || { revenue: 0, orders: 0, items: 0, discount: 0, points: 0, shipping: 0, tax: 0 };
  const refunds = refundsAgg[0]?.refunds || 0;
  const totalCustomers = await User.countDocuments({ role: 'customer' });
  const returning = ordersPerCustomer.filter((c) => c.orders >= 2).length;
  const cart = Object.fromEntries(cartAgg.map((c) => [c._id, c]));
  const recovered = cart.recovered?.count || 0;
  const abandonedTotal = (cart.open?.count || 0) + recovered + (cart.reminded?.count || 0) + (cart.dismissed?.count || 0);

  res.json({
    range: { from, to, days, granularity },
    sales: {
      gross: Math.round((sales.revenue + refunds) * 100) / 100,
      refunds: Math.round(refunds * 100) / 100,
      net: Math.round(sales.revenue * 100) / 100,
      orders: sales.orders,
      items: sales.items,
      averageOrderValue: sales.orders ? Math.round((sales.revenue / sales.orders) * 100) / 100 : 0,
      discounts: Math.round(sales.discount * 100) / 100,
      pointsUsed: sales.points,
      shipping: Math.round(sales.shipping * 100) / 100,
      tax: Math.round(sales.tax * 100) / 100,
    },
    series: byDay.map((d) => ({ bucket: d._id, revenue: Math.round(d.revenue * 100) / 100, orders: d.orders })),
    statuses: statusAgg.map((s) => ({ status: s._id, count: s.count, value: Math.round(s.value * 100) / 100 })),
    customers: {
      total: totalCustomers,
      new: newCustomers,
      returning,
      repeatRate: totalCustomers ? Math.round((returning / totalCustomers) * 100) : 0,
      lifetimeValue: ordersPerCustomer.length
        ? Math.round(ordersPerCustomer.reduce((s, c) => s + c.spend, 0) / ordersPerCustomer.length)
        : 0,
      purchaseFrequency:
        ordersPerCustomer.length
          ? Math.round((ordersPerCustomer.reduce((s, c) => s + c.orders, 0) / ordersPerCustomer.length) * 10) / 10
          : 0,
    },
    products: {
      top: topProducts.map((p) => ({ id: p._id, name: p.name, units: p.units, revenue: Math.round(p.revenue * 100) / 100 })),
      mostViewed: viewAgg.map((v) => ({ id: v._id, views: v.views })),
      mostWishlisted: wishAgg.map((w) => ({ id: w._id, saves: w.saves })),
      lowStock: lowStock.map((p) => ({ id: p._id, name: p.name, stock: p.stock })),
    },
    marketing: {
      coupons: couponAgg.map((c) => ({ code: c._id, orders: c.orders, discount: Math.round(c.discount * 100) / 100 })),
      referrals: Object.fromEntries(referralAgg.map((r) => [r._id, r.count])),
      cartRecovery: {
        recovered,
        abandoned: abandonedTotal,
        rate: abandonedTotal ? Math.round((recovered / abandonedTotal) * 100) : 0,
        value: Math.round((cart.open?.value || 0) * 100) / 100,
      },
      wishlistSaves: wishAgg.reduce((s, w) => s + w.saves, 0),
    },
  });
}));

router.get('/analytics/export.csv', asyncHandler(async (req, res) => {
  const { from, to } = rangeFromQuery(req.query);
  const orders = await Order.find({ createdAt: { $gte: from, $lte: to } })
    .sort({ createdAt: 1 })
    .populate('customer', 'name email')
    .lean();
  const rows = [
    ['orderNumber', 'date', 'customer', 'email', 'status', 'paymentStatus', 'items', 'itemsTotal', 'discount', 'pointsDiscount', 'shipping', 'tax', 'total'],
    ...orders.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toISOString().slice(0, 10),
      o.customer?.name || '',
      o.email,
      o.status,
      o.paymentStatus,
      o.items.reduce((n, i) => n + i.quantity, 0),
      o.itemsTotal,
      o.discount,
      o.pointsDiscount || 0,
      o.shipping,
      o.tax,
      o.total,
    ]),
  ];
  const csv = rows.map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', `attachment; filename="novamart-orders-${from.toISOString().slice(0, 10)}.csv"`);
  res.send(csv);
}));

/* ---------------- coupons: per customer usage ---------------- */

router.get('/coupons/:code/usage', asyncHandler(async (req, res) => {
  const coupon = await Coupon.findOne({ code: String(req.params.code).toUpperCase() });
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  const orders = await Order.find({ couponCode: coupon.code }).select('orderNumber customer total createdAt status');
  res.json({ coupon, orders, usedBy: coupon.usedBy?.length || 0 });
}));

export { SEGMENTS, Review, RewardSettings };
export default router;
