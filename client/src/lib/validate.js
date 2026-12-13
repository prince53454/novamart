export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(value ?? '').trim());
export const isPhone = (value) => /^[6-9]\d{9}$/.test(String(value ?? '').replace(/\D/g, '').slice(-10));
export const isPin = (value) => /^[1-9]\d{5}$/.test(String(value ?? ''));

export function contactErrors({ name, email, phone } = {}) {
  const errors = {};
  if (!String(name ?? '').trim()) errors.name = 'Enter your full name';
  if (!isEmail(email)) errors.email = 'Enter a valid email address';
  if (!isPhone(phone)) errors.phone = 'Enter a valid 10 digit mobile number';
  return errors;
}

export function addressErrors(address = {}) {
  const errors = {};
  if (!String(address.fullName ?? '').trim()) errors.fullName = 'Enter the full name';
  if (!isPhone(address.phone)) errors.phone = 'Enter a valid mobile number';
  if (!isPin(address.pinCode)) errors.pinCode = 'Enter a valid PIN code';
  if (!String(address.house ?? '').trim()) errors.house = 'Enter house or flat number';
  if (!String(address.street ?? '').trim()) errors.street = 'Enter street or area';
  if (!String(address.city ?? '').trim()) errors.city = 'Enter city';
  if (!String(address.state ?? '').trim()) errors.state = 'Enter state';
  return errors;
}

export const hasErrors = (errors) => Object.keys(errors || {}).length > 0;
