import express from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import { SearchHistory } from '../models/Engagement.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { addPoints, getSettings } from '../services/loyalty.js';
import { notifyAdmins } from '../services/notify.js';

const router = express.Router();

const SORTS = {
  featured: { isFeatured: -1, rating: -1, createdAt: -1 },
  popularity: { sold: -1, reviewCount: -1 },
  newest: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
  rating: { rating: -1 },
  discount: { price: 1 },
};

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const {
      category,
      brand,
      minPrice,
      maxPrice,
      colors,
      sizes,
      rating,
      discount,
      availability,
      sort = 'featured',
      q,
      page = 1,
      limit = 12,
      tag,
      featured,
      newArrivals,
      bestSellers,
    } = req.query;

    const filter = { isActive: true };
    const and = [];

    if (q) {
      const rx = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      and.push({ $or: [{ name: rx }, { brand: rx }, { category: rx }, { subcategory: rx }, { tags: rx }] });
    }
    if (category) {
      const list = String(category).split(',').map((s) => s.trim()).filter(Boolean);
      and.push({ $or: [{ category: { $in: list } }, { subcategory: { $in: list } }] });
    }
    if (brand) {
      const list = String(brand).split(',').map((s) => s.trim()).filter(Boolean);
      and.push({ brand: { $in: list } });
    }
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }
    if (colors) and.push({ 'colors.name': { $in: String(colors).split(',') } });
    if (sizes) and.push({ sizes: { $in: String(sizes).split(',') } });
    if (rating) and.push({ rating: { $gte: Number(rating) } });
    if (availability === 'in_stock') and.push({ stock: { $gt: 0 } });
    if (availability === 'out_of_stock') and.push({ stock: { $lte: 0 } });
    if (tag) and.push({ tags: tag });
    if (featured === 'true') filter.isFeatured = true;
    if (newArrivals === 'true') filter.isNewArrival = true;
    if (bestSellers === 'true') filter.isBestSeller = true;
    if (and.length) filter.$and = and;

    if (discount) {
      const ranges = String(discount).split(',').map(Number);
      const or = ranges.map((r) => ({
        $expr: {
          $gte: [
            { $divide: [{ $subtract: ['$mrp', '$price'] }, '$mrp'] },
            r / 100,
          ],
        },
      }));
      filter.$and = [...(filter.$and || []), { $or: or }];
    }

    const perPage = Math.min(Number(limit) || 12, 48);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * perPage;

    // Remember the search term so popular searches and history use real data.
    const cleanTerm = String(q || '').trim().toLowerCase().slice(0, 80);
    if (cleanTerm.length >= 2) {
      const sessionId = String(req.get('x-session-id') || '').slice(0, 64);
      const key = req.user
        ? { user: req.user._id, term: cleanTerm }
        : sessionId
        ? { sessionId, term: cleanTerm }
        : { sessionId: 'guest', term: cleanTerm };
      let results = Number(req.query.limit) || 12;
      if (results < 1) results = 1;
      await SearchHistory.findOneAndUpdate(
        key,
        { $inc: { count: 1 }, $set: { lastAt: new Date(), results } },
        { upsert: true }
      ).catch(() => null);
    }

    let sortSpec = SORTS[sort] || SORTS.featured;
    let query = Product.find(filter).sort(sortSpec).skip(skip).limit(perPage);
    if (sort === 'discount') {
      const all = await Product.find(filter);
      const sorted = all
        .sort((a, b) => b.discountPercent - a.discountPercent)
        .slice(skip, skip + perPage);
      const total = all.length;
      return res.json({
        items: sorted.map((p) => p.toCard()),
        total,
        page: Number(page) || 1,
        pages: Math.ceil(total / perPage) || 1,
        limit: perPage,
      });
    }

    const [items, total] = await Promise.all([query.exec(), Product.countDocuments(filter)]);
    res.json({
      items: items.map((p) => p.toCard()),
      total,
      page: Number(page) || 1,
      pages: Math.ceil(total / perPage) || 1,
      limit: perPage,
    });
  })
);

router.get(
  '/facets',
  asyncHandler(async (req, res) => {
    const filter = { isActive: true };
    if (req.query.category) filter.category = { $in: String(req.query.category).split(',') };
    const [brands, categories, priceRange, colors, sizes] = await Promise.all([
      Product.aggregate([{ $match: filter }, { $group: { _id: '$brand', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Product.aggregate([{ $match: filter }, { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }]),
      Product.aggregate([{ $match: filter }, { $unwind: '$colors' }, { $group: { _id: '$colors.name', hex: { $first: '$colors.hex' } } }, { $sort: { _id: 1 } }]),
      Product.aggregate([{ $match: filter }, { $unwind: '$sizes' }, { $group: { _id: '$sizes' } }, { $sort: { _id: 1 } }]),
    ]);
    res.json({
      brands: brands.map((b) => ({ name: b._id, count: b.count })),
      categories: categories.map((c) => ({ name: c._id, count: c.count })),
      price: priceRange[0] || { min: 0, max: 0 },
      colors: colors.map((c) => ({ name: c._id, hex: c.hex })),
      sizes: sizes.map((s) => s._id),
    });
  })
);

router.get(
  '/suggest',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ products: [], categories: [], brands: [] });
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const products = await Product.find({ isActive: true, $or: [{ name: rx }, { brand: rx }, { category: rx }, { tags: rx }] })
      .sort({ sold: -1 })
      .limit(6)
      .select('name slug price mrp images brand category');
    const cats = [...new Set(products.map((p) => p.category))].slice(0, 4);
    const brands = [...new Set(products.map((p) => p.brand))].slice(0, 4);
    res.json({ products, categories: cats, brands });
  })
);

/** Side by side comparison. Two to four products, in the order the client sent. */
router.get(
  '/compare',
  asyncHandler(async (req, res) => {
    const ids = String(req.query.ids || '')
      .split(',')
      .map((s) => s.trim())
      .filter((id) => mongoose.isValidObjectId(id))
      .slice(0, 4);
    if (!ids.length) return res.json({ items: [] });
    const products = await Product.find({ _id: { $in: ids }, isActive: true });
    const rank = new Map(ids.map((id, i) => [String(id), i]));
    products.sort((a, b) => rank.get(String(a._id)) - rank.get(String(b._id)));
    res.json({ items: products });
  })
);

router.get(
  '/slug/:slug',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug, isActive: true });
    if (!product) throw new ApiError(404, 'Product not found');

    const [reviews, related, alsoBought] = await Promise.all([
      Review.find({ product: product._id, status: 'published' }).sort({ createdAt: -1 }).limit(20),
      Product.find({
        isActive: true,
        category: product.category,
        _id: { $ne: product._id },
      })
        .sort({ rating: -1 })
        .limit(4),
      Product.find({ isActive: true, brand: product.brand, _id: { $ne: product._id } }).limit(2),
    ]);

    const distribution = [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: reviews.filter((r) => Math.round(r.rating) === star).length,
    }));

    res.json({
      product,
      reviews,
      ratingDistribution: distribution,
      related: related.map((p) => p.toCard()),
      frequentlyBought: alsoBought.map((p) => p.toCard()),
    });
  })
);

router.post(
  '/:slug/reviews',
  requireAuth,
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug });
    if (!product) throw new ApiError(404, 'Product not found');
    const rating = Number(req.body?.rating);
    if (!(rating >= 1 && rating <= 5)) throw new ApiError(422, 'Choose a rating from 1 to 5 stars');
    const body = String(req.body?.body || '').trim();
    if (body.length > 2000) throw new ApiError(422, 'Review is too long');

    const existing = await Review.findOne({ product: product._id, user: req.user._id });
    if (existing) throw new ApiError(409, 'You already reviewed this product');
    if (req.user.role === 'admin') throw new ApiError(403, 'Admin accounts cannot post reviews');

    const bought = await Order.exists({
      customer: req.user._id,
      'items.product': product._id,
      status: { $ne: 'cancelled' },
    });

    const review = await Review.create({
      product: product._id,
      user: req.user._id,
      name: req.user.name,
      rating,
      title: String(req.body?.title || '').slice(0, 120),
      body,
      images: Array.isArray(req.body?.images) ? req.body.images.slice(0, 3).map(String) : [],
      verifiedPurchase: Boolean(bought),
    });
    await Review.recalculate(product._id);

    const settings = await getSettings();
    if (settings.reviewPoints > 0) {
      await addPoints(req.user._id, settings.reviewPoints, {
        type: 'earn',
        reason: 'Product review',
        refKey: `review:${review._id}`,
      }).catch(() => null);
    }
    await notifyAdmins({
      type: 'review',
      title: 'New review to check',
      body: `${req.user.name} rated ${product.name} ${rating}/5`,
      link: '/admin/reviews',
      meta: { product: String(product._id), review: String(review._id) },
    });
    res.status(201).json({ review, verifiedPurchase: Boolean(bought) });
  })
);

/** One helpful vote per customer per review. */
router.post(
  '/reviews/:id/helpful',
  requireAuth,
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found');
    if (review.helpfulBy.some((id) => String(id) === String(req.user._id)))
      throw new ApiError(409, 'You already marked this review helpful');
    review.helpfulBy.push(req.user._id);
    await review.save();
    res.json({ helpful: review.helpfulBy.length });
  })
);

router.post(
  '/reviews/:id/report',
  requireAuth,
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found');
    if (review.reportedBy.some((id) => String(id) === String(req.user._id)))
      return res.json({ reported: true, already: true });
    review.reportedBy.push(req.user._id);
    review.reports += 1;
    await review.save();
    await notifyAdmins({
      type: 'review',
      title: 'Review reported',
      body: String(req.body?.reason || 'No reason given').slice(0, 200),
      link: '/admin/reviews',
    });
    res.json({ reported: true });
  })
);

/** Customers edit or delete only their own review. */
router.patch(
  '/reviews/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found');
    if (String(review.user) !== String(req.user._id) && req.user.role !== 'admin')
      throw new ApiError(403, 'You can change your own review only');
    if (req.body?.rating !== undefined) {
      const rating = Number(req.body.rating);
      if (!(rating >= 1 && rating <= 5)) throw new ApiError(422, 'Choose a rating from 1 to 5 stars');
      review.rating = rating;
    }
    if (req.body?.title !== undefined) review.title = String(req.body.title).slice(0, 120);
    if (req.body?.body !== undefined) review.body = String(req.body.body).slice(0, 2000);
    review.editedAt = new Date();
    await review.save();
    await Review.recalculate(review.product);
    res.json({ review });
  })
);

router.delete(
  '/reviews/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found');
    if (String(review.user) !== String(req.user._id) && req.user.role !== 'admin')
      throw new ApiError(403, 'You can delete your own review only');
    const productId = review.product;
    await review.deleteOne();
    await Review.recalculate(productId);
    res.json({ deleted: true });
  })
);

router.get(
  '/:slug/reviews',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug }).select('_id');
    if (!product) throw new ApiError(404, 'Product not found');
    const reviews = await Review.find({ product: product._id, status: 'published' }).sort({ createdAt: -1 });
    res.json({ reviews });
  })
);

router.get(
  '/:id/stock',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id).select('stock variants sizes colors');
    if (!product) throw new ApiError(404, 'Product not found');
    res.json({ stock: product.stock, variants: product.variants });
  })
);

export default router;
