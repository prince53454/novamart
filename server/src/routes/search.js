import express from 'express';
import Product from '../models/Product.js';
import { SearchHistory } from '../models/Engagement.js';
import { asyncHandler } from '../middleware/errors.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = express.Router();
const STOP = new Set(['the', 'and', 'for', 'with', 'under', 'best', 'me', 'a', 'an', 'of', 'in', 'to', 'on', 'my']);

const escapeRx = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sessionOf = (req) => String(req.get('x-session-id') || req.query.sessionId || '').slice(0, 64);

/** Limited edit distance: enough to correct one or two typos in a search word. */
export function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

/** Words close to a query word, taken from real product words. */
export function correctWord(word, vocabulary) {
  const lower = word.toLowerCase();
  if (lower.length < 4) return null;
  let best = null;
  let bestScore = 3;
  const max = lower.length > 6 ? 2 : 1;
  for (const candidate of vocabulary) {
    if (Math.abs(candidate.length - lower.length) > max) continue;
    const score = editDistance(lower, candidate);
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return bestScore <= max ? best : null;
}

async function vocabulary() {
  const products = await Product.find({ isActive: true }).select('name brand category tags').lean();
  const words = new Set();
  for (const p of products) {
    for (const part of `${p.name} ${p.brand} ${p.category} ${(p.tags || []).join(' ')}`.split(/[^a-zA-Z0-9-]+/)) {
      if (part.length >= 3) words.add(part.toLowerCase());
    }
  }
  return [...words];
}

router.get(
  '/suggest',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const raw = String(req.query.q || '').trim();
    if (raw.length < 2) return res.json({ products: [], categories: [], brands: [], corrected: null, terms: [] });

    const rx = new RegExp(escapeRx(raw), 'i');
    const base = await Product.find({
      isActive: true,
      $or: [{ name: rx }, { brand: rx }, { category: rx }, { tags: rx }, { sku: rx }],
    })
      .sort({ sold: -1, rating: -1 })
      .limit(6)
      .select('name slug price mrp images brand category sku');

    let corrected = null;
    let products = base;
    if (base.length === 0) {
      const words = raw.toLowerCase().split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
      const vocab = await vocabulary();
      const fixed = words.map((w) => correctWord(w, vocab)).filter(Boolean);
      if (fixed.length) {
        const fuzzy = new RegExp(fixed.map(escapeRx).join('|'), 'i');
        products = await Product.find({
          isActive: true,
          $or: [{ name: fuzzy }, { brand: fuzzy }, { category: fuzzy }, { tags: fuzzy }],
        })
          .sort({ sold: -1 })
          .limit(6)
          .select('name slug price mrp images brand category sku');
        if (products.length) corrected = fixed.join(' ');
      }
    }

    const categories = [...new Set(products.map((p) => p.category))].slice(0, 4);
    const brands = [...new Set(products.map((p) => p.brand))].slice(0, 4);

    const history = await SearchHistory.find(
      req.user ? { user: req.user._id, term: new RegExp(`^${escapeRx(raw)}`, 'i') } : { sessionId: sessionOf(req), term: new RegExp(`^${escapeRx(raw)}`, 'i') }
    )
      .sort({ lastAt: -1 })
      .limit(5)
      .select('term');

    res.json({
      products: products.map((p) => p.toCard()),
      categories,
      brands,
      corrected,
      terms: history.map((h) => h.term),
    });
  })
);

/** Popular terms come from searches that customers actually ran. */
router.get(
  '/popular',
  asyncHandler(async (req, res) => {
    const rows = await SearchHistory.aggregate([
      { $match: { results: { $gt: 0 } } },
      { $group: { _id: '$term', searches: { $sum: '$count' }, last: { $max: '$lastAt' } } },
      { $sort: { searches: -1, last: -1 } },
      { $limit: 10 },
    ]);
    res.json({ terms: rows.map((r) => ({ term: r._id, searches: r.searches })) });
  })
);

router.get(
  '/history',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const filter = req.user ? { user: req.user._id } : { sessionId: sessionOf(req) };
    const rows = await SearchHistory.find(filter).sort({ lastAt: -1 }).limit(10).select('term results lastAt');
    res.json({ history: rows });
  })
);

router.post(
  '/history',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const term = String(req.body?.term || '').trim().toLowerCase().slice(0, 80);
    if (term.length < 2) return res.json({ saved: false });
    const results = Number(req.body?.results) || 0;
    const key = req.user ? { user: req.user._id, term } : { sessionId: sessionOf(req), term };
    const row = await SearchHistory.findOneAndUpdate(
      key,
      { $inc: { count: 1 }, $set: { lastAt: new Date(), results } },
      { upsert: true, new: true }
    ).catch(() => null);
    res.json({ saved: Boolean(row), term });
  })
);

router.delete(
  '/history',
  optionalAuth,
  asyncHandler(async (req, res) => {
    await SearchHistory.deleteMany(req.user ? { user: req.user._id } : { sessionId: sessionOf(req) });
    res.json({ cleared: true });
  })
);

/** Clear one term, used by the "remove" button in the search box. */
router.delete(
  '/history/:term',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const term = String(req.params.term || '').toLowerCase();
    await SearchHistory.deleteMany({ ...(req.user ? { user: req.user._id } : { sessionId: sessionOf(req) }), term });
    res.json({ cleared: true });
  })
);

export default router;
