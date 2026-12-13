import express from 'express';
import Product from '../models/Product.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateTotals } from '../utils/pricing.js';
import Coupon from '../models/Coupon.js';

const router = express.Router();

const MAX_QTY = 10;

async function cartPayload(user, couponCode) {
  const populated = await user.populate('cart.product');
  const items = [];
  for (const line of populated.cart) {
    const p = line.product;
    if (!p || !p.isActive) continue;
    const variantLabel = [line.variant?.color, line.variant?.size, line.variant?.storage].filter(Boolean).join(' / ');
    items.push({
      id: line._id,
      productId: p._id,
      name: p.name,
      slug: p.slug,
      brand: p.brand,
      image: p.images[0],
      variant: line.variant || {},
      variantLabel,
      unitPrice: p.price + (line.variant?.priceDelta || 0),
      unitMrp: p.mrp,
      quantity: line.quantity,
      stock: p.stock,
      savedForLater: line.savedForLater,
    });
  }
  const activeItems = items.filter((i) => !i.savedForLater);
  let coupon = null;
  if (couponCode) {
    coupon = await Coupon.findOne({ code: String(couponCode).toUpperCase() });
    if (!coupon) coupon = null;
  }
  const totals = calculateTotals({ items: activeItems, coupon });
  return { items, saved: items.filter((i) => i.savedForLater), totals };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await cartPayload(req.user, req.query.coupon);
    res.json({ ...data, count: data.items.filter((i) => !i.savedForLater).reduce((n, i) => n + i.quantity, 0) });
  })
);

router.post(
  '/items',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { productId, variant = {}, quantity = 1, replace = false } = req.body || {};
    const product = await Product.findById(productId);
    if (!product || !product.isActive) throw new ApiError(404, 'Product is not available');
    if (product.stock <= 0) throw new ApiError(409, 'This product is out of stock');

    const qty = Math.max(1, Math.min(Number(quantity) || 1, MAX_QTY, product.stock));
    const same = req.user.cart.find(
      (l) =>
        String(l.product) === String(product._id) &&
        (l.variant?.color || '') === (variant.color || '') &&
        (l.variant?.size || '') === (variant.size || '') &&
        (l.variant?.storage || '') === (variant.storage || '')
    );
    if (same) {
      same.quantity = replace ? qty : Math.min(same.quantity + qty, MAX_QTY, product.stock);
      same.savedForLater = false;
    } else {
      req.user.cart.push({ product: product._id, variant, quantity: qty, savedForLater: false });
    }
    await req.user.save();
    const data = await cartPayload(req.user, req.body?.coupon);
    res.status(201).json({ ...data, count: data.items.filter((i) => !i.savedForLater).reduce((n, i) => n + i.quantity, 0) });
  })
);

router.patch(
  '/items/:itemId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const line = req.user.cart.id(req.params.itemId);
    if (!line) throw new ApiError(404, 'Item is not in the cart');
    const quantity = Number(req.body?.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) throw new ApiError(422, 'Quantity must be 1 or more');
    const product = await Product.findById(line.product);
    if (quantity > Math.min(MAX_QTY, product?.stock || 0))
      throw new ApiError(409, `Only ${Math.min(MAX_QTY, product?.stock || 0)} left in stock`);
    line.quantity = quantity;
    if (typeof req.body?.savedForLater === 'boolean') line.savedForLater = req.body.savedForLater;
    await req.user.save();
    const data = await cartPayload(req.user, req.body?.coupon);
    res.json({ ...data, count: data.items.filter((i) => !i.savedForLater).reduce((n, i) => n + i.quantity, 0) });
  })
);

router.delete(
  '/items/:itemId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const line = req.user.cart.id(req.params.itemId);
    if (!line) throw new ApiError(404, 'Item is not in the cart');
    line.deleteOne();
    await req.user.save();
    const data = await cartPayload(req.user, req.query.coupon);
    res.json({ ...data, count: data.items.filter((i) => !i.savedForLater).reduce((n, i) => n + i.quantity, 0) });
  })
);

router.post(
  '/merge',
  requireAuth,
  asyncHandler(async (req, res) => {
    const guestItems = Array.isArray(req.body?.items) ? req.body.items : [];
    for (const item of guestItems.slice(0, 40)) {
      const product = await Product.findById(item.productId).catch(() => null);
      if (!product || product.stock <= 0) continue;
      const existing = req.user.cart.find(
        (l) =>
          String(l.product) === String(product._id) &&
          (l.variant?.color || '') === (item.variant?.color || '') &&
          (l.variant?.size || '') === (item.variant?.size || '')
      );
      if (existing) {
        existing.quantity = Math.min(existing.quantity + (Number(item.quantity) || 1), MAX_QTY, product.stock);
      } else {
        req.user.cart.push({
          product: product._id,
          variant: item.variant || {},
          quantity: Math.min(Number(item.quantity) || 1, MAX_QTY, product.stock),
        });
      }
    }
    await req.user.save();
    const data = await cartPayload(req.user);
    res.json({ ...data, count: data.items.filter((i) => !i.savedForLater).reduce((n, i) => n + i.quantity, 0) });
  })
);

router.delete(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    req.user.cart = [];
    await req.user.save();
    res.json({ items: [], saved: [], totals: calculateTotals({ items: [] }) });
  })
);

export default router;
