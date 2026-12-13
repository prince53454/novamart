import express from 'express';
import mongoose from 'mongoose';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import { LoyaltyTransaction, Notification, Referral } from '../models/Engagement.js';
import { balanceOf, earnForAmount, getSettings, redemptionValue } from '../services/loyalty.js';
import { MIN_QUALIFYING_ORDER, attachReferral, ensureReferralCode } from '../services/referral.js';

const router = express.Router();

/* ---------------- loyalty ---------------- */

router.get(
  '/loyalty',
  requireAuth,
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const balance = req.user.loyaltyBalance || 0;
    const [history, earned, redeemed, expiring] = await Promise.all([
      LoyaltyTransaction.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30),
      LoyaltyTransaction.aggregate([
        { $match: { user: req.user._id, points: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$points' } } },
      ]),
      LoyaltyTransaction.aggregate([
        { $match: { user: req.user._id, type: 'redeem' } },
        { $group: { _id: null, total: { $sum: '$points' } } },
      ]),
      LoyaltyTransaction.findOne({
        user: req.user._id,
        points: { $gt: 0 },
        expiresAt: { $gte: new Date() },
      }).sort({ expiresAt: 1 }),
    ]);

    const nextTierAt = Math.ceil((balance + 1) / 500) * 500;
    res.json({
      balance,
      lifetimeEarned: earned[0]?.total || 0,
      lifetimeRedeemed: Math.abs(redeemed[0]?.total || 0),
      nextTierAt,
      progress: Math.min(100, Math.round((balance / nextTierAt) * 100)),
      expiring: expiring ? { points: expiring.points, at: expiring.expiresAt } : null,
      settings: {
        pointsPerHundred: settings.pointsPerHundred,
        redeemValue: settings.redeemValue,
        minRedeemPoints: settings.minRedeemPoints,
        maxRedeemPercent: settings.maxRedeemPercent,
        reviewPoints: settings.reviewPoints,
        referralPoints: settings.referralPoints,
        expiryDays: settings.expiryDays,
      },
      history,
    });
  })
);

router.get(
  '/loyalty/history',
  requireAuth,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = Math.min(Number(req.query.limit) || 20, 50);
    const [rows, total] = await Promise.all([
      LoyaltyTransaction.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage),
      LoyaltyTransaction.countDocuments({ user: req.user._id }),
    ]);
    res.json({ history: rows, total, page, pages: Math.ceil(total / perPage) || 1 });
  })
);

/** What would points be worth on this cart total? Uses the live settings. */
router.post(
  '/loyalty/preview',
  asyncHandler(async (req, res) => {
    const subtotal = Math.max(0, Number(req.body?.subtotal) || 0);
    const settings = await getSettings();
    const available = req.user?.loyaltyBalance || 0;
    const result = redemptionValue({ subtotal, points: available, settings });
    res.json({
      available,
      usablePoints: result.usablePoints,
      discount: result.discount,
      reason: result.reason,
      earnOnOrder: earnForAmount(subtotal, settings),
    });
  })
);

/** Public earning rules, shown on the rewards page before sign in. */
router.get(
  '/loyalty/rules',
  asyncHandler(async (_req, res) => {
    const settings = await getSettings();
    res.json({
      rules: {
        pointsPerHundred: settings.pointsPerHundred,
        reviewPoints: settings.reviewPoints,
        referralPoints: settings.referralPoints,
        signupPoints: settings.signupPoints,
        redeemValue: settings.redeemValue,
        minRedeemPoints: settings.minRedeemPoints,
        maxRedeemPercent: settings.maxRedeemPercent,
        expiryDays: settings.expiryDays,
      },
    });
  })
);

/* ---------------- referrals ---------------- */

router.get(
  '/referrals',
  requireAuth,
  asyncHandler(async (req, res) => {
    const code = await ensureReferralCode(req.user);
    const [rows, completed, rewarded] = await Promise.all([
      Referral.find({ referrer: req.user._id }).populate('referee', 'name createdAt').sort({ createdAt: -1 }),
      Referral.countDocuments({ referrer: req.user._id, status: { $in: ['completed', 'rewarded'] } }),
      Referral.countDocuments({ referrer: req.user._id, status: 'rewarded' }),
    ]);
    const settings = await getSettings();
    res.json({
      code,
      link: `/register?ref=${code}`,
      stats: { invited: rows.length, completed, rewarded, pointsPerReferral: settings.referralPoints },
      qualifyingOrder: MIN_QUALIFYING_ORDER,
      history: rows.map((r) => ({
        id: r._id,
        name: r.referee?.name || 'Friend',
        status: r.status,
        joinedAt: r.referee?.createdAt || r.createdAt,
        rewardedAt: r.rewardedAt,
      })),
    });
  })
);

/** Attach a code to the signed-in account, once, and only if no order yet. */
router.post(
  '/referrals/apply',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.referredBy) throw new ApiError(409, 'A referral is already linked to this account');
    const orders = await Order.countDocuments({ customer: req.user._id });
    if (orders > 0) throw new ApiError(409, 'Referral codes apply before the first order only');
    const result = await attachReferral({ referee: req.user, code: req.body?.code });
    if (!result.applied) throw new ApiError(422, result.reason);
    res.status(201).json({ applied: true });
  })
);

router.get(
  '/referrals/validate/:code',
  asyncHandler(async (req, res) => {
    const owner = await User.findOne({ referralCode: String(req.params.code).toUpperCase() }).select('name');
    res.json({ valid: Boolean(owner), name: owner?.name || '' });
  })
);

/* ---------------- notifications ---------------- */

router.get(
  '/notifications',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = { user: req.user._id, scope: 'customer' };
    if (req.query.unread === 'true') filter.read = false;
    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = Math.min(Number(req.query.limit) || 20, 50);
    const [items, total, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * perPage).limit(perPage),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);
    res.json({ notifications: items, total, unread, page, pages: Math.ceil(total / perPage) || 1 });
  })
);

router.get(
  '/notifications/unread-count',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ unread: await Notification.countDocuments({ user: req.user._id, read: false }) });
  })
);

router.patch(
  '/notifications/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
    res.json({ updated: result.modifiedCount });
  })
);

router.patch(
  '/notifications/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Notification not found');
    const row = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: { read: true } },
      { new: true }
    );
    if (!row) throw new ApiError(404, 'Notification not found');
    res.json({ notification: row });
  })
);

router.delete(
  '/notifications/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const row = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!row) throw new ApiError(404, 'Notification not found');
    res.json({ deleted: true });
  })
);

router.patch(
  '/notifications/preferences',
  requireAuth,
  asyncHandler(async (req, res) => {
    const allowed = ['orders', 'offers', 'stock', 'rewards', 'security'];
    const prefs = { ...(req.user.notificationPrefs?.toObject?.() || req.user.notificationPrefs || {}) };
    for (const key of allowed) {
      if (typeof req.body?.[key] === 'boolean') prefs[key] = req.body[key];
    }
    req.user.notificationPrefs = prefs;
    await req.user.save();
    res.json({ prefs: req.user.notificationPrefs });
  })
);

export { balanceOf };
export default router;
