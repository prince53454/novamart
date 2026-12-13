import express from 'express';
import rateLimit from 'express-rate-limit';
import Coupon from '../models/Coupon.js';
import { Newsletter } from '../models/Catalog.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { couponDiscount } from '../utils/pricing.js';

const router = express.Router();

const pinZones = {
  '11': { city: 'New Delhi', days: 2 },
  '40': { city: 'Mumbai', days: 2 },
  '56': { city: 'Bengaluru', days: 2 },
  '50': { city: 'Hyderabad', days: 3 },
  '60': { city: 'Chennai', days: 3 },
  '70': { city: 'Kolkata', days: 3 },
  '38': { city: 'Ahmedabad', days: 3 },
  '41': { city: 'Pune', days: 3 },
  '30': { city: 'Jaipur', days: 4 },
  '20': { city: 'Noida', days: 3 },
  '78': { city: 'Guwahati', days: 5 },
  '68': { city: 'Kochi', days: 4 },
};

router.post(
  '/check-pin',
  asyncHandler(async (req, res) => {
    const pin = String(req.body?.pinCode || '');
    if (!/^[1-9]\d{5}$/.test(pin)) throw new ApiError(422, 'Enter a valid 6 digit PIN code');
    const zone = pinZones[pin.slice(0, 2)];
    if (!zone) {
      return res.json({
        serviceable: false,
        pinCode: pin,
        message: 'We do not deliver to this PIN code yet',
      });
    }
    const date = new Date();
    let added = 0;
    while (added < zone.days) {
      date.setDate(date.getDate() + 1);
      if (date.getDay() !== 0) added += 1;
    }
    res.json({
      serviceable: true,
      pinCode: pin,
      city: zone.city,
      estimatedDelivery: date,
      codAvailable: true,
      shipping: 79,
      message: `Delivers to ${zone.city} in ${zone.days} business days`,
    });
  })
);

router.post(
  '/coupons/validate',
  asyncHandler(async (req, res) => {
    const { code, subtotal } = req.body || {};
    if (!code) throw new ApiError(422, 'Enter a coupon code');
    const coupon = await Coupon.findOne({ code: String(code).toUpperCase() });
    if (!coupon) throw new ApiError(404, 'Coupon code is not valid');
    const result = couponDiscount(coupon, Number(subtotal) || 0);
    if (!result.valid) throw new ApiError(422, result.message);
    res.json({ code: coupon.code, discount: result.discount, message: result.message, description: coupon.description });
  })
);

const newsLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });

router.post(
  '/newsletter',
  newsLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw new ApiError(422, 'Enter a valid email address');
    await Newsletter.findOneAndUpdate(
      { email },
      { $set: { isActive: true }, $setOnInsert: { source: req.body?.source || 'homepage' } },
      { upsert: true, new: true }
    );
    res.status(201).json({ message: 'You are on the list. Watch your inbox for offers.' });
  })
);

/* ---------- Location helpers: GPS reverse geocode and PIN code lookup ---------- */

const geoLimiter = rateLimit({ windowMs: 60 * 1000, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false });
const GEO_UA = 'NOVAMART/1.0 (store demo; support@novamart.example)';

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': GEO_UA, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

router.get(
  '/geo/reverse',
  geoLimiter,
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new ApiError(422, 'Location is not valid');
    }
    const data = await fetchJson(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=en&lat=${lat}&lon=${lon}`
    );
    if (!data) throw new ApiError(502, 'Could not read your location. Type the address instead.');
    const a = data.address || {};
    const pinCode = String(a.postcode || '').replace(/\D/g, '').slice(0, 6);
    res.json({
      displayName: data.display_name || '',
      pinCode,
      city: a.city || a.town || a.village || a.suburb || a.county || '',
      state: a.state || '',
      street: [a.road, a.neighbourhood || a.suburb].filter(Boolean).join(', '),
      house: a.house_number || '',
      landmark: a.amenity || '',
      country: a.country || 'India',
    });
  })
);

router.get(
  '/geo/pincode/:pin',
  geoLimiter,
  asyncHandler(async (req, res) => {
    const pin = String(req.params.pin || '');
    if (!/^[1-9]\d{5}$/.test(pin)) throw new ApiError(422, 'Enter a valid 6 digit PIN code');
    const data = await fetchJson(`https://api.postalpincode.in/pincode/${pin}`);
    const first = Array.isArray(data) ? data[0] : null;
    if (!first || first.Status !== 'Success' || !first.PostOffice?.length) {
      throw new ApiError(404, 'No area found for this PIN code');
    }
    const po = first.PostOffice[0];
    res.json({
      pinCode: pin,
      city: po.District || po.Block || po.Name,
      state: po.State,
      areas: first.PostOffice.slice(0, 8).map((p) => p.Name),
    });
  })
);

router.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

export default router;
