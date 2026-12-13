import express from 'express';
import Product from '../models/Product.js';
import { ProductAlert } from '../models/Engagement.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { notify } from '../services/notify.js';

const router = express.Router();

const requireAdmin = (req, _res, next) => {
  if (!req.user) return next(new ApiError(401, 'Sign in first'));
  if (req.user.role !== 'admin') return next(new ApiError(403, 'Admins only'));
  return next();
};

router.get(
  '/alerts',
  requireAuth,
  asyncHandler(async (req, res) => {
    const alerts = await ProductAlert.find({ user: req.user._id })
      .populate('product', 'name slug images price stock')
      .sort({ createdAt: -1 });
    res.json({ alerts: alerts.filter((a) => a.product) });
  })
);

/** Watch a product for new stock, or for a price below a limit. */
router.post(
  '/alerts',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { productId, type = 'stock', targetPrice } = req.body || {};
    const product = await Product.findById(productId);
    if (!product) throw new ApiError(404, 'Product not found');
    if (!['stock', 'price'].includes(type)) throw new ApiError(422, 'Unknown alert type');

    if (type === 'stock' && product.stock > 0) throw new ApiError(409, 'This item is in stock now');

    const price = type === 'price' ? Math.round(Number(targetPrice) || 0) : 0;
    if (type === 'price' && price < 1) throw new ApiError(422, 'Enter the price you want to pay');
    if (type === 'price' && price >= product.price) {
      throw new ApiError(422, `Enter a price below ${product.price}`);
    }

    const alert = await ProductAlert.findOneAndUpdate(
      { user: req.user._id, product: product._id, type },
      { $set: { targetPrice: price, status: 'active', notifiedAt: null } },
      { upsert: true, new: true }
    );
    res.status(201).json({ alert });
  })
);

router.delete(
  '/alerts/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const alert = await ProductAlert.findOne({ _id: req.params.id, user: req.user._id });
    if (!alert) throw new ApiError(404, 'Alert not found');
    await alert.deleteOne();
    res.json({ deleted: true });
  })
);

/** Admin job: send the alerts that are now true, then close them. */
router.post(
  '/admin/alerts/scan',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const active = await ProductAlert.find({ status: 'active' }).populate(
      'product',
      'name slug price stock'
    );
    let sent = 0;
    for (const alert of active) {
      const p = alert.product;
      if (!p) {
        alert.status = 'cancelled';
        await alert.save();
        continue;
      }
      const hit = alert.type === 'stock' ? p.stock > 0 : p.price <= alert.targetPrice;
      if (!hit) continue;
      await notify(alert.user, {
        type: alert.type === 'stock' ? 'back_in_stock' : 'price_drop',
        title: alert.type === 'stock' ? 'Back in stock' : 'Price dropped',
        body:
          alert.type === 'stock'
            ? `${p.name} is available again.`
            : `${p.name} is now ₹${p.price}. You asked for ₹${alert.targetPrice}.`,
        link: `/product/${p.slug}`,
        force: true,
      });
      alert.status = 'notified';
      alert.notifiedAt = new Date();
      await alert.save();
      sent += 1;
    }
    res.json({ checked: active.length, sent });
  })
);

export default router;
