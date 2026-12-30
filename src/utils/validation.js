import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_SIZE_BYTES } from '../lib/constants';

export function validateEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePhone(phone) {
  const digits = String(phone || '').replace(/[^\d]/g, '').slice(-10);
  return /^[6-9]\d{9}$/.test(digits);
}

export function validatePincode(pincode) {
  return /^[1-9]\d{5}$/.test(String(pincode || '').trim());
}

export function validateImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select an image file.' };
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a JPG, JPEG, PNG, or WebP image.',
    };
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Image size must be under 8 MB.',
    };
  }
  return { valid: true, error: null };
}

export function validateCheckoutForm(form) {
  const errors = {};
  if (!form.fullName?.trim() || form.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }
  if (!validateEmail(form.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!validatePhone(form.phone)) {
    errors.phone = 'Please enter a valid 10-digit Indian mobile number.';
  }
  if (!form.addressLine1?.trim() || form.addressLine1.trim().length < 5) {
    errors.addressLine1 = 'Please enter your complete street address.';
  }
  if (!form.city?.trim() || form.city.trim().length < 2) {
    errors.city = 'Please enter your city or town.';
  }
  if (!form.district?.trim()) {
    errors.district = 'Please select your district.';
  }
  if (String(form.state || '').trim().toLowerCase() !== 'tamil nadu') {
    errors.state = 'Currently, we deliver exclusively within Tamil Nadu.';
  }
  if (!validatePincode(form.pincode)) {
    errors.pincode = 'Please enter a valid 6-digit Indian PIN code.';
  }
  return errors;
}
