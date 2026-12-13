import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..', '..');
const wantedPort = Number(process.env.PORT || 4000);

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number.isInteger(wantedPort) && wantedPort > 0 ? wantedPort : 4000,
  CLIENT_URL: process.env.CLIENT_URL || 'http://127.0.0.1:5173',
  CLIENT_ORIGINS: (process.env.CLIENT_ORIGINS ||
    'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  MONGODB_URI: process.env.MONGODB_URI || '',
  MONGO_DB_PATH: process.env.MONGO_DB_PATH || path.join(ROOT, '.data', 'mongo'),
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
  ACCESS_TTL: process.env.ACCESS_TTL || '15m',
  REFRESH_TTL_DAYS: Number(process.env.REFRESH_TTL_DAYS || 7),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  AI_PROVIDER: process.env.AI_PROVIDER || 'google',
  AI_MODEL: process.env.AI_MODEL || 'gemini-3.8-flash',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  MICROSOFT_CLIENT_ID: process.env.MICROSOFT_CLIENT_ID || '',
  MICROSOFT_CLIENT_SECRET: process.env.MICROSOFT_CLIENT_SECRET || '',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  MAIL_FROM: process.env.MAIL_FROM || 'NOVAMART <no-reply@novamart.local>',
  SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL || 'admin@novamart.example',
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  SEED_CUSTOMER_EMAIL: process.env.SEED_CUSTOMER_EMAIL || 'customer@novamart.example',
  SEED_CUSTOMER_PASSWORD: process.env.SEED_CUSTOMER_PASSWORD || 'Customer@12345',
  IS_PROD: (process.env.NODE_ENV || 'development') === 'production',
  isWin: process.platform === 'win32',
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  AI_PROVIDER: process.env.AI_PROVIDER || 'google',
  AI_MODEL: process.env.AI_MODEL || 'gemini-3.8-flash',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  MAIL_FROM: process.env.MAIL_FROM || 'NOVAMART <no-reply@novamart.local>',
  SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL || 'admin@novamart.example',
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  SEED_CUSTOMER_EMAIL: process.env.SEED_CUSTOMER_EMAIL || 'customer@novamart.example',
  SEED_CUSTOMER_PASSWORD: process.env.SEED_CUSTOMER_PASSWORD || 'Customer@12345',
  IS_PROD: (process.env.NODE_ENV || 'development') === 'production',
  isWin: process.platform === 'win32',
};
