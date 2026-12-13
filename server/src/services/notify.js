import User from '../models/User.js';
import { Notification } from '../models/Engagement.js';

/** Maps a notification type to the customer preference that controls it. */
const PREF_FOR_TYPE = {
  order: 'orders',
  payment: 'orders',
  shipping: 'orders',
  delivery: 'orders',
  refund: 'orders',
  coupon: 'offers',
  price_drop: 'stock',
  back_in_stock: 'stock',
  stock: 'stock',
  reward: 'rewards',
  referral: 'rewards',
  security: 'security',
};

export function prefAllows(user, type) {
  const pref = PREF_FOR_TYPE[type];
  if (!pref) return true;
  return user?.notificationPrefs?.[pref] !== false;
}

/**
 * Create an in-app notification for one customer.
 * Order, payment, shipping and security notices are always stored;
 * marketing style notices respect the customer preference.
 */
export async function notify(userId, { type, title, body = '', link = '', meta = {}, force = false }) {
  if (!userId) return null;
  const user = await User.findById(userId).select('notificationPrefs');
  if (!user) return null;
  if (!force && !prefAllows(user, type)) return null;
  return Notification.create({ user: user._id, scope: 'customer', type, title, body, link, meta });
}

/** Admin inbox row. One row per event, visible to every admin. */
export async function notifyAdmins({ type, title, body = '', link = '', meta = {} }) {
  return Notification.create({ scope: 'admin', type, title, body, link, meta });
}
