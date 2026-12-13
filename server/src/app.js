import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env, ROOT } from './config/env.js';
import { attachUser, csrfGuard } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { uploadsDir } from './utils/upload.js';

import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import productRoutes from './routes/products.js';
import catalogRoutes from './routes/catalog.js';
import cartRoutes from './routes/cart.js';
import wishlistRoutes from './routes/wishlist.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import miscRoutes from './routes/misc.js';
import contactRoutes from './routes/contact.js';
import adminRoutes from './routes/admin.js';
import adminExtraRoutes from './routes/adminExtra.js';
import recommendRoutes from './routes/recommend.js';
import searchRoutes from './routes/search.js';
import engagementRoutes from './routes/engagement.js';
import wishlistCollectionRoutes from './routes/wishlists.js';
import qnaRoutes from './routes/qna.js';
import bundleRoutes from './routes/bundles.js';
import assistantRoutes from './routes/assistant.js';
import alertRoutes from './routes/alerts.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || env.CLIENT_ORIGINS.includes(origin)) return cb(null, true);
        cb(new Error('Origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());
  app.use(morgan(env.IS_PROD ? 'combined' : 'dev'));
  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit: 240,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { message: 'Too many requests. Slow down for a moment.' },
    })
  );

  app.use(attachUser);
  app.use('/api', csrfGuard);

  app.use('/api/auth', authRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/wishlist', wishlistRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api', miscRoutes);
  app.use('/api', contactRoutes);
  app.use('/api/recommendations', recommendRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api', engagementRoutes);
  app.use('/api/wishlists', wishlistCollectionRoutes);
  app.use('/api', qnaRoutes);
  app.use('/api', bundleRoutes);
  app.use('/api', assistantRoutes);
  app.use('/api', alertRoutes);
  app.use('/api/admin', adminExtraRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', notFound);

  if (env.IS_PROD) {
    const dist = path.join(ROOT, '..', 'client', 'dist');
    app.use(express.static(dist));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
