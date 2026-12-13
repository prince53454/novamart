import crypto from 'node:crypto';
import User from '../models/User.js';
import Order from '../models/Order.js';
import { Referral } from '../models/Engagement.js';
import { addPoints, getSettings } from './loyalty.js';
import { notify } from './notify.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MIN_QUALIFYING_ORDER = 499; // rupees, the event that makes a referral count

/** Stable, unique referral code for a user. Created on first use. */
export async function ensureReferralCode(user) {
  if (user.referralCode) return user.referralCode;
  const base = String(user.name || 'NOVA')
    .replace(/[^a-z0-9]/gi, '')
    .slice(0, 5)
    .toUpperCase() || 'NOVA';
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const suffix = Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
    const code = `${base}${suffix}`.slice(0, 10);
    const taken = await User.exists({ referralCode: code });
    if (taken) continue;
    const updated = await User.findOneAndUpdate(
      { _id: user._id, $or: [{ referralCode: { $exists: false } }, { referralCode: '' }] },
      { $set: { referralCode: code } },
      { new: true }
    );
    return updated?.referralCode || (await User.findById(user._id).select('referralCode'))?.referralCode || code;
  }
  return `NOVA${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

export async function findCodeOwner(code) {
  if (!code) return null;
  return User.findOne({ referralCode: String(code).trim().toUpperCase() }).select('_id name email referralCode');
}

/** Called at registration. Returns a pending referral or null. */
export async function attachReferral({ referee, code }) {
  if (!code) return { applied: false, reason: 'No code given' };
  const owner = await findCodeOwner(code);
  if (!owner) return { applied: false, reason: 'That referral code is not valid' };
  if (String(owner._id) === String(referee._id)) return { applied: false, reason: 'You cannot refer yourself' };
  if (String(owner.email).toLowerCase() === String(referee.email).toLowerCase())
    return { applied: false, reason: 'You cannot refer yourself' };

  const existing = await Referral.findOne({ referrer: owner._id, referee: referee._id });
  if (existing) return { applied: false, reason: 'This referral was already recorded' };

  await User.updateOne({ _id: referee._id }, { $set: { referredBy: owner._id } });
  const referral = await Referral.create({ referrer: owner._id, referee: referee._id, code: owner.referralCode });
  return { applied: true, referral };
}

/**
 * Reward the referrer and the referee once, after the referee's first paid order
 * crosses the qualifying amount. Safe to call more than once per order.
 */
export async function completeReferralForOrder(order) {
  if (!order || order.paymentStatus !== 'paid') return null;
  if (order.total < MIN_QUALIFYING_ORDER) return null;
  if (['cancelled', 'refunded', 'returned'].includes(order.status)) return null;

  const referral = await Referral.findOne({ referee: order.customer, status: 'pending' });
  if (!referral) return null;

  const otherPaid = await Order.countDocuments({
    customer: order.customer,
    paymentStatus: 'paid',
    status: { $nin: ['cancelled', 'refunded', 'returned'] },
    _id: { $ne: order._id },
  });
  if (otherPaid > 0) {
    referral.status = 'cancelled';
    referral.note = 'The referred customer already had a paid order';
    await referral.save();
    return null;
  }

  const settings = await getSettings();
  const points = Number(settings.referralPoints) || 100;
  referral.status = 'rewarded';
  referral.qualifyingOrder = order._id;
  referral.rewardedAt = new Date();
  await referral.save();

  await addPoints(referral.referrer, points, {
    type: 'earn',
    reason: 'Referral reward',
    refKey: `referral:${referral._id}:referrer`,
  });
  await addPoints(referral.referee, Math.round(points / 2), {
    type: 'earn',
    reason: 'Welcome referral bonus',
    refKey: `referral:${referral._id}:referee`,
  });

  await notify(referral.referrer, {
    type: 'referral',
    title: 'Referral reward added',
    body: `You earned ${points} points because a friend placed their first order.`,
    link: '/account/referrals',
  });
  await notify(referral.referee, {
    type: 'referral',
    title: 'Welcome bonus added',
    body: `You earned ${Math.round(points / 2)} points from the referral code.`,
    link: '/account/rewards',
  });
  return referral;
}

export { MIN_QUALIFYING_ORDER };
