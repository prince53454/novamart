import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../db.js';
import { env } from '../config/env.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import Coupon from '../models/Coupon.js';
import { Banner, Brand, Category, Newsletter } from '../models/Catalog.js';
import { ProductBundle } from '../models/Commerce.js';
import { LoyaltyTransaction, Notification, ProductView, Referral, SearchHistory } from '../models/Engagement.js';
import { products, categories, brands, coupons, banners, testimonials, extraReviews } from './data.js';
import { addBusinessDays } from '../utils/pricing.js';
import { slugify } from '../utils/slug.js';

const FLASH_MS = 1000 * 60 * 60 * 36; // sale ends 36 hours after seeding

async function run() {
  await connectDB({ quiet: false });
  console.log('[seed] clearing catalog and orders…');
  await Promise.all([
    Product.deleteMany({}),
    Category.deleteMany({}),
    Brand.deleteMany({}),
    Banner.deleteMany({}),
    Coupon.deleteMany({}),
    Review.deleteMany({}),
    Order.deleteMany({}),
    Newsletter.deleteMany({}),
    ProductBundle.deleteMany({}),
    LoyaltyTransaction.deleteMany({}),
    Notification.deleteMany({}),
    Referral.deleteMany({}),
    ProductView.deleteMany({}),
    SearchHistory.deleteMany({}),
    User.deleteMany({ email: { $not: /^admin@novamart|^customer@novamart/ } }),
  ]);

  console.log('[seed] categories and brands…');
  await Category.insertMany(categories);
  await Brand.insertMany(brands.map((b, i) => ({ ...b, slug: slugify(b.name), order: i })));
  await Banner.insertMany(banners);
  await Coupon.insertMany(coupons);
  await Newsletter.insertMany([
    { email: 'ananya@example.com', source: 'homepage' },
    { email: 'rahul@example.com', source: 'footer' },
    { email: 'priya@example.com', source: 'homepage' },
    { email: 'devansh@example.com', source: 'checkout' },
  ]);

  console.log('[seed] products…');
  const flashEnds = new Date(Date.now() + FLASH_MS);
  const docs = products.map((p, index) => {
    const badge = p.badge || '';
    const makeVariants = () => {
      const out = [];
      const colorList = p.colors?.length ? p.colors : [null];
      const sizeList = p.sizes?.length ? p.sizes : [null];
      for (const c of colorList) {
        for (const s of sizeList) {
          out.push({
            color: c?.name || '',
            colorHex: c?.hex || '',
            size: s || '',
            stock: Math.max(1, Math.floor(p.stock / (colorList.length * sizeList.length))),
            priceDelta: 0,
          });
        }
      }
      return out;
    };
    return {
      ...p,
      variants: makeVariants(),
      isNewArrival: p.isNewArrival || index % 5 === 0,
      isBestSeller: p.isBestSeller || index % 4 === 0,
      isFeatured: p.isFeatured || index % 6 === 0,
      badge,
      flashSaleEndsAt: index % 3 === 0 ? flashEnds : undefined,
      sold: 30 + ((index * 17) % 220),
      createdAt: new Date(Date.now() - index * 36e5),
      updatedAt: new Date(),
    };
  });
  const inserted = await Product.insertMany(docs);
  const bySlug = new Map(inserted.map((p) => [p.slug, p]));

  // Bundles built from real products, one per category that has two or more items.
  console.log('[seed] bundles…');
  const byCategory = new Map();
  for (const p of inserted) {
    if (!byCategory.has(p.category)) byCategory.set(p.category, []);
    byCategory.get(p.category).push(p);
  }
  const bundleDocs = [];
  for (const [category, items] of [...byCategory.entries()].filter(([, list]) => list.length >= 2).slice(0, 4)) {
    const chosen = [...items].sort((a, b) => b.rating - a.rating).slice(0, 2);
    const regular = chosen.reduce((sum, p) => sum + p.price, 0);
    const price = Math.round(regular * 0.88);
    bundleDocs.push({
      name: `${category} essentials`,
      slug: slugify(`${category} essentials`),
      description: `Two top rated ${category.toLowerCase()} picks together, 12% below the single item prices.`,
      products: chosen.map((p) => p._id),
      bundlePrice: price,
      order: bundleDocs.length,
    });
  }
  if (bundleDocs.length) await ProductBundle.insertMany(bundleDocs);

  console.log('[seed] accounts…');
  const admin = await User.findOne({ email: env.SEED_ADMIN_EMAIL }).select('+passwordHash');
  if (!admin) {
    const a = new User({ name: 'NOVAMART Admin', email: env.SEED_ADMIN_EMAIL, role: 'admin', phone: '9800000001', emailVerified: true });
    await a.setPassword(env.SEED_ADMIN_PASSWORD);
    await a.save();
  }
  let customer = await User.findOne({ email: env.SEED_CUSTOMER_EMAIL }).select('+passwordHash');
  if (!customer) {
    customer = new User({
      name: 'Ananya Rao',
      email: env.SEED_CUSTOMER_EMAIL,
      phone: '9812345678',
      emailVerified: true,
      newsletter: true,
      addresses: [
        {
          label: 'Home',
          fullName: 'Ananya Rao',
          phone: '9812345678',
          pinCode: '560001',
          house: 'Flat 402, Lotus Residency',
          street: '12 Residency Road',
          landmark: 'Near Richmond Circle',
          city: 'Bengaluru',
          state: 'Karnataka',
          isDefault: true,
        },
      ],
    });
    await customer.setPassword(env.SEED_CUSTOMER_PASSWORD);
    await customer.save();
  }

  console.log('[seed] reviews…');
  const reviewerPool = [];
  for (const [i, name] of [
    'Ananya R.',
    'Rahul M.',
    'Priya S.',
    'Devansh K.',
    'Meera J.',
    'Arjun T.',
    'Rohit B.',
    'Imran S.',
    'Nikhil P.',
    'Karan D.',
    'Sameer V.',
    'Tara N.',
    'Aditi C.',
    'Vikram A.',
    'Neha G.',
    'Ravi K.',
    'Shreya L.',
    'Pooja M.',
    'Anil R.',
    'Manish J.',
    'Siddharth P.',
    'Ayesha F.',
    'Ishita B.',
    'Rohini S.',
    'Joseph T.',
    'Farhan A.',
    'Kavya R.',
    'Deepak N.',
  ].entries()) {
    const email = `reviewer${i + 1}@novamart.example`;
    let u = await User.findOne({ email }).select('+passwordHash');
    if (!u) {
      u = new User({ name, email, phone: `98765${String(43210 + i).slice(0, 5)}`, emailVerified: true });
      await u.setPassword(`Reviewer@${1000 + i}`);
      await u.save();
    }
    reviewerPool.push(u);
  }

  const reviewDocs = [];
  [...testimonials, ...extraReviews].forEach((r, i) => {
    const product = bySlug.get(r.product || r.slug);
    if (!product) return;
    const user = reviewerPool[i % reviewerPool.length];
    if (reviewDocs.some((d) => String(d.product) === String(product._id) && String(d.user) === String(user._id))) return;
    reviewDocs.push({
      product: product._id,
      user: user._id,
      name: user.name,
      rating: r.rating,
      title: r.title,
      body: r.body,
      verifiedPurchase: false,
      createdAt: new Date(Date.now() - i * 86400000 * 3),
    });
  });
  await Review.insertMany(reviewDocs);
  for (const p of inserted) await Review.recalculate(p._id);

  console.log('[seed] sample orders…');
  const orderSeeds = [
    { status: 'delivered', paymentStatus: 'paid', daysAgo: 34, method: 'razorpay', items: [['kova-anc-headphones', 1], ['gioia-glow-serum', 1]] },
    { status: 'shipped', paymentStatus: 'paid', daysAgo: 6, method: 'razorpay', items: [['terra-run-sneakers', 1]] },
    { status: 'processing', paymentStatus: 'paid', daysAgo: 3, method: 'razorpay', items: [['sable-weekender-bag', 1], ['vantage-aviator-sunglasses', 1]] },
    { status: 'delivered', paymentStatus: 'paid', daysAgo: 60, method: 'cod', items: [['aero-yoga-mat', 2]] },
    { status: 'cancelled', paymentStatus: 'refunded', daysAgo: 12, method: 'razorpay', items: [['gioia-matte-lipstick', 1]] },
    { status: 'confirmed', paymentStatus: 'pending', daysAgo: 1, method: 'cod', items: [['hearth-pour-over-kettle', 1]] },
  ];

  const created = [];
  for (const [i, o] of orderSeeds.entries()) {
    const items = o.items
      .map(([slug, qty]) => {
        const p = bySlug.get(slug);
        if (!p) return null;
        return {
          product: p._id,
          name: p.name,
          slug: p.slug,
          brand: p.brand,
          image: p.images[0],
          variant: {},
          unitPrice: p.price,
          unitMrp: p.mrp,
          quantity: qty,
          lineTotal: p.price * qty,
        };
      })
      .filter(Boolean);
    if (!items.length) continue;
    const itemsTotal = items.reduce((s, it) => s + it.lineTotal, 0);
    const shipping = itemsTotal >= 999 ? 0 : 79;
    const total = itemsTotal + shipping;
    const tax = Math.round((total - total / 1.18) * 100) / 100;
    const createdAt = new Date(Date.now() - o.daysAgo * 86400000);
    created.push({
      orderNumber: `NM-${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, '0')}-DEMO${i + 1}`,
      customer: customer._id,
      email: customer.email,
      items,
      address: customer.addresses[0].toObject ? customer.addresses[0].toObject() : customer.addresses[0],
      shippingMethod: 'standard',
      paymentMethod: o.method,
      paymentStatus: o.paymentStatus,
      paymentReference: o.paymentStatus === 'paid' ? `pay_demo_seed_${i + 1}` : '',
      status: o.status,
      statusHistory: [{ status: 'pending', note: 'Order placed', at: createdAt }],
      itemsTotal,
      shipping,
      tax,
      total,
      trackingId: ['shipped', 'delivered'].includes(o.status) ? `NVM${100000 + i}` : '',
      estimatedDelivery: addBusinessDays(createdAt, 4),
      createdAt,
      updatedAt: createdAt,
    });
  }
  const insertedOrders = await Order.insertMany(created);

  const count = { products: inserted.length, reviews: reviewDocs.length, orders: insertedOrders.length };
  console.log('[seed] done', count);
  console.log(`[seed] admin: ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`);
  console.log(`[seed] customer: ${env.SEED_CUSTOMER_EMAIL} / ${env.SEED_CUSTOMER_PASSWORD}`);
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('[seed] failed', err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
