import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    image: { type: String, required: true },
    href: { type: String, default: '/shop' },
    placement: { type: String, enum: ['hero', 'promo', 'strip'], default: 'hero' },
    ctaLabel: { type: String, default: 'Shop now' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const brandSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    tagline: { type: String, default: '' },
    description: { type: String, default: '' },
    logoText: { type: String, default: '' },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    icon: { type: String, default: '' },
    subcategories: { type: [String], default: [] },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    showOnHome: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const newsletterSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    source: { type: String, default: 'homepage' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

export const Banner = mongoose.model('Banner', bannerSchema);
export const Brand = mongoose.model('Brand', brandSchema);
export const Category = mongoose.model('Category', categorySchema);
export const Newsletter = mongoose.model('Newsletter', newsletterSchema);
export const Setting = mongoose.model('Setting', settingSchema);
