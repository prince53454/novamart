import express from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import User from '../models/User.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import {
  setAuthCookies,
  clearAuthCookies,
  verifyRefresh,
  REFRESH_COOKIE,
  hashToken,
  randomToken,
} from '../utils/tokens.js';
import { sendMail, templates } from '../utils/email.js';
import { env } from '../config/env.js';
import { emailRx, isEmail, validateRegistration } from '../utils/validate.js';
import { addPoints, getSettings } from '../services/loyalty.js';
import { attachReferral, findCodeOwner } from '../services/referral.js';
import { notify } from '../services/notify.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in a few minutes.' },
});


router.get('/csrf', (req, res) => {
  const token = req.cookies?.nm_csrf || randomToken();
  res.cookie('nm_csrf', token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.IS_PROD,
    maxAge: env.REFRESH_TTL_DAYS * 86400000,
  });
  res.json({ csrfToken: token });
});

router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { name, email, phone, password } = req.body || {};
    const errors = validateRegistration(req.body || {});
    if (Object.keys(errors).length) throw new ApiError(422, 'Please correct the highlighted fields', errors);

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) throw new ApiError(409, 'An account with this email already exists');

    const referralCode = String(req.body?.referralCode || '').trim().toUpperCase();
    if (referralCode) {
      const owner = await findCodeOwner(referralCode);
      if (!owner) throw new ApiError(422, 'That referral code is not valid', { referralCode: 'Check the code' });
      if (String(owner.email).toLowerCase() === String(email).toLowerCase())
        throw new ApiError(422, 'You cannot use your own referral code', { referralCode: 'Use a friend code' });
    }

    const user = new User({
      name: name.trim(),
      email: email.toLowerCase(),
      phone: String(phone).replace(/\D/g, '').slice(-10),
    });
    await user.setPassword(password);
    const verifyToken = randomToken();
    user.verifyToken = hashToken(verifyToken);
    await user.save();

    const link = `${env.CLIENT_URL}/verify-email/${verifyToken}`;
    const mail = templates.verify(user.name, link);
    const send = await sendMail({ to: user.email, ...mail });
    const csrf = setAuthCookies(res, user);

    let referralApplied = false;
    if (referralCode) {
      const result = await attachReferral({ referee: user, code: referralCode });
      referralApplied = result.applied;
    }
    const settings = await getSettings();
    if (settings.signupPoints > 0) {
      await addPoints(user._id, settings.signupPoints, {
        type: 'earn',
        reason: 'Welcome bonus',
        refKey: `signup:${user._id}`,
      });
      await notify(user._id, {
        type: 'reward',
        title: `Welcome, ${settings.signupPoints} points added`,
        body: 'Use points on your first order. Open the rewards page to see the balance.',
        link: '/account/rewards',
        force: true,
      });
    }

    res.status(201).json({
      user: user.toPublic(),
      csrfToken: csrf,
      verifyLink: send.delivered ? undefined : link,
      referralApplied,
    });
  })
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) throw new ApiError(422, 'Enter your email or phone and password');

    const cleaned = String(identifier).trim();
    const query = emailRx.test(cleaned)
      ? { email: cleaned.toLowerCase() }
      : { phone: cleaned.replace(/\D/g, '').slice(-10) };
    const user = await User.findOne(query).select('+passwordHash');

    if (!user) throw new ApiError(401, 'Email or password is not correct');
    if (user.lockUntil && user.lockUntil > new Date())
      throw new ApiError(429, 'Too many failed attempts. Try again after 15 minutes.');

    const ok = await user.verifyPassword(password);
    if (!ok) {
      user.loginAttempts += 1;
      if (user.loginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.loginAttempts = 0;
      }
      await user.save();
      throw new ApiError(401, 'Email or password is not correct');
    }

    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    const csrf = setAuthCookies(res, user);
    res.json({ user: user.toPublic(), csrfToken: csrf });
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) throw new ApiError(401, 'Session ended. Sign in again.');
    let payload;
    try {
      payload = verifyRefresh(token);
    } catch {
      throw new ApiError(401, 'Session ended. Sign in again.');
    }
    const user = await User.findById(payload.sub);
    if (!user) throw new ApiError(401, 'Session ended. Sign in again.');
    const csrf = setAuthCookies(res, user);
    res.json({ user: user.toPublic(), csrfToken: csrf });
  })
);

router.post('/logout', (req, res) => {
  clearAuthCookies(res);
  res.json({ ok: true });
});

router.post(
  '/forgot-password',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').toLowerCase();
    if (!isEmail(email)) throw new ApiError(422, 'Enter a valid email address');
    const user = await User.findOne({ email });
    let devLink;
    if (user) {
      const token = randomToken();
      user.resetToken = hashToken(token);
      user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      const link = `${env.CLIENT_URL}/reset-password/${token}`;
      const mail = templates.reset(user.name, link);
      const sent = await sendMail({ to: email, ...mail });
      if (!sent.delivered) devLink = link;
    }
    res.json({
      message: 'If an account exists for that email, a reset link is on its way.',
      devLink,
    });
  })
);

router.post(
  '/reset-password/:token',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { password, confirmPassword } = req.body || {};
    if (!password || password.length < 8) throw new ApiError(422, 'Password needs at least 8 characters');
    if (password !== confirmPassword) throw new ApiError(422, 'Passwords do not match');

    const user = await User.findOne({
      resetToken: hashToken(req.params.token),
      resetExpires: { $gt: new Date() },
    }).select('+passwordHash');
    if (!user) throw new ApiError(400, 'This reset link is not valid or has expired');

    await user.setPassword(password);
    user.resetToken = undefined;
    user.resetExpires = undefined;
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();
    clearAuthCookies(res);
    res.json({ message: 'Password updated. Sign in with your new password.' });
  })
);

router.get(
  '/verify-email/:token',
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ verifyToken: hashToken(req.params.token) }).select('+verifyToken');
    if (!user) throw new ApiError(400, 'This verification link is not valid');
    user.emailVerified = true;
    user.verifyToken = undefined;
    await user.save();
    res.json({ message: 'Email verified. Thank you.' });
  })
);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    if (!req.user) return res.json({ user: null });
    res.json({ user: req.user.toPublic() });
  })
);

router.post(
  '/resend-verification',
  requireAuth,
  authLimiter,
  asyncHandler(async (req, res) => {
    if (req.user.emailVerified) return res.json({ message: 'Email is already verified' });
    const token = randomToken();
    req.user.verifyToken = hashToken(token);
    await req.user.save();
    const link = `${env.CLIENT_URL}/verify-email/${token}`;
    const sent = await sendMail({ to: req.user.email, ...templates.verify(req.user.name, link) });
    res.json({ message: 'Verification email sent', devLink: sent.delivered ? undefined : link });
  })
);

export default router;
