import express from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { Wishlist } from '../models/Commerce.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const cardOf = (p) => ({
  ...p.toCard(),
  inStock: p.stock > 0,
});

/** Every customer gets a default list. Old single-list data is moved in once. */
export async function ensureDefaultWishlist(user) {
  let list = await Wishlist.findOne({ user: user._id, isDefault: true }).populate('items.product');
  if (!list) {
    list = await Wishlist.create({ user: user._id, name: 'My wishlist', isDefault: true });
    list = await list.populate('items.product');
  }
  const legacy = (user.wishlist || []).map(String);
  if (legacy.length) {
    const existing = new Set(list.items.map((i) => String(i.product?._id || i.product)));
    for (const id of legacy) {
      if (!existing.has(id)) list.items.push({ product: id, priceAtAdd: 0 });
    }
    await list.save();
    user.wishlist = [];
    await user.save();
    list = await list.populate('items.product');
  }
  return list;
}

function serialize(list) {
  const items = (list.items || [])
    .filter((i) => i.product && i.product.isActive)
    .map((i) => ({
      ...cardOf(i.product),
      addedAt: i.addedAt,
      priceAtAdd: i.priceAtAdd,
      priceDropped: i.priceAtAdd > 0 && i.product.price < i.priceAtAdd,
      backInStock: i.product.stock > 0,
    }));
  return {
    id: list._id,
    name: list.name,
    isDefault: list.isDefault,
    isPublic: list.isPublic,
    shareToken: list.isPublic ? list.shareToken : '',
    alertPriceDrop: list.alertPriceDrop,
    alertBackInStock: list.alertBackInStock,
    items,
    count: items.length,
    total: items.reduce((sum, i) => sum + i.price, 0),
    updatedAt: list.updatedAt,
  };
}

/* ---------------- public shared list ---------------- */

router.get(
  '/shared/:token',
  asyncHandler(async (req, res) => {
    const list = await Wishlist.findOne({ shareToken: req.params.token, isPublic: true }).populate('items.product');
    if (!list) throw new ApiError(404, 'This shared wishlist is not available');
    const owner = await User.findById(list.user).select('name');
    res.json({ wishlist: serialize(list), ownerName: owner?.name || 'A NOVAMART shopper' });
  })
);

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    await ensureDefaultWishlist(req.user);
    const lists = await Wishlist.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: 1 }).populate('items.product');
    const payload = lists.map(serialize);
    res.json({
      lists: payload,
      items: payload.find((l) => l.isDefault)?.items || [], // legacy shape for older pages
      ids: payload.flatMap((l) => l.items.map((i) => i.id)),
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) throw new ApiError(422, 'Give the list a name');
    const count = await Wishlist.countDocuments({ user: req.user._id });
    if (count >= 10) throw new ApiError(409, 'You can keep up to 10 wishlists');
    const exists = await Wishlist.exists({ user: req.user._id, name });
    if (exists) throw new ApiError(409, 'A list with that name already exists');
    const list = await Wishlist.create({ user: req.user._id, name });
    res.status(201).json({ list: serialize(list) });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const list = await Wishlist.findOne({ _id: req.params.id, user: req.user._id });
    if (!list) throw new ApiError(404, 'Wishlist not found');
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (name.length < 2) throw new ApiError(422, 'Give the list a name');
      const clash = await Wishlist.exists({ user: req.user._id, name, _id: { $ne: list._id } });
      if (clash) throw new ApiError(409, 'A list with that name already exists');
      list.name = name;
    }
    if (typeof req.body?.isPublic === 'boolean') {
      list.isPublic = req.body.isPublic;
      if (list.isPublic && !list.shareToken) list.shareToken = crypto.randomBytes(9).toString('hex');
    }
    if (typeof req.body?.alertPriceDrop === 'boolean') list.alertPriceDrop = req.body.alertPriceDrop;
    if (typeof req.body?.alertBackInStock === 'boolean') list.alertBackInStock = req.body.alertBackInStock;
    await list.save();
    await list.populate('items.product');
    res.json({ list: serialize(list) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const list = await Wishlist.findOne({ _id: req.params.id, user: req.user._id });
    if (!list) throw new ApiError(404, 'Wishlist not found');
    if (list.isDefault) throw new ApiError(409, 'The default list cannot be deleted. Rename or empty it instead.');
    await list.deleteOne();
    res.json({ deleted: true });
  })
);

router.post(
  '/:id/items',
  asyncHandler(async (req, res) => {
    const list = await Wishlist.findOne({ _id: req.params.id, user: req.user._id });
    if (!list) throw new ApiError(404, 'Wishlist not found');
    if (!mongoose.isValidObjectId(req.body?.productId)) throw new ApiError(422, 'Product is required');
    const product = await Product.findById(req.body.productId);
    if (!product || !product.isActive) throw new ApiError(404, 'Product not found');
    if (!list.items.some((i) => String(i.product) === String(product._id))) {
      list.items.push({ product: product._id, priceAtAdd: product.price });
      await list.save();
    }
    await list.populate('items.product');
    res.status(201).json({ list: serialize(list) });
  })
);

router.delete(
  '/:id/items/:productId',
  asyncHandler(async (req, res) => {
    const list = await Wishlist.findOne({ _id: req.params.id, user: req.user._id });
    if (!list) throw new ApiError(404, 'Wishlist not found');
    list.items = list.items.filter((i) => String(i.product) !== String(req.params.productId));
    await list.save();
    await list.populate('items.product');
    res.json({ list: serialize(list) });
  })
);

/** Move a product from one list to another. Duplicates are refused. */
router.post(
  '/move',
  asyncHandler(async (req, res) => {
    const { fromId, toId, productId } = req.body || {};
    const [from, to] = await Promise.all([
      Wishlist.findOne({ _id: fromId, user: req.user._id }),
      Wishlist.findOne({ _id: toId, user: req.user._id }),
    ]);
    if (!from || !to) throw new ApiError(404, 'Wishlist not found');
    if (String(from._id) === String(to._id)) throw new ApiError(422, 'Choose a different list');
    const item = from.items.find((i) => String(i.product) === String(productId));
    if (!item) throw new ApiError(404, 'Product is not in the first list');
    if (to.items.some((i) => String(i.product) === String(productId)))
      throw new ApiError(409, 'That product is already in the second list');
    to.items.push({ product: item.product, priceAtAdd: item.priceAtAdd });
    from.items = from.items.filter((i) => String(i.product) !== String(productId));
    await Promise.all([from.save(), to.save()]);
    await to.populate('items.product');
    res.json({ list: serialize(to) });
  })
);

/** Add every in-stock product of one list to the cart. */
router.post(
  '/:id/add-all-to-cart',
  asyncHandler(async (req, res) => {
    const list = await Wishlist.findOne({ _id: req.params.id, user: req.user._id }).populate('items.product');
    if (!list) throw new ApiError(404, 'Wishlist not found');
    let added = 0;
    let skipped = 0;
    for (const item of list.items) {
      const p = item.product;
      if (!p || !p.isActive || p.stock <= 0) {
        skipped += 1;
        continue;
      }
      const existing = req.user.cart.find((l) => String(l.product) === String(p._id) && !l.savedForLater);
      if (existing) existing.quantity = Math.min(existing.quantity + 1, 10, p.stock);
      else req.user.cart.push({ product: p._id, quantity: 1 });
      added += 1;
    }
    await req.user.save();
    res.json({ added, skipped });
  })
);

/** Legacy endpoints kept so the existing wishlist page keeps working. */
router.post(
  '/merge',
  asyncHandler(async (req, res) => {
    const list = await ensureDefaultWishlist(req.user);
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 100) : [];
    const products = await Product.find({ _id: { $in: ids }, isActive: true });
    const existing = new Set(list.items.map((i) => String(i.product?._id || i.product)));
    for (const p of products) {
      if (!existing.has(String(p._id))) list.items.push({ product: p._id, priceAtAdd: p.price });
    }
    await list.save();
    await list.populate('items.product');
    res.json({ items: serialize(list).items, ids: serialize(list).items.map((i) => i.id) });
  })
);

router.post(
  '/move-all-to-cart',
  asyncHandler(async (req, res) => {
    const list = await ensureDefaultWishlist(req.user);
    let added = 0;
    for (const item of list.items) {
      const p = item.product;
      if (!p || p.stock <= 0) continue;
      const existing = req.user.cart.find((l) => String(l.product) === String(p._id) && !l.savedForLater);
      if (existing) existing.quantity = Math.min(existing.quantity + 1, 10, p.stock);
      else req.user.cart.push({ product: p._id, quantity: 1 });
      added += 1;
    }
    await req.user.save();
    res.json({ added, skipped: list.items.length - added });
  })
);

/** Legacy: add to the default list. */
router.post(
  '/:productId',
  asyncHandler(async (req, res) => {
    const list = await ensureDefaultWishlist(req.user);
    const product = await Product.findById(req.params.productId);
    if (!product || !product.isActive) throw new ApiError(404, 'Product not found');
    if (!list.items.some((i) => String(i.product?._id || i.product) === String(product._id))) {
      list.items.push({ product: product._id, priceAtAdd: product.price });
      await list.save();
    }
    await list.populate('items.product');
    const payload = serialize(list);
    res.status(201).json({ items: payload.items, ids: payload.items.map((i) => i.id) });
  })
);

router.delete(
  '/:productId',
  asyncHandler(async (req, res) => {
    const lists = await Wishlist.find({ user: req.user._id });
    for (const list of lists) {
      const before = list.items.length;
      list.items = list.items.filter((i) => String(i.product) !== String(req.params.productId));
      if (list.items.length !== before) await list.save();
    }
    const defaultList = await Wishlist.findOne({ user: req.user._id, isDefault: true }).populate('items.product');
    const payload = serialize(defaultList);
    res.json({ items: payload.items, ids: payload.items.map((i) => i.id) });
  })
);

export default router;
