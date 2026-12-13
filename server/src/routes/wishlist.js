import express from 'express';
import Product from '../models/Product.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

async function list(user) {
  const populated = await user.populate('wishlist');
  const items = (populated.wishlist || [])
    .filter((p) => p && p.isActive)
    .map((p) => ({ ...p.toCard(), inStock: p.stock > 0 }));
  return { items, ids: items.map((i) => i.id) };
}

router.get('/', asyncHandler(async (req, res) => res.json(await list(req.user))));

router.post(
  '/:productId',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.productId);
    if (!product) throw new ApiError(404, 'Product not found');
    if (!req.user.wishlist.some((id) => String(id) === String(product._id))) {
      req.user.wishlist.push(product._id);
      await req.user.save();
    }
    res.status(201).json(await list(req.user));
  })
);

router.delete(
  '/:productId',
  asyncHandler(async (req, res) => {
    req.user.wishlist = req.user.wishlist.filter((id) => String(id) !== String(req.params.productId));
    await req.user.save();
    res.json(await list(req.user));
  })
);

router.post(
  '/merge',
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 100) : [];
    const products = await Product.find({ _id: { $in: ids } }).select('_id');
    for (const p of products) {
      if (!req.user.wishlist.some((id) => String(id) === String(p._id))) req.user.wishlist.push(p._id);
    }
    await req.user.save();
    res.json(await list(req.user));
  })
);

router.post(
  '/move-all-to-cart',
  asyncHandler(async (req, res) => {
    const products = await Product.find({ _id: { $in: req.user.wishlist }, isActive: true });
    let added = 0;
    for (const p of products) {
      if (p.stock <= 0) continue;
      const existing = req.user.cart.find((l) => String(l.product) === String(p._id) && !l.savedForLater);
      if (existing) existing.quantity = Math.min(existing.quantity + 1, 10, p.stock);
      else req.user.cart.push({ product: p._id, quantity: 1 });
      added += 1;
    }
    await req.user.save();
    res.json({ added, skipped: products.length - added });
  })
);

export default router;
