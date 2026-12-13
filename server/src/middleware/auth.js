import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ACCESS_COOKIE, REFRESH_COOKIE, verifyAccess } from '../utils/tokens.js';
import { env } from '../config/env.js';

export async function attachUser(req, res, next) {
  try {
    const token = req.cookies?.[ACCESS_COOKIE];
    if (token) {
      const payload = verifyAccess(token);
      const user = await User.findById(payload.sub);
      if (user) req.user = user;
    }
  } catch {
    /* expired or invalid token -> guest */
  }
  next();
}

/** Same as attachUser: continues as a guest when there is no valid session. */
export const optionalAuth = attachUser;

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Please sign in to continue' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Please sign in to continue' });
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access only' });
  next();
}

/**
 * Double-submit CSRF guard for cookie based mutations.
 * The client sends the readable nm_csrf cookie value in the x-csrf-token header.
 */
export function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path.startsWith('/api/payments/razorpay/webhook')) return next();
  const cookieToken = req.cookies?.nm_csrf;
  const headerToken = req.get('x-csrf-token');
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ message: 'Invalid request token. Reload the page and try again.' });
  }
  next();
}

export function refreshCookiePresent(req) {
  return Boolean(req.cookies?.[REFRESH_COOKIE]);
}

export function signRefreshSafe() {
  return Boolean(env.JWT_REFRESH_SECRET) && jwt;
}
