import express from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import { ProductView } from '../models/Engagement.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import {
  alsoViewed,
  bestInEachCategory,
  forYou,
  frequentlyBoughtWith,
  homepageFeed,
  recentlyViewed,
  similarProducts,
  trendingProducts,
} from '../services/recommend.js';

const router = express.Router();

const sessionOf = (req) => String(req.get('x-session-id') || req.query.sessionId || '').slice(0, 64);

router.get('/home', optionalAuth, asyncHandler(async (req, res) => {
  res.json(await homepageFeed(req.user?._id, sessionOf(req)));
}));

router.get('/for-you', requireAuth, asyncHandler(async (req, res) => {
  res.json(await forYou(req.user._id, Math.min(Number(req.query.limit) || 8, 20)));
}));

router.get('/trending', asyncHandler(async (req, res) => {
  res.json(await trendingProducts(Math.min(Number(req.query.limit) || 8, 20)));
}));

router.get('/best-by-category', asyncHandler(async (req, res) => {
  res.json({ categories: await bestInEachCategory(3) });
}));

router.get('/best-by-category/:category', asyncHandler(async (req, res) => {
  const items = await Product.find({ category: req.params.category, isActive: true })
    .sort({ rating: -1, sold: -1 })
    .limit(Math.min(Number(req.query.limit) || 4, 12))
    .select('name slug brand category price mrp images rating reviewCount stock colors sizes tags sold badge');
  res.json({
    category: req.params.category,
    items: items.map((p) => ({ ...p.toCard(), reason: 'top rated in this category' })),
  });
}));

router.get('/similar/:slug', asyncHandler(async (req, res) => {
  res.json(await similarProducts(req.params.slug, Math.min(Number(req.query.limit) || 8, 20)));
}));

router.get('/frequently-bought/:slug', asyncHandler(async (req, res) => {
  res.json(await frequentlyBoughtWith(req.params.slug, Math.min(Number(req.query.limit) || 4, 8)));
}));

router.get('/also-viewed/:slug', asyncHandler(async (req, res) => {
  res.json(await alsoViewed(req.params.slug, Math.min(Number(req.query.limit) || 6, 12)));
}));

router.get('/recently-viewed', optionalAuth, asyncHandler(async (req, res) => {
  res.json(await recentlyViewed(req.user?._id, sessionOf(req), Math.min(Number(req.query.limit) || 8, 20)));
}));

/** Record a product view. Repeated views within 30 minutes are ignored. */
router.post('/views', optionalAuth, asyncHandler(async (req, res) => {
  const { productId, slug } = req.body || {};
  if (!mongoose.isValidObjectId(productId) && !slug) throw new ApiError(422, 'Product is required');
  const product = mongoose.isValidObjectId(productId)
    ? await Product.findById(productId).select('_id')
    : await Product.findOne({ slug: String(slug) }).select('_id');
  if (!product) throw new ApiError(404, 'Product not found');
  const sessionId = sessionOf(req);
  const user = req.user?._id;

  const cutoff = new Date(Date.now() - 30 * 60 * 1000);
  const exists = await ProductView.findOne({
    product: product._id,
    createdAt: { $gte: cutoff },
    ...(user ? { user } : { sessionId }),
  });
  if (!exists) {
    await ProductView.create({ product: product._id, user, sessionId, source: 'product_page' });
  }
  res.status(201).json({ recorded: !exists });
}));

router.delete('/recently-viewed', optionalAuth, asyncHandler(async (req, res) => {
  if (!req.user && !sessionOf(req)) throw new ApiError(400, 'No history to clear');
  await ProductView.deleteMany(req.user ? { user: req.user._id } : { sessionId: sessionOf(req) });
  res.json({ cleared: true });
}));

export default router;
