import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const ACCESS_COOKIE = 'nm_access';
export const REFRESH_COOKIE = 'nm_refresh';
export const CSRF_COOKIE = 'nm_csrf';

export function signAccess(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TTL,
  });
}

export function signRefresh(user, tokenId) {
  return jwt.sign({ sub: String(user._id), jti: tokenId }, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.REFRESH_TTL_DAYS}d`,
  });
}

export const verifyAccess = (t) => jwt.verify(t, env.JWT_ACCESS_SECRET);
export const verifyRefresh = (t) => jwt.verify(t, env.JWT_REFRESH_SECRET);

export const randomToken = () => crypto.randomBytes(32).toString('hex');
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

export function cookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: env.IS_PROD,
    sameSite: 'lax',
    path: '/',
    ...(maxAgeMs ? { maxAge: maxAgeMs } : {}),
  };
}

export function setAuthCookies(res, user) {
  const csrf = randomToken();
  res.cookie(ACCESS_COOKIE, signAccess(user), cookieOptions(15 * 60 * 1000));
  res.cookie(REFRESH_COOKIE, signRefresh(user, crypto.randomUUID()), cookieOptions(env.REFRESH_TTL_DAYS * 86400000));
  res.cookie(CSRF_COOKIE, csrf, { ...cookieOptions(env.REFRESH_TTL_DAYS * 86400000), httpOnly: false });
  return csrf;
}

export function clearAuthCookies(res) {
  const base = { ...cookieOptions(), maxAge: 0 };
  res.clearCookie(ACCESS_COOKIE, base);
  res.clearCookie(REFRESH_COOKIE, base);
  res.clearCookie(CSRF_COOKIE, { ...base, httpOnly: false });
}
