import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { ProductView } from '../models/Engagement.js';

/**
 * Recommendation engine. Every list has a named basis so the UI can say where it came from.
 * Scores use data we actually store: category, tags, brand, price, rating, sold count,
 * views, wishlist adds, cart adds and order history. No random picks.
 */

const ACTIVE = { isActive: true };
const cardSelect =
  'name slug brand category subcategory price mrp images rating reviewCount badge stock colors sizes flashSaleEndsAt tags sold';

const asId = (value) => new mongoose.Types.ObjectId(String(value));
const priceBand = (price) => {
  if (price < 1000) return 'under-1000';
  if (price < 5000) return '1000-5000';
  if (price < 20000) return '5000-20000';
  if (price < 50000) return '20000-50000';
  return 'above-50000';
};

async function hydrate(rows) {
  if (!rows.length) return [];
  const docs = await Product.find({ _id: { $in: rows.map((r) => r._id) }, ...ACTIVE }).select(cardSelect).lean();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  return rows
    .map((row) => {
      const doc = byId.get(String(row._id));
      if (!doc) return null;
      return {
        id: doc._id,
        name: doc.name,
        slug: doc.slug,
        brand: doc.brand,
        category: doc.category,
        subcategory: doc.subcategory,
        price: doc.price,
        mrp: doc.mrp,
        discountPercent: doc.mrp > doc.price ? Math.round(((doc.mrp - doc.price) / doc.mrp) * 100) : 0,
        images: (doc.images || []).slice(0, 2),
        rating: doc.rating,
        reviewCount: doc.reviewCount,
        badge: doc.badge,
        stock: doc.stock,
        colors: doc.colors,
        sizes: doc.sizes,
        flashSaleEndsAt: doc.flashSaleEndsAt || null,
        tags: doc.tags,
        reason: row.reason || '',
        score: Math.round((row.score || 0) * 100) / 100,
      };
    })
    .filter(Boolean);
}

export async function trendingProducts(limit = 8) {
  const since = new Date(Date.now() - 14 * 864e5);
  const views = await ProductView.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: '$product', count: { $sum: 1 } } },
  ]);
  const viewMap = new Map(views.map((v) => [String(v._id), v.count]));

  const products = await Product.find({ ...ACTIVE }).select(cardSelect).lean();
  const scored = products
    .map((p) => {
      const score =
        (viewMap.get(String(p._id)) || 0) * 0.6 +
        (p.sold || 0) * 0.5 +
        (p.rating || 0) * 4 +
        Math.min(p.reviewCount || 0, 50) * 0.2;
      return { _id: p._id, score, reason: `${p.sold || 0} sold, ${viewMap.get(String(p._id)) || 0} recent views` };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return { items: await hydrate(scored), basis: 'views+sales' };
}

/** Products with shared category, tags, brand and price band. */
export async function similarProducts(slug, limit = 8) {
  const product = await Product.findOne({ slug, ...ACTIVE }).lean();
  if (!product) return { items: [], basis: 'none' };
  const candidates = await Product.find({ _id: { $ne: product._id }, ...ACTIVE }).select(cardSelect).lean();
  const tags = new Set((product.tags || []).map((t) => t.toLowerCase()));
  const band = priceBand(product.price);

  const scored = candidates.map((p) => {
    let score = 0;
    const reasons = [];
    if (p.category === product.category) {
      score += 4;
      reasons.push('same category');
    }
    if (p.brand === product.brand) {
      score += 1.5;
      reasons.push('same brand');
    }
    const sharedTags = (p.tags || []).filter((t) => tags.has(t.toLowerCase()));
    if (sharedTags.length) {
      score += Math.min(sharedTags.length, 4) * 1.2;
      reasons.push(`shares ${sharedTags.slice(0, 2).join(', ')}`);
    }
    if (priceBand(p.price) === band) {
      score += 1;
      reasons.push('similar price');
    }
    if (Math.abs(p.price - product.price) <= product.price * 0.25) score += 0.5;
    score += Math.min(p.rating || 0, 5) * 0.3 + Math.min(p.sold || 0, 500) * 0.002;
    return { _id: p._id, score, reason: reasons.join(', ') || 'popular pick' };
  });

  scored.sort((a, b) => b.score - a.score);
  return { items: await hydrate(scored.slice(0, limit)), basis: 'category+tags+price' };
}

/** What customers actually bought together, from paid orders. */
export async function frequentlyBoughtWith(slug, limit = 4) {
  const product = await Product.findOne({ slug, ...ACTIVE }).select('_id category brand price').lean();
  if (!product) return { items: [], basis: 'none' };

  const orderIds = (await Order.find({ paymentStatus: 'paid', 'items.product': product._id }, { _id: 1 }).limit(300)).map(
    (o) => o._id
  );

  if (orderIds.length) {
    const pairs = await Order.aggregate([
      { $match: { _id: { $in: orderIds } } },
      { $unwind: '$items' },
      { $match: { 'items.product': { $ne: asId(product._id) } } },
      { $group: { _id: '$items.product', count: { $sum: 1 }, name: { $first: '$items.name' } } },
      { $sort: { count: -1 } },
      { $limit: limit },
    ]);
    if (pairs.length) {
      const items = await hydrate(
        pairs.map((p) => ({ _id: p._id, score: p.count, reason: `bought with this in ${p.count} order(s)` }))
      );
      if (items.length) return { items, basis: 'order pairs' };
    }
  }

  // Not enough order history yet: fall back to the same category and say so.
  const fallback = await Product.find({ _id: { $ne: product._id }, category: product.category, ...ACTIVE })
    .sort({ sold: -1, rating: -1 })
    .limit(limit)
    .select(cardSelect)
    .lean();
  return {
    items: await hydrate(fallback.map((p) => ({ _id: p._id, score: p.sold, reason: 'popular in this category' }))),
    basis: 'category fallback',
  };
}

/** Which products other shoppers looked at after this one. */
export async function alsoViewed(slug, limit = 6) {
  const product = await Product.findOne({ slug, ...ACTIVE }).select('_id').lean();
  if (!product) return { items: [], basis: 'none' };
  const cutoff = new Date(Date.now() - 60 * 864e5);

  const visitors = await ProductView.aggregate([
    { $match: { product: asId(product._id), createdAt: { $gte: cutoff } } },
    { $group: { _id: { user: '$user', session: '$sessionId' } } },
    { $limit: 400 },
  ]);
  const users = visitors.map((v) => v._id.user).filter(Boolean);
  const sessions = visitors.map((v) => v._id.session).filter(Boolean);

  if (users.length || sessions.length) {
    const rows = await ProductView.aggregate([
      {
        $match: {
          product: { $ne: asId(product._id) },
          createdAt: { $gte: cutoff },
          $or: [{ user: { $in: users } }, { sessionId: { $in: sessions } }],
        },
      },
      { $group: { _id: '$product', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: limit },
    ]);
    if (rows.length) {
      return {
        items: await hydrate(rows.map((r) => ({ _id: r._id, score: r.count, reason: 'viewed by the same shoppers' }))),
        basis: 'view pairs',
      };
    }
  }

  const fallback = await Product.find({ _id: { $ne: product._id }, ...ACTIVE })
    .sort({ rating: -1, reviewCount: -1 })
    .limit(limit)
    .select(cardSelect)
    .lean();
  return {
    items: await hydrate(fallback.map((p) => ({ _id: p._id, score: p.rating, reason: 'best rated right now' }))),
    basis: 'rating fallback',
  };
}

export async function recentlyViewed(userId, sessionId, limit = 8) {
  const match = userId ? { user: asId(userId) } : sessionId ? { sessionId } : null;
  if (!match) return { items: [], basis: 'none' };
  const rows = await ProductView.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$product', at: { $max: '$createdAt' } } },
    { $sort: { at: -1 } },
    { $limit: limit },
  ]);
  return {
    items: await hydrate(rows.map((r) => ({ _id: r._id, score: 1, reason: `viewed ${r.at.toISOString().slice(0, 10)}` }))),
    basis: 'view history',
  };
}

/** Build a taste profile from orders, wishlist, cart and views. */
async function buildProfile(userId) {
  const [user, orders, views] = await Promise.all([
    User.findById(userId).select('wishlist cart').lean(),
    Order.find({ customer: userId, status: { $nin: ['cancelled'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('items')
      .lean(),
    ProductView.aggregate([
      { $match: { user: asId(userId), createdAt: { $gte: new Date(Date.now() - 60 * 864e5) } } },
      { $group: { _id: '$product', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 30 },
    ]),
  ]);

  const purchasedIds = new Set();
  const categoryWeights = new Map();
  const brandWeights = new Map();
  const tagWeights = new Map();
  const pricePoints = [];

  const bump = (map, key, by) => {
    if (!key) return;
    map.set(key, (map.get(key) || 0) + by);
  };

  const involved = [
    ...orders.flatMap((o) => o.items.map((i) => ({ id: i.product, weight: 2 }))),
    ...(user?.wishlist || []).map((id) => ({ id, weight: 1.5 })),
    ...(user?.cart || []).map((c) => ({ id: c.product, weight: 2 })),
    ...views.map((v) => ({ id: v._id, weight: 0.6 })),
  ];
  if (orders.length) orders.forEach((o) => o.items.forEach((i) => purchasedIds.add(String(i.product))));

  const ids = [...new Set(involved.map((i) => String(i.id)))];
  if (!ids.length) return { empty: true, purchasedIds, categoryWeights, brandWeights, tagWeights, pricePoints };

  const docs = await Product.find({ _id: { $in: ids.map(asId) } })
    .select('brand category tags price')
    .lean();
  const byId = new Map(docs.map((d) => [String(d._id), d]));

  for (const entry of involved) {
    const doc = byId.get(String(entry.id));
    if (!doc) continue;
    bump(categoryWeights, doc.category, entry.weight);
    bump(brandWeights, doc.brand, entry.weight);
    for (const tag of doc.tags || []) bump(tagWeights, tag.toLowerCase(), entry.weight * 0.5);
    pricePoints.push(doc.price);
  }
  return { empty: false, purchasedIds, categoryWeights, brandWeights, tagWeights, pricePoints };
}

export async function forYou(userId, limit = 8) {
  const profile = await buildProfile(userId);
  if (profile.empty) {
    const t = await trendingProducts(limit);
    return { items: t.items, basis: 'no history yet, showing trending', personalized: false };
  }
  const avgPrice =
    profile.pricePoints.reduce((a, b) => a + b, 0) / Math.max(1, profile.pricePoints.length);

  const candidates = await Product.find({ ...ACTIVE, _id: { $nin: [...profile.purchasedIds].map(asId) } })
    .select(cardSelect)
    .lean();

  const scored = candidates.map((p) => {
    const reasons = [];
    let score = 0;
    const cat = profile.categoryWeights.get(p.category) || 0;
    if (cat) {
      score += cat * 1.5;
      reasons.push(`you like ${p.category}`);
    }
    const brand = profile.brandWeights.get(p.brand) || 0;
    if (brand) {
      score += brand;
      reasons.push(`${p.brand}`);
    }
    let tagHits = 0;
    for (const tag of p.tags || []) tagHits += profile.tagWeights.get(tag.toLowerCase()) || 0;
    if (tagHits) {
      score += tagHits;
      reasons.push('matches your tags');
    }
    if (avgPrice > 0) {
      const delta = Math.abs(p.price - avgPrice) / avgPrice;
      if (delta < 0.4) {
        score += 1.2;
        reasons.push('fits your usual budget');
      }
    }
    score += Math.min(p.rating || 0, 5) * 0.4 + Math.min(p.sold || 0, 1000) * 0.001;
    if (p.stock === 0) score -= 2;
    return { _id: p._id, score, reason: reasons[0] || 'popular now' };
  });

  scored.sort((a, b) => b.score - a.score);
  return { items: await hydrate(scored.slice(0, limit)), basis: 'your activity', personalized: true };
}

/** Three best rated products per category, for the homepage. */
export async function bestInEachCategory(perCategory = 3) {
  const rows = await Product.aggregate([
    { $match: ACTIVE },
    { $sort: { rating: -1, sold: -1 } },
    {
      $group: {
        _id: '$category',
        products: { $push: { _id: '$_id', rating: '$rating', sold: '$sold' } },
      },
    },
    { $project: { products: { $slice: ['$products', perCategory] } } },
  ]);
  const result = [];
  for (const row of rows) {
    result.push({
      category: row._id,
      products: await hydrate(row.products.map((p) => ({ _id: p._id, score: p.rating, reason: 'top rated in category' }))),
    });
  }
  return result.filter((r) => r.products.length > 0).sort((a, b) => a.category.localeCompare(b.category));
}

export async function homepageFeed(userId, sessionId) {
  const [forYouFeed, trending, recent] = await Promise.all([
    userId ? forYou(userId, 8) : trendingProducts(8),
    trendingProducts(6),
    recentlyViewed(userId, sessionId, 6),
  ]);
  return {
    forYou: userId ? forYouFeed : { ...forYouFeed, basis: 'trending for new visitors' },
    trending,
    recentlyViewed: recent,
    basis: { forYou: forYouFeed.basis, trending: trending.basis, recentlyViewed: recent.basis },
  };
}
