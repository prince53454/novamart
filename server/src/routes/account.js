import express from 'express';
import User from '../models/User.js';
import Order from '../models/Order.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { cleanAddress, validateAddress } from '../utils/validate.js';

const router = express.Router();
router.use(requireAuth);

router.patch(
  '/profile',
  asyncHandler(async (req, res) => {
    const { name, phone, avatar } = req.body || {};
    if (name !== undefined) {
      if (!name || name.trim().length < 2) throw new ApiError(422, 'Enter your full name', { name: 'Enter your full name' });
      req.user.name = name.trim();
    }
    if (phone !== undefined) {
      const cleaned = String(phone).replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(cleaned)) throw new ApiError(422, 'Enter a valid 10 digit mobile number', { phone: 'Enter a valid mobile number' });
      req.user.phone = cleaned;
    }
    if (avatar !== undefined) req.user.avatar = String(avatar).slice(0, 500);
    await req.user.save();
    res.json({ user: req.user.toPublic() });
  })
);

router.patch(
  '/password',
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    const user = await User.findById(req.user._id).select('+passwordHash');
    const ok = await user.verifyPassword(currentPassword || '');
    if (!ok) throw new ApiError(400, 'Current password is not correct', { currentPassword: 'Current password is not correct' });
    if (!newPassword || newPassword.length < 8) throw new ApiError(422, 'New password needs at least 8 characters', { newPassword: 'Use at least 8 characters' });
    if (newPassword !== confirmPassword) throw new ApiError(422, 'Passwords do not match', { confirmPassword: 'Passwords do not match' });
    await user.setPassword(newPassword);
    await user.save();
    res.json({ message: 'Password updated' });
  })
);

const MAX_ADDRESSES = 5;

router.post(
  '/addresses',
  asyncHandler(async (req, res) => {
    const errors = validateAddress(req.body || {});
    if (Object.keys(errors).length) throw new ApiError(422, 'Please correct the address', errors);
    const address = cleanAddress(req.body);

    // The same door saved twice is one address, not two.
    const same = req.user.addresses.find(
      (a) =>
        a.pinCode === address.pinCode &&
        a.phone === address.phone &&
        String(a.house).trim().toLowerCase() === address.house.toLowerCase()
    );
    if (same) {
      const keepDefault = same.isDefault || address.isDefault;
      same.set({ ...address, isDefault: keepDefault });
      await req.user.save();
      return res.json({ addresses: req.user.addresses, updated: true });
    }

    if (req.user.addresses.length >= MAX_ADDRESSES) {
      throw new ApiError(422, `You can save up to ${MAX_ADDRESSES} addresses. Delete one first.`);
    }

    if (address.isDefault || req.user.addresses.length === 0) {
      req.user.addresses.forEach((a) => (a.isDefault = false));
      address.isDefault = true;
    }
    req.user.addresses.push(address);
    await req.user.save();
    res.status(201).json({ addresses: req.user.addresses });
  })
);

router.patch(
  '/addresses/:addressId',
  asyncHandler(async (req, res) => {
    const address = req.user.addresses.id(req.params.addressId);
    if (!address) throw new ApiError(404, 'Address not found');
    const errors = validateAddress({ ...address.toObject(), ...req.body });
    if (Object.keys(errors).length) throw new ApiError(422, 'Please correct the address', errors);
    const updated = cleanAddress({ ...address.toObject(), ...req.body });
    if (updated.isDefault) req.user.addresses.forEach((a) => (a.isDefault = false));
    address.set(updated);
    await req.user.save();
    res.json({ addresses: req.user.addresses });
  })
);

router.delete(
  '/addresses/:addressId',
  asyncHandler(async (req, res) => {
    const address = req.user.addresses.id(req.params.addressId);
    if (!address) throw new ApiError(404, 'Address not found');
    const wasDefault = address.isDefault;
    address.deleteOne();
    if (wasDefault && req.user.addresses[0]) req.user.addresses[0].isDefault = true;
    await req.user.save();
    res.json({ addresses: req.user.addresses });
  })
);

router.post(
  '/addresses/:addressId/default',
  asyncHandler(async (req, res) => {
    const address = req.user.addresses.id(req.params.addressId);
    if (!address) throw new ApiError(404, 'Address not found');
    req.user.addresses.forEach((a) => (a.isDefault = false));
    address.isDefault = true;
    await req.user.save();
    res.json({ addresses: req.user.addresses });
  })
);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const [orders, totalOrders] = await Promise.all([
      Order.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(5),
      Order.countDocuments({ customer: req.user._id }),
    ]);
    res.json({
      totalOrders,
      recentOrders: orders,
      pendingDeliveries: await Order.countDocuments({
        customer: req.user._id,
        status: { $in: ['pending', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery'] },
      }),
      wishlistCount: req.user.wishlist.length,
      profileCompletion: [
        req.user.name,
        req.user.email,
        req.user.phone,
        req.user.avatar,
        req.user.addresses.length > 0,
      ].filter(Boolean).length,
    });
  })
);

export default router;
