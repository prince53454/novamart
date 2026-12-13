import express from 'express';
import { Banner, Brand, Category } from '../models/Catalog.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';

const router = express.Router();

router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ isActive: true }).sort({ order: 1, name: 1 });
    const counts = await Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]));
    res.json({
      categories: categories.map((c) => ({ ...c.toObject(), productCount: countMap[c.name] || 0 })),
    });
  })
);

router.get(
  '/categories/:slug',
  asyncHandler(async (req, res) => {
    const category = await Category.findOne({ slug: req.params.slug });
    if (!category) throw new ApiError(404, 'Category not found');
    res.json({ category });
  })
);

router.get(
  '/brands',
  asyncHandler(async (req, res) => {
    const brands = await Brand.find().sort({ order: 1, name: 1 });
    const counts = await Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]));
    res.json({ brands: brands.map((b) => ({ ...b.toObject(), productCount: countMap[b.name] || 0 })) });
  })
);

router.get(
  '/brands/:slug',
  asyncHandler(async (req, res) => {
    const brand = await Brand.findOne({ slug: req.params.slug });
    if (!brand) throw new ApiError(404, 'Brand not found');
    const products = await Product.find({ brand: brand.name, isActive: true }).limit(24);
    res.json({ brand, products: products.map((p) => p.toCard()) });
  })
);

router.get(
  '/banners',
  asyncHandler(async (req, res) => {
    const placement = req.query.placement;
    const filter = { isActive: true };
    if (placement) filter.placement = placement;
    const banners = await Banner.find(filter).sort({ order: 1 });
    res.json({ banners });
  })
);

router.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const reviews = await Review.find({ status: 'published', body: { $ne: '' } })
      .sort({ createdAt: -1 })
      .limit(Number(req.query.limit) || 8)
      .populate('product', 'name slug');
    res.json({
      reviews: reviews.map((r) => ({
        id: r._id,
        name: r.name,
        rating: r.rating,
        body: r.body,
        title: r.title,
        product: r.product?.name || '',
        productSlug: r.product?.slug || '',
        verifiedPurchase: r.verifiedPurchase,
        createdAt: r.createdAt,
      })),
    });
  })
);

export default router;
