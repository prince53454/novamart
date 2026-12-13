import mongoose from 'mongoose';

const variantSchema = new mongoose.Schema(
  {
    color: { type: String, default: '' },
    colorHex: { type: String, default: '' },
    size: { type: String, default: '' },
    storage: { type: String, default: '' },
    stock: { type: Number, default: 0, min: 0 },
    priceDelta: { type: Number, default: 0 },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    brand: { type: String, required: true, index: true },
    category: { type: String, required: true, index: true },
    subcategory: { type: String, default: '' },
    description: { type: String, default: '' },
    highlights: { type: [String], default: [] },
    specs: { type: [{ label: String, value: String }], default: [] },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    images: { type: [String], default: [] },
    colors: { type: [{ name: String, hex: String }], default: [] },
    sizes: { type: [String], default: [] },
    variants: { type: [variantSchema], default: [] },
    stock: { type: Number, default: 0, min: 0 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    tags: { type: [String], default: [] },
    badge: { type: String, default: '' }, // New | Bestseller | Limited
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    flashSaleEndsAt: { type: Date },
    sold: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', brand: 'text', description: 'text', tags: 'text' });

productSchema.virtual('discountPercent').get(function () {
  if (!this.mrp || this.mrp <= this.price) return 0;
  return Math.round(((this.mrp - this.price) / this.mrp) * 100);
});

productSchema.methods.toCard = function toCard() {
  return {
    id: this._id,
    name: this.name,
    slug: this.slug,
    brand: this.brand,
    category: this.category,
    subcategory: this.subcategory,
    price: this.price,
    mrp: this.mrp,
    discountPercent: this.discountPercent,
    images: this.images.slice(0, 2),
    rating: this.rating,
    reviewCount: this.reviewCount,
    badge: this.badge,
    stock: this.stock,
    colors: this.colors,
    sizes: this.sizes,
    flashSaleEndsAt: this.flashSaleEndsAt || null,
  };
};

productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

export default mongoose.model('Product', productSchema);
