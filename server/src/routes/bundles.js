import express from 'express';
import { ProductBundle } from '../models/Commerce.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

function serialize(bundle) {
  const products = (bundle.products || []).filter(Boolean);
  const regular = products.reduce((sum, p) => sum + (p.price || 0), 0);
  const inStock = products.length > 1 && products.every((p) => p.stock > 0);
  return {
    id: bundle._id,
    name: bundle.name,
    slug: bundle.slug,
    description: bundle.description,
    image: bundle.image || products[0]?.images?.[0] || '',
    bundlePrice: bundle.bundlePrice,
    regularPrice: regular,
    savings: Math.max(0, Math.round((regular - bundle.bundlePrice) * 100) / 100),
    savingsPercent: regular > 0 ? Math.round(((regular - bundle.bundlePrice) / regular) * 100) : 0,
    isActive: bundle.isActive,
    inStock,
    products: products.map((p) => ({ ...p.toCard(), inStock: p.stock > 0 })),
  };
}

router.get(
  '/bundles',
  asyncHandler(async (_req, res) => {
    const rows = await ProductBundle.find({ isActive: true }).sort({ order: 1, createdAt: -1 }).populate('products');
    res.json({ bundles: rows.map(serialize) });
  })
);

router.get(
  '/bundles/:slug',
  asyncHandler(async (req, res) => {
    const bundle = await ProductBundle.findOne({ slug: req.params.slug, isActive: true }).populate('products');
    if (!bundle) throw new ApiError(404, 'Bundle not found');
    res.json({ bundle: await serialize(bundle) });
  })
);

/** Add every item of a bundle. Refuses the whole bundle when one item is short. */
router.post(
  '/bundles/:id/add-to-cart',
  requireAuth,
  asyncHandler(async (req, res) => {
    const bundle = await ProductBundle.findOne({ _id: req.params.id, isActive: true }).populate('products');
    if (!bundle) throw new ApiError(404, 'Bundle not found');
    const products = bundle.products.filter(Boolean);
    if (products.length < 2) throw new ApiError(409, 'This bundle is not ready yet');
    const short = products.find((p) => p.stock < 1 || !p.isActive);
    if (short) throw new ApiError(409, `${short.name} is out of stock, so the bundle cannot be added`);

    for (const p of products) {
      const existing = req.user.cart.find((l) => String(l.product) === String(p._id) && !l.savedForLater);
      if (existing) existing.quantity = Math.min(existing.quantity + 1, 10, p.stock);
      else req.user.cart.push({ product: p._id, quantity: 1 });
    }
    await req.user.save();
    res.status(201).json({ added: products.length, bundle: await serialize(bundle) });
  })
);

export { serialize as serializeBundle };
export default router;
