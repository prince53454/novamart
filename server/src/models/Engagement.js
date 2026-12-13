import mongoose from 'mongoose';

/** One row per loyalty movement. The sum of rows is the balance. */
const loyaltyTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['earn', 'redeem', 'expire', 'adjust'], required: true },
    points: { type: Number, required: true }, // positive for earn, negative for redeem/expire
    reason: { type: String, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    refKey: { type: String, default: '' }, // idempotency key
    balanceAfter: { type: Number, default: 0 },
    expiresAt: { type: Date },
  },
  { timestamps: true }
);
loyaltyTransactionSchema.index({ user: 1, refKey: 1 }, { unique: true, partialFilterExpression: { refKey: { $type: 'string', $ne: '' } } });

const referralSchema = new mongoose.Schema(
  {
    referrer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    referee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    code: { type: String, required: true, uppercase: true, index: true },
    status: { type: String, enum: ['pending', 'completed', 'rewarded', 'cancelled'], default: 'pending' },
    qualifyingOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    rewardedAt: Date,
    note: { type: String, default: '' },
  },
  { timestamps: true }
);
referralSchema.index({ referrer: 1, referee: 1 }, { unique: true, partialFilterExpression: { referee: { $exists: true, $type: 'objectId' } } });

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    scope: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    type: { type: String, required: true }, // order, payment, shipping, price_drop, back_in_stock, reward, coupon, security, review, stock
    title: { type: String, required: true },
    body: { type: String, default: '' },
    link: { type: String, default: '' },
    meta: { type: Object, default: {} },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

const productViewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    sessionId: { type: String, default: '', index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    source: { type: String, default: 'product_page' },
  },
  { timestamps: true }
);
productViewSchema.index({ user: 1, product: 1, createdAt: -1 });
productViewSchema.index({ product: 1, createdAt: -1 });

const searchHistorySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    sessionId: { type: String, default: '', index: true },
    term: { type: String, required: true, trim: true, lowercase: true },
    results: { type: Number, default: 0 },
    count: { type: Number, default: 1 },
    lastAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
searchHistorySchema.index({ user: 1, term: 1 }, { unique: true, partialFilterExpression: { user: { $exists: true, $type: 'objectId' } } });
searchHistorySchema.index({ term: 1, count: -1 });

/** A customer waiting for stock or for a lower price. */
const productAlertSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    type: { type: String, enum: ['stock', 'price'], default: 'stock' },
    targetPrice: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'notified', 'cancelled'], default: 'active', index: true },
    notifiedAt: Date,
  },
  { timestamps: true }
);
productAlertSchema.index({ user: 1, product: 1, type: 1 }, { unique: true });

export const ProductAlert = mongoose.model('ProductAlert', productAlertSchema);
export const LoyaltyTransaction = mongoose.model('LoyaltyTransaction', loyaltyTransactionSchema);
export const Referral = mongoose.model('Referral', referralSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const ProductView = mongoose.model('ProductView', productViewSchema);
export const SearchHistory = mongoose.model('SearchHistory', searchHistorySchema);
