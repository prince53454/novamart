import express from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import { ProductQuestion } from '../models/Commerce.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { notifyAdmins } from '../services/notify.js';

const router = express.Router();

const publicShape = (q) => ({
  id: q._id,
  question: q.question,
  name: q.name,
  status: q.status,
  helpful: q.helpful,
  createdAt: q.createdAt,
  answers: (q.answers || [])
    .filter((a) => a.status === 'published')
    .map((a) => ({ id: a._id, name: a.name, body: a.body, isAdmin: a.isAdmin, at: a.at })),
});

router.get(
  '/products/:slug/questions',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug }).select('_id');
    if (!product) throw new ApiError(404, 'Product not found');
    const rows = await ProductQuestion.find({ product: product._id, status: 'published' })
      .sort({ helpful: -1, createdAt: -1 })
      .limit(30);
    res.json({ questions: rows.map(publicShape), total: rows.length });
  })
);

router.post(
  '/products/:slug/questions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug }).select('_id');
    if (!product) throw new ApiError(404, 'Product not found');
    const question = String(req.body?.question || '').trim();
    if (question.length < 8) throw new ApiError(422, 'Write at least 8 characters');
    if (question.length > 500) throw new ApiError(422, 'Keep the question under 500 characters');

    const recent = await ProductQuestion.countDocuments({
      user: req.user._id,
      createdAt: { $gte: new Date(Date.now() - 864e5) },
    });
    if (recent >= 5) throw new ApiError(429, 'You have asked several questions today. Try again tomorrow.');

    const row = await ProductQuestion.create({
      product: product._id,
      user: req.user._id,
      name: req.user.name,
      question,
    });
    await notifyAdmins({
      type: 'review',
      title: 'New product question',
      body: `${req.user.name}: ${question.slice(0, 90)}`,
      link: '/admin/questions',
    });
    res.status(201).json({ question: publicShape(row) });
  })
);

router.post(
  '/questions/:id/answers',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Question not found');
    const row = await ProductQuestion.findById(req.params.id);
    if (!row || row.status !== 'published') throw new ApiError(404, 'Question not found');
    const body = String(req.body?.body || '').trim();
    if (body.length < 2) throw new ApiError(422, 'Write an answer');
    if (body.length > 800) throw new ApiError(422, 'Keep the answer under 800 characters');
    if (row.answers.some((a) => String(a.user) === String(req.user._id)))
      throw new ApiError(409, 'You already answered this question');
    row.answers.push({
      user: req.user._id,
      name: req.user.name,
      body,
      isAdmin: req.user.role === 'admin',
    });
    await row.save();
    res.status(201).json({ question: publicShape(row) });
  })
);

/** One helpful vote per customer per question. */
router.post(
  '/questions/:id/helpful',
  requireAuth,
  asyncHandler(async (req, res) => {
    const row = await ProductQuestion.findById(req.params.id);
    if (!row) throw new ApiError(404, 'Question not found');
    const key = `helpful:${req.user._id}`;
    if (!row.meta) row.meta = {};
    const voted = await ProductQuestion.exists({ _id: row._id, [`votes.${req.user._id}`]: { $exists: true } });
    if (voted) throw new ApiError(409, 'You already marked this question helpful');
    await ProductQuestion.updateOne({ _id: row._id }, { $inc: { helpful: 1 }, $set: { [`votes.${req.user._id}`]: new Date() } });
    void key;
    res.json({ helpful: row.helpful + 1 });
  })
);

router.post(
  '/questions/:id/report',
  requireAuth,
  asyncHandler(async (req, res) => {
    const row = await ProductQuestion.findById(req.params.id);
    if (!row) throw new ApiError(404, 'Question not found');
    await ProductQuestion.updateOne({ _id: row._id }, { $inc: { reports: 1 } });
    await notifyAdmins({
      type: 'review',
      title: 'Question reported',
      body: String(req.body?.reason || 'No reason given').slice(0, 200),
      link: '/admin/questions',
    });
    res.json({ reported: true });
  })
);

router.post(
  '/questions/:id/answers/:answerId/report',
  requireAuth,
  asyncHandler(async (req, res) => {
    const row = await ProductQuestion.findById(req.params.id);
    if (!row) throw new ApiError(404, 'Question not found');
    const answer = row.answers.id(req.params.answerId);
    if (!answer) throw new ApiError(404, 'Answer not found');
    answer.reports += 1;
    await row.save();
    res.json({ reported: true });
  })
);

export default router;
