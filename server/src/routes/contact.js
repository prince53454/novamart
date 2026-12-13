import express from 'express';
import rateLimit from 'express-rate-limit';
import { Setting, Newsletter } from '../models/Catalog.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { sendMail } from '../utils/email.js';

const router = express.Router();

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });

router.post(
  '/contact',
  limiter,
  asyncHandler(async (req, res) => {
    const { name, email, subject, message } = req.body || {};
    if (!name?.trim()) throw new ApiError(422, 'Enter your name', { name: 'Enter your name' });
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email || ''))
      throw new ApiError(422, 'Enter a valid email address', { email: 'Enter a valid email address' });
    if (!message || message.trim().length < 10)
      throw new ApiError(422, 'Write at least 10 characters', { message: 'Write at least 10 characters' });

    await Setting.findOneAndUpdate(
      { key: `contact:${Date.now()}` },
      { value: { name, email, subject: subject || 'General question', message, at: new Date() } },
      { upsert: true }
    );
    await sendMail({
      to: 'support@novamart.example',
      subject: `[Contact] ${subject || 'General question'}`,
      text: `From ${name} <${email}>\n\n${message}`,
    }).catch(() => {});

    res.status(201).json({ message: 'Message received. Our team replies within one business day.' });
  })
);

router.get(
  '/newsletter/count',
  asyncHandler(async (req, res) => {
    res.json({ count: await Newsletter.countDocuments({ isActive: true }) });
  })
);

export default router;
