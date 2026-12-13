/**
 * Shared input validation used by auth, account and order routes.
 * Returns an object of field name to message. An empty object means valid.
 */

export const emailRx = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
export const phoneRx = /^[6-9]\d{9}$/;
export const pinRx = /^[1-9]\d{5}$/;

export const cleanPhone = (value) => String(value ?? '').replace(/\D/g, '').slice(-10);

export const isEmail = (value) => emailRx.test(String(value ?? '').trim());
export const isPhone = (value) => phoneRx.test(cleanPhone(value));
export const isPin = (value) => pinRx.test(String(value ?? ''));

export function validateRegistration({ name, email, phone, password, confirmPassword, terms } = {}) {
  const errors = {};
  if (!name || String(name).trim().length < 2) errors.name = 'Enter your full name';
  if (!isEmail(email)) errors.email = 'Enter a valid email address';
  if (!isPhone(phone)) errors.phone = 'Enter a valid 10 digit Indian mobile number';
  if (!password || password.length < 8) errors.password = 'Password needs at least 8 characters';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    errors.password = 'Use letters and numbers in the password';
  if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match';
  if (!terms) errors.terms = 'Accept the terms to continue';
  return errors;
}

export function validateAddress(address = {}) {
  const errors = {};
  if (!String(address.fullName ?? '').trim()) errors.fullName = 'Enter the full name';
  if (!isPhone(address.phone)) errors.phone = 'Enter a valid 10 digit mobile number';
  if (!isPin(address.pinCode)) errors.pinCode = 'Enter a valid 6 digit PIN code';
  if (!String(address.house ?? '').trim()) errors.house = 'Enter house or flat number';
  if (!String(address.street ?? '').trim()) errors.street = 'Enter street or area';
  if (!String(address.city ?? '').trim()) errors.city = 'Enter city';
  if (!String(address.state ?? '').trim()) errors.state = 'Enter state';
  return errors;
}

export function cleanAddress(body = {}) {
  return {
    label: String(body.label ?? '').trim() || 'Home',
    fullName: String(body.fullName).trim(),
    phone: cleanPhone(body.phone),
    pinCode: String(body.pinCode),
    house: String(body.house).trim(),
    street: String(body.street).trim(),
    landmark: String(body.landmark ?? '').trim(),
    city: String(body.city).trim(),
    state: String(body.state).trim(),
    country: String(body.country ?? '').trim() || 'India',
    isDefault: Boolean(body.isDefault),
  };
}
