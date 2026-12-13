import mongoose from 'mongoose';

/** Multiple named wishlists. A user gets one default list on first use. */
const wishlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        addedAt: { type: Date, default: Date.now },
        priceAtAdd: { type: Number, default: 0 },
        priceDropNotified: { type: Boolean, default: false },
      },
    ],
    isDefault: { type: Boolean, default: false },
    isPublic: { type: Boolean, default: false },
    shareToken: { type: String, default: '', index: true },
    alertPriceDrop: { type: Boolean, default: true },
    alertBackInStock: { type: Boolean, default: true },
  },
  { timestamps: true }
);
wishlistSchema.index({ user: 1, name: 1 }, { unique: true });

const inventoryMovementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    type: { type: String, enum: ['restock', 'sale', 'cancel', 'return', 'adjust', 'seed'], required: true },
    quantity: { type: Number, required: true }, // signed
    previous: { type: Number, required: true },
    next: { type: Number, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);
inventoryMovementSchema.index({ product: 1, createdAt: -1 });

const abandonedCartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, default: '' },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        name: String,
        slug: String,
        image: String,
        quantity: Number,
        unitPrice: Number,
        variant: Object,
      },
    ],
    subtotal: { type: Number, default: 0 },
    itemCount: { type: Number, default: 0 },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    remindersSent: { type: Number, default: 0 },
    lastReminderAt: Date,
    status: { type: String, enum: ['open', 'recovered', 'dismissed', 'reminded'], default: 'open', index: true },
    recoveredOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    recoveredAt: Date,
  },
  { timestamps: true }
);
abandonedCartSchema.index({ user: 1, status: 1 });

const productBundleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    bundlePrice: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const productQuestionSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    question: { type: String, required: true, maxlength: 500 },
    answers: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        name: String,
        body: { type: String, maxlength: 800 },
        isAdmin: { type: Boolean, default: false },
        status: { type: String, enum: ['published', 'hidden'], default: 'published' },
        reports: { type: Number, default: 0 },
        at: { type: Date, default: Date.now },
      },
    ],
    status: { type: String, enum: ['published', 'hidden'], default: 'published' },
    helpful: { type: Number, default: 0 },
    votes: { type: Map, of: Date, default: {} },
    reports: { type: Number, default: 0 },
  },
  { timestamps: true }
);
productQuestionSchema.index({ product: 1, status: 1, createdAt: -1 });

const rewardSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'loyalty' },
    pointsPerHundred: { type: Number, default: 5 }, // points for every ₹100 spent
    reviewPoints: { type: Number, default: 20 },
    referralPoints: { type: Number, default: 100 },
    signupPoints: { type: Number, default: 50 },
    redeemValue: { type: Number, default: 1 }, // rupees per point
    minRedeemPoints: { type: Number, default: 100 },
    maxRedeemPercent: { type: Number, default: 20 }, // share of the order total
    expiryDays: { type: Number, default: 365 },
  },
  { timestamps: true }
);

export const Wishlist = mongoose.model('Wishlist', wishlistSchema);
export const InventoryMovement = mongoose.model('InventoryMovement', inventoryMovementSchema);
export const AbandonedCart = mongoose.model('AbandonedCart', abandonedCartSchema);
export const ProductBundle = mongoose.model('ProductBundle', productBundleSchema);
export const ProductQuestion = mongoose.model('ProductQuestion', productQuestionSchema);
export const RewardSettings = mongoose.model('RewardSettings', rewardSettingsSchema);
