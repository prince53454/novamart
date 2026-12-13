import mongoose from 'mongoose';
import User from '../models/User.js';
import Order from '../models/Order.js';
import { LoyaltyTransaction } from '../models/Engagement.js';
import { RewardSettings } from '../models/Commerce.js';

export async function getSettings() {
  const existing = await RewardSettings.findOne({ key: 'loyalty' });
  if (existing) return existing;
  return RewardSettings.create({ key: 'loyalty' });
}

/** Points for a rupee amount. Rounded down, so no partial points. */
export function earnForAmount(amount, settings) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const perHundred = Number(settings?.pointsPerHundred ?? 5);
  return Math.floor(amount / 100) * perHundred;
}

/** Rupee value of points, limited by the order cap and the customer balance. */
export function redemptionValue({ subtotal, points, settings }) {
  const value = Number(settings?.redeemValue ?? 1);
  const minPoints = Number(settings?.minRedeemPoints ?? 100);
  const maxPercent = Number(settings?.maxRedeemPercent ?? 20);
  if (!points || points < minPoints) {
    return { usablePoints: 0, discount: 0, reason: `Use at least ${minPoints} points` };
  }
  const capRupees = Math.floor((subtotal * maxPercent) / 100);
  const capPoints = Math.floor(capRupees / value);
  const usablePoints = Math.min(points, capPoints);
  if (usablePoints < minPoints) {
    return { usablePoints: 0, discount: 0, reason: 'Order is too small for point redemption' };
  }
  return {
    usablePoints,
    discount: Math.round(usablePoints * value * 100) / 100,
    reason: '',
  };
}

export async function balanceOf(userId) {
  const rows = await LoyaltyTransaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: null, total: { $sum: '$points' } } },
  ]);
  return Math.max(0, rows[0]?.total || 0);
}

/**
 * Append a ledger row and update the cached balance in one step.
 * refKey makes repeated calls safe: the unique index rejects duplicates.
 */
export async function addPoints(userId, points, { type, reason, order, refKey = '', session } = {}) {
  if (!points) return null;
  const amount = Math.round(points);
  const user = await User.findById(userId).select('loyaltyBalance');
  if (!user) return null;

  const nextBalance = Math.max(0, (user.loyaltyBalance || 0) + amount);
  const settings = await getSettings();
  const expiresAt = amount > 0 && settings.expiryDays ? new Date(Date.now() + settings.expiryDays * 864e5) : undefined;

  let row;
  try {
    row = await LoyaltyTransaction.create({
      user: user._id,
      type,
      points: amount,
      reason,
      order,
      refKey,
      balanceAfter: nextBalance,
      expiresAt,
    });
  } catch (error) {
    if (error?.code === 11000) return null; // duplicate event, ignored on purpose
    throw error;
  }
  await User.updateOne({ _id: user._id }, { $set: { loyaltyBalance: nextBalance } });
  return row;
}

/** Recalculate the cached balance from the ledger and store it. */
export async function syncBalance(userId) {
  const total = await LoyaltyTransaction.aggregate([
    { $match: { user: userId } },
    { $group: { _id: null, total: { $sum: '$points' } } },
  ]);
  const value = Math.max(0, total[0]?.total || 0);
  await User.updateOne({ _id: userId }, { $set: { loyaltyBalance: value } });
  return value;
}

/** Award purchase points once per order. Cancelled and refunded orders earn nothing. */
export async function awardOrderPoints(order) {
  if (!order || order.pointsCredited) return 0;
  if (['cancelled', 'refunded'].includes(order.status)) return 0;
  if (!['paid'].includes(order.paymentStatus) && order.paymentMethod !== 'cod') return 0;
  const settings = await getSettings();
  const points = earnForAmount(order.itemsTotal, settings);
  if (points <= 0) return 0;
  const row = await addPoints(order.customer, points, {
    type: 'earn',
    reason: 'Order purchase',
    order: order._id,
    refKey: `order:${order._id}`,
  });
  await Order.updateOne({ _id: order._id }, { $set: { pointsEarned: points, pointsCredited: true } });
  return row ? points : 0;
}

/** Remove points that an order earned, used on cancel or refund. */
export async function reverseOrderPoints(order) {
  if (!order) return 0;
  const fresh = await Order.findById(order._id);
  if (!fresh?.pointsCredited || fresh.pointsEarned <= 0) return 0;
  await addPoints(fresh.customer, -fresh.pointsEarned, {
    type: 'adjust',
    reason: 'Order cancelled or refunded',
    order: fresh._id,
    refKey: `order:${fresh._id}:reverse`,
  });
  await Order.updateOne(
    { _id: fresh._id },
    { $set: { pointsEarned: 0, pointsCredited: false, pointsRedeemed: 0 } }
  );
  return fresh.pointsEarned;
}

/**
 * Spend points with an atomic balance guard, so two tabs cannot spend the same points.
 * Returns false when the balance is too low.
 */
export async function redeemPoints(userId, points, { order, refKey, reason = 'Points redeemed on order' } = {}) {
  const amount = Math.round(points);
  if (amount <= 0) return false;
  const user = await User.findOneAndUpdate(
    { _id: userId, loyaltyBalance: { $gte: amount } },
    { $inc: { loyaltyBalance: -amount } },
    { new: true }
  );
  if (!user) return false;
  try {
    await LoyaltyTransaction.create({
      user: user._id,
      type: 'redeem',
      points: -amount,
      reason,
      order,
      refKey,
      balanceAfter: user.loyaltyBalance,
    });
  } catch (error) {
    await User.updateOne({ _id: user._id }, { $inc: { loyaltyBalance: amount } });
    if (error?.code === 11000) return false;
    throw error;
  }
  return true;
}
