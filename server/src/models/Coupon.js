import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['percent', 'flat'], default: 'percent' },
    value: { type: Number, required: true, min: 0 },
    minSubtotal: { type: Number, default: 0 },
    maxDiscount: { type: Number, default: 0 },
    startsAt: { type: Date },
    expiresAt: { type: Date },
    usageLimit: { type: Number, default: 0 }, // total orders
    perCustomerLimit: { type: Number, default: 0 }, // 0 = no limit per customer
    usedCount: { type: Number, default: 0 },
    usedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    firstOrderOnly: { type: Boolean, default: false },
    freeShipping: { type: Boolean, default: false },
    autoApply: { type: Boolean, default: false }, // shown as an automatic offer
    stackable: { type: Boolean, default: false },
    categories: { type: [String], default: [] },
    brands: { type: [String], default: [] },
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    isActive: { type: Boolean, default: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

couponSchema.index({ isActive: 1, autoApply: 1 });

/** True when the coupon applies to at least one line in the cart. */
couponSchema.methods.eligibleSubtotal = function eligibleSubtotal(items = []) {
  const limited = this.products?.length || this.categories?.length || this.brands?.length;
  if (!limited) return items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const productIds = new Set((this.products || []).map(String));
  const categories = new Set((this.categories || []).map((c) => c.toLowerCase()));
  const brands = new Set((this.brands || []).map((b) => b.toLowerCase()));
  return items
    .filter(
      (i) =>
        productIds.has(String(i.productId || i.product)) ||
        categories.has(String(i.category || '').toLowerCase()) ||
        brands.has(String(i.brand || '').toLowerCase())
    )
    .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
};

export default mongoose.model('Coupon', couponSchema);
