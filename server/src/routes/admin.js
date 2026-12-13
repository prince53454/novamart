import express from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import Review from '../models/Review.js';
import Coupon from '../models/Coupon.js';
import { Banner, Brand, Category, Newsletter } from '../models/Catalog.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAdmin } from '../middleware/auth.js';
import { slugify } from '../utils/slug.js';
import { upload, persistImage } from '../utils/upload.js';
import { releaseStock } from '../services/inventory.js';
import { awardOrderPoints, reverseOrderPoints } from '../services/loyalty.js';
import { notify } from '../services/notify.js';

const router = express.Router();
router.use(requireAdmin);

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [orders, customers, products, lowStock, revenueAgg, statusAgg, recentOrders, topProducts, newsletterCount] =
      await Promise.all([
        Order.countDocuments(),
        User.countDocuments({ role: 'customer' }),
        Product.countDocuments(),
        Product.countDocuments({ stock: { $lte: 5 } }),
        Order.aggregate([
          { $match: { status: { $nin: ['cancelled', 'refunded'] } } },
          { $group: { _id: null, revenue: { $sum: '$total' }, avg: { $avg: '$total' }, orders: { $sum: 1 } } },
        ]),
        Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Order.find().sort({ createdAt: -1 }).limit(8).populate('customer', 'name email'),
        Product.find().sort({ sold: -1 }).limit(6).select('name images price sold slug'),
        Newsletter.countDocuments({ isActive: true }),
      ]);

    const revenue = revenueAgg[0]?.revenue || 0;
    const last7 = await Order.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, total: { $sum: '$total' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const last30 = await Order.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, total: { $sum: '$total' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const byCategory = await Product.aggregate([
      { $group: { _id: '$category', products: { $sum: 1 }, sold: { $sum: '$sold' } } },
      { $sort: { sold: -1 } },
    ]);

    res.json({
      orders,
      customers,
      products,
      lowStock,
      revenue,
      averageOrderValue: Math.round(revenueAgg[0]?.avg || 0),
      statusBreakdown: statusAgg.map((s) => ({ status: s._id, count: s.count })),
      recentOrders,
      topProducts,
      newsletterCount,
      revenueLast7: last7,
      revenueLast30: last30,
      byCategory,
    });
  })
);

/* ---------------- products ---------------- */

function productPayload(body, existing = {}) {
  const price = Number(body.price ?? existing.price ?? 0);
  const mrp = Number(body.mrp ?? existing.mrp ?? price);
  if (!body.name && !existing.name) throw new ApiError(422, 'Product name is required');
  if (!(price > 0)) throw new ApiError(422, 'Price must be more than zero');
  if (mrp < price) throw new ApiError(422, 'MRP must be equal to or more than the price');
  if (!body.category && !existing.category) throw new ApiError(422, 'Category is required');
  if (!body.brand && !existing.brand) throw new ApiError(422, 'Brand is required');

  const parseList = (v, fallback = []) => {
    if (v === undefined) return fallback;
    if (Array.isArray(v)) return v;
    return String(v).split(',').map((s) => s.trim()).filter(Boolean);
  };

  return {
    name: (body.name ?? existing.name).trim(),
    slug: body.slug ? slugify(body.slug) : existing.slug || slugify(body.name),
    brand: (body.brand ?? existing.brand).trim(),
    category: (body.category ?? existing.category).trim(),
    subcategory: body.subcategory ?? existing.subcategory ?? '',
    description: body.description ?? existing.description ?? '',
    highlights: parseList(body.highlights, existing.highlights),
    specs: Array.isArray(body.specs)
      ? body.specs.filter((s) => s.label && s.value)
      : existing.specs || [],
    price,
    mrp,
    images: parseList(body.images, existing.images),
    colors: Array.isArray(body.colors)
      ? body.colors.filter((c) => c.name).map((c) => ({ name: c.name, hex: c.hex || '#cccccc' }))
      : existing.colors || [],
    sizes: parseList(body.sizes, existing.sizes),
    stock: Number(body.stock ?? existing.stock ?? 0),
    badge: body.badge ?? existing.badge ?? '',
    tags: parseList(body.tags, existing.tags),
    isActive: body.isActive ?? existing.isActive ?? true,
    isFeatured: body.isFeatured ?? existing.isFeatured ?? false,
    isNewArrival: body.isNewArrival ?? existing.isNewArrival ?? false,
    isBestSeller: body.isBestSeller ?? existing.isBestSeller ?? false,
    flashSaleEndsAt: body.flashSaleEndsAt ? new Date(body.flashSaleEndsAt) : existing.flashSaleEndsAt,
  };
}

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const { q, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { brand: new RegExp(q, 'i') }, { category: new RegExp(q, 'i') }];
    const perPage = Math.min(Number(limit) || 20, 100);
    const [items, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip((Number(page) - 1) * perPage).limit(perPage),
      Product.countDocuments(filter),
    ]);
    res.json({ items, total, pages: Math.ceil(total / perPage) || 1, page: Number(page) });
  })
);

router.post(
  '/products',
  asyncHandler(async (req, res) => {
    const payload = productPayload(req.body || {});
    const exists = await Product.findOne({ slug: payload.slug });
    if (exists) payload.slug = `${payload.slug}-${Date.now().toString().slice(-4)}`;
    const product = await Product.create(payload);
    res.status(201).json({ product });
  })
);

router.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new ApiError(404, 'Product not found');
    res.json({ product });
  })
);

router.patch(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new ApiError(404, 'Product not found');
    product.set(productPayload(req.body || {}, product.toObject()));
    await product.save();
    res.json({ product });
  })
);

router.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) throw new ApiError(404, 'Product not found');
    res.json({ ok: true });
  })
);

router.post(
  '/uploads',
  upload.array('images', 6),
  asyncHandler(async (req, res) => {
    if (!req.files?.length) throw new ApiError(422, 'Choose at least one image');
    const saved = [];
    for (const file of req.files) saved.push((await persistImage(file)).url);
    res.status(201).json({ urls: saved });
  })
);

/* ---------------- orders ---------------- */

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const { status, q, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (q) filter.$or = [{ orderNumber: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }];
    const perPage = Math.min(Number(limit) || 20, 100);
    const [items, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((Number(page) - 1) * perPage).limit(perPage).populate('customer', 'name email'),
      Order.countDocuments(filter),
    ]);
    res.json({ items, total, pages: Math.ceil(total / perPage) || 1, page: Number(page) });
  })
);

router.get(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).populate('customer', 'name email phone');
    if (!order) throw new ApiError(404, 'Order not found');
    res.json({ order });
  })
);

const ALLOWED = [
  'pending',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'return_requested',
  'exchange_requested',
  'returned',
  'exchanged',
  'refunded',
];

router.patch(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new ApiError(404, 'Order not found');
    const { status, trackingId, note } = req.body || {};
    if (status) {
      if (!ALLOWED.includes(status)) throw new ApiError(422, 'Unknown order status');
      const stockWasOut = ['cancelled', 'refunded', 'returned', 'exchanged'].includes(order.status);
      if (status === 'cancelled' && order.status !== 'cancelled') {
        await releaseStock(order.items, { order: order._id, actor: req.user._id, type: 'cancel', note: 'Cancelled by admin' });
      } else if (['refunded', 'returned', 'exchanged'].includes(status) && !stockWasOut) {
        await releaseStock(order.items, { order: order._id, actor: req.user._id, type: 'return', note: `Marked ${status}` });
      }
      order.status = status;
      order.statusHistory.push({ status, note: note || 'Updated by admin' });
      if (status === 'delivered' && ['cod', 'paylater'].includes(order.paymentMethod)) order.paymentStatus = 'paid';
      if (status === 'refunded') {
        order.paymentStatus = 'refunded';
        order.refundStatus = 'completed';
        order.refundAmount = order.refundAmount || order.total;
        order.refundedAt = new Date();
      }
      if (status === 'returned' && order.returnType === 'refund') order.refundStatus = 'processing';
      if (status === 'exchanged') order.refundStatus = 'none';
    }
    if (trackingId !== undefined) order.trackingId = String(trackingId);
    await order.save();

    if (status === 'delivered') await awardOrderPoints(order);
    if (['cancelled', 'refunded', 'returned'].includes(status)) await reverseOrderPoints(order);
    if (status) {
      const type = ['shipped', 'out_for_delivery', 'delivered'].includes(status) ? 'shipping' : 'order';
      const titles = {
        shipped: 'Order shipped',
        out_for_delivery: 'Out for delivery',
        delivered: 'Order delivered',
        cancelled: 'Order cancelled',
        refunded: 'Refund processed',
        returned: 'Return complete',
      };
      await notify(order.customer, {
        type,
        title: titles[status] || 'Order updated',
        body: `${order.orderNumber} is now ${status.replace(/_/g, ' ')}.${note ? ` ${note}` : ''}`,
        link: `/account/orders/${order._id}`,
        force: ['shipped', 'out_for_delivery', 'delivered', 'refunded'].includes(status),
      });
    }
    res.json({ order });
  })
);

/* ---------------- customers ---------------- */

router.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const { q } = req.query;
    const filter = { role: 'customer' };
    if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }];
    const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
    const spend = await Order.aggregate([
      { $match: { status: { $nin: ['cancelled', 'refunded'] } } },
      { $group: { _id: '$customer', orders: { $sum: 1 }, total: { $sum: '$total' } } },
    ]);
    const map = Object.fromEntries(spend.map((s) => [String(s._id), s]));
    res.json({
      customers: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        createdAt: u.createdAt,
        orders: map[String(u._id)]?.orders || 0,
        totalSpent: map[String(u._id)]?.total || 0,
      })),
    });
  })
);

/* ---------------- reviews ---------------- */

router.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const reviews = await Review.find().sort({ createdAt: -1 }).limit(200).populate('product', 'name slug');
    res.json({ reviews });
  })
);

router.patch(
  '/reviews/:id',
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found');
    if (['published', 'hidden'].includes(req.body?.status)) review.status = req.body.status;
    await review.save();
    await Review.recalculate(review.product);
    res.json({ review });
  })
);

router.delete(
  '/reviews/:id',
  asyncHandler(async (req, res) => {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found');
    await Review.recalculate(review.product);
    res.json({ ok: true });
  })
);

/* ---------------- coupons ---------------- */

router.get(
  '/coupons',
  asyncHandler(async (req, res) => {
    res.json({ coupons: await Coupon.find().sort({ createdAt: -1 }) });
  })
);

router.post(
  '/coupons',
  asyncHandler(async (req, res) => {
    const { code, type, value, minSubtotal, maxDiscount, expiresAt, usageLimit, description } = req.body || {};
    if (!code) throw new ApiError(422, 'Coupon code is required');
    if (!(Number(value) > 0)) throw new ApiError(422, 'Discount value must be more than zero');
    const coupon = await Coupon.create({
      code: String(code).toUpperCase().trim(),
      type: type === 'flat' ? 'flat' : 'percent',
      value: Number(value),
      minSubtotal: Number(minSubtotal) || 0,
      maxDiscount: Number(maxDiscount) || 0,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      usageLimit: Number(usageLimit) || 0,
      description: description || '',
    });
    res.status(201).json({ coupon });
  })
);

router.patch(
  '/coupons/:id',
  asyncHandler(async (req, res) => {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) throw new ApiError(404, 'Coupon not found');
    ['code', 'type', 'value', 'minSubtotal', 'maxDiscount', 'usageLimit', 'description', 'isActive'].forEach((k) => {
      if (req.body?.[k] !== undefined) coupon[k] = req.body[k];
    });
    if (req.body?.expiresAt !== undefined) coupon.expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : undefined;
    await coupon.save();
    res.json({ coupon });
  })
);

router.delete(
  '/coupons/:id',
  asyncHandler(async (req, res) => {
    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  })
);

/* ---------------- categories, brands, banners, inventory ---------------- */

router.get(
  '/categories',
  asyncHandler(async (req, res) => res.json({ categories: await Category.find().sort({ order: 1 }) }))
);

router.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const { name, description, image, subcategories } = req.body || {};
    if (!name) throw new ApiError(422, 'Category name is required');
    const category = await Category.create({
      name,
      slug: slugify(name),
      description: description || '',
      image: image || '',
      subcategories: Array.isArray(subcategories) ? subcategories : String(subcategories || '').split(',').map((s) => s.trim()).filter(Boolean),
    });
    res.status(201).json({ category });
  })
);

router.patch(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw new ApiError(404, 'Category not found');
    ['name', 'description', 'image', 'subcategories', 'isActive', 'showOnHome', 'order'].forEach((k) => {
      if (req.body?.[k] !== undefined) category[k] = req.body[k];
    });
    await category.save();
    res.json({ category });
  })
);

router.get('/brands', asyncHandler(async (req, res) => res.json({ brands: await Brand.find().sort({ name: 1 }) })));

router.post(
  '/brands',
  asyncHandler(async (req, res) => {
    const { name, tagline, description, logoText } = req.body || {};
    if (!name) throw new ApiError(422, 'Brand name is required');
    const brand = await Brand.create({ name, slug: slugify(name), tagline: tagline || '', description: description || '', logoText: logoText || name });
    res.status(201).json({ brand });
  })
);

router.get('/banners', asyncHandler(async (req, res) => res.json({ banners: await Banner.find().sort({ order: 1 }) })));

router.post(
  '/banners',
  asyncHandler(async (req, res) => {
    const { title, subtitle, image, href, placement, ctaLabel } = req.body || {};
    if (!title || !image) throw new ApiError(422, 'Title and image are required');
    const banner = await Banner.create({
      title,
      subtitle: subtitle || '',
      image,
      href: href || '/shop',
      placement: ['hero', 'promo', 'strip'].includes(placement) ? placement : 'hero',
      ctaLabel: ctaLabel || 'Shop now',
      order: Number(req.body?.order) || 0,
    });
    res.status(201).json({ banner });
  })
);

router.patch(
  '/banners/:id',
  asyncHandler(async (req, res) => {
    const banner = await Banner.findById(req.params.id);
    if (!banner) throw new ApiError(404, 'Banner not found');
    ['title', 'subtitle', 'image', 'href', 'placement', 'ctaLabel', 'isActive', 'order'].forEach((k) => {
      if (req.body?.[k] !== undefined) banner[k] = req.body[k];
    });
    await banner.save();
    res.json({ banner });
  })
);

router.delete(
  '/banners/:id',
  asyncHandler(async (req, res) => {
    await Banner.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  })
);

router.get(
  '/inventory',
  asyncHandler(async (req, res) => {
    const products = await Product.find().sort({ stock: 1 }).select('name sku brand stock price images slug sold');
    res.json({ products });
  })
);

router.patch(
  '/inventory/:id',
  asyncHandler(async (req, res) => {
    const stock = Number(req.body?.stock);
    if (!Number.isInteger(stock) || stock < 0) throw new ApiError(422, 'Stock must be zero or more');
    const product = await Product.findByIdAndUpdate(req.params.id, { stock }, { new: true });
    if (!product) throw new ApiError(404, 'Product not found');
    res.json({ product });
  })
);

router.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const [byCity, byPayment, byStatus, months] = await Promise.all([
      Order.aggregate([
        { $group: { _id: '$address.city', orders: { $sum: 1 }, revenue: { $sum: '$total' } } },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
      ]),
      Order.aggregate([{ $group: { _id: '$paymentMethod', count: { $sum: 1 } } }]),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            revenue: { $sum: '$total' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
    ]);
    res.json({ byCity, byPayment, byStatus, months });
  })
);

router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    res.json({
      store: {
        name: 'NOVAMART',
        currency: 'INR',
        country: 'India',
        supportEmail: 'support@novamart.example',
        supportPhone: '+91 80 4000 1200',
      },
      payments: { razorpay: Boolean(process.env.RAZORPAY_KEY_ID), cod: true },
      shipping: { standardFreeAbove: 999, expressCost: 149 },
      environment: process.env.NODE_ENV || 'development',
    });
  })
);

export default router;
