import express from 'express';
import rateLimit from 'express-rate-limit';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { optionalAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { FAQ, llmAnswer, ruleAnswer } from '../services/assistant.js';

const router = express.Router();

const chatLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many assistant messages. Wait a minute and try again.' },
});

router.get(
  '/assistant/status',
  asyncHandler(async (_req, res) => {
    res.json({ aiEnabled: Boolean(env.GEMINI_API_KEY), model: env.GEMINI_API_KEY ? env.AI_MODEL || 'gemini-3.8-flash' : null, faq: FAQ });
  })
);

router.post(
  '/assistant/chat',
  chatLimit,
  optionalAuth,
  asyncHandler(async (req, res) => {
    const message = String(req.body?.message || '').trim().slice(0, 500);
    if (message.length < 2) throw new ApiError(422, 'Type a question first');
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

    const rule = await ruleAnswer({ message, user: req.user });
    let reply = rule;
    if (env.GEMINI_API_KEY) {
      const ai = await llmAnswer({ message, user: req.user, history });
      if (ai) reply = ai;
    }

    res.json({
      reply: {
        text: reply.text,
        products: reply.products || [],
        order: reply.order || null,
        comparison: reply.comparison || null,
        intent: reply.intent,
        source: reply.source,
        needsAuth: Boolean(reply.needsAuth),
        generated: reply.source === 'ai+rules',
      },
    });
  })
);

export default router;
