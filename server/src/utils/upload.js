/**
 * Image upload abstraction.
 * With Cloudinary credentials the file is streamed to Cloudinary.
 * Without them the file is saved to server/uploads and served from /uploads.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env, ROOT } from '../config/env.js';

export const uploadsDir = path.join(ROOT, '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(jpe?g|png|webp|avif)$/.test(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WEBP or AVIF images are allowed'));
    }
    cb(null, true);
  },
});

export async function persistImage(file) {
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'novamart';
    const toSign = `folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');
    const form = new FormData();
    form.append('file', new Blob([await fs.promises.readFile(file.path)], { type: file.mimetype }), file.filename);
    form.append('api_key', env.CLOUDINARY_API_KEY);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error('Cloudinary upload failed');
    const json = await res.json();
    await fs.promises.unlink(file.path).catch(() => {});
    return { url: json.secure_url, provider: 'cloudinary' };
  }
  return { url: `/uploads/${file.filename}`, provider: 'local' };
}
