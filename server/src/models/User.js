import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Home', trim: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    pinCode: { type: String, required: true, trim: true },
    house: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    landmark: { type: String, default: '', trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, default: 'India', trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    avatar: { type: String, default: '' },
    addresses: { type: [addressSchema], default: [] },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    cart: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        variant: { type: Object, default: {} },
        quantity: { type: Number, default: 1, min: 1 },
        savedForLater: { type: Boolean, default: false },
      },
    ],
    recentSearches: { type: [String], default: [] },
    newsletter: { type: Boolean, default: false },
    referralCode: { type: String, uppercase: true, trim: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    loyaltyBalance: { type: Number, default: 0, min: 0 },
    notificationPrefs: {
      orders: { type: Boolean, default: true },
      offers: { type: Boolean, default: true },
      stock: { type: Boolean, default: true },
      rewards: { type: Boolean, default: true },
      security: { type: Boolean, default: true },
    },
    emailVerified: { type: Boolean, default: false },
    resetToken: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    verifyToken: { type: String, select: false },
    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ referralCode: 1 }, { unique: true, partialFilterExpression: { referralCode: { $type: 'string' } } });

userSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 12);
};

userSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    avatar: this.avatar,
    addresses: this.addresses,
    emailVerified: this.emailVerified,
    newsletter: this.newsletter,
    referralCode: this.referralCode,
    loyaltyBalance: this.loyaltyBalance,
    notificationPrefs: this.notificationPrefs,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);
