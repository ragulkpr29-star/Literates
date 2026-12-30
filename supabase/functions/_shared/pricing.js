/**
 * Pure pricing, validation, and status-transition helpers shared across
 * Edge Functions and unit/security tests.
 *
 * ALL monetary values are integer PAISE (₹1.00 = 100 paise).
 */

export const ALLOWED_PAYMENT_STATUSES = [
  'created',
  'pending',
  'authorized',
  'captured',
  'failed',
  'refunded',
  'partially_refunded',
];

export const ALLOWED_ORDER_STATUSES = [
  'pending_payment',
  'confirmed',
  'processing',
  'customization_in_progress',
  'ready_to_ship',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

const PAYMENT_STATUS_RANK = {
  created: 0,
  pending: 1,
  failed: 1,
  authorized: 2,
  captured: 3,
  partially_refunded: 4,
  refunded: 5,
};

/**
 * Safely determines whether an incoming payment status should supersede
 * the current payment status, preventing out-of-order webhook downgrades.
 * Example: a delayed `payment.authorized` or `payment.failed` must NEVER
 * overwrite a `captured`, `partially_refunded`, or `refunded` payment.
 */
export function shouldUpdatePaymentStatus(currentStatus, incomingStatus) {
  if (!ALLOWED_PAYMENT_STATUSES.includes(incomingStatus)) return false;
  if (!currentStatus || !ALLOWED_PAYMENT_STATUSES.includes(currentStatus)) return true;

  // Never downgrade terminal or higher-rank payment states
  if (['captured', 'partially_refunded', 'refunded'].includes(currentStatus)) {
    if (incomingStatus === 'failed' || incomingStatus === 'authorized' || incomingStatus === 'pending' || incomingStatus === 'created') {
      return false;
    }
  }

  if (currentStatus === 'refunded') return false;
  if (currentStatus === 'partially_refunded' && incomingStatus !== 'refunded') return false;

  // Allow failed -> authorized/captured on payment retry with same order
  if (currentStatus === 'failed' && (incomingStatus === 'authorized' || incomingStatus === 'captured')) {
    return true;
  }

  const curRank = PAYMENT_STATUS_RANK[currentStatus] ?? 0;
  const incRank = PAYMENT_STATUS_RANK[incomingStatus] ?? 0;
  return incRank >= curRank;
}

/**
 * Maps a payment status transition to the appropriate fulfilment order status,
 * without ever reverting an order that has already started fulfilment.
 */
export function deriveOrderStatusFromPayment(currentOrderStatus, paymentStatus) {
  const fulfilmentStarted = [
    'processing',
    'customization_in_progress',
    'ready_to_ship',
    'shipped',
    'delivered',
  ];

  if (paymentStatus === 'refunded') {
    return 'refunded';
  }
  if (paymentStatus === 'captured') {
    if (fulfilmentStarted.includes(currentOrderStatus)) {
      return currentOrderStatus;
    }
    return 'confirmed';
  }
  if (paymentStatus === 'failed' && currentOrderStatus === 'pending_payment') {
    return 'pending_payment';
  }
  return currentOrderStatus;
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function normalizePhone(phone) {
  if (typeof phone !== 'string') return '';
  return phone.replace(/[^\d]/g, '').slice(-10);
}

export function isValidIndianPhone(phone) {
  const digits = normalizePhone(phone);
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidIndianPincode(pincode) {
  return typeof pincode === 'string' && /^[1-9]\d{5}$/.test(pincode.trim());
}

export function isAllowedDeliveryState(state, allowedStates = ['Tamil Nadu']) {
  if (typeof state !== 'string') return false;
  const normalized = state.trim().toLowerCase();
  return allowedStates.some((s) => s.trim().toLowerCase() === normalized);
}

/**
 * Sanitizes customer customization fields to plain bounded strings.
 */
export function sanitizeCustomizationData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const allowedKeys = ['name', 'message', 'design', 'notes'];
  const clean = {};
  for (const key of allowedKeys) {
    if (typeof raw[key] === 'string') {
      const trimmed = raw[key].trim().slice(0, 350);
      if (trimmed.length > 0) clean[key] = trimmed;
    }
  }
  return clean;
}

/**
 * Validates customer shipping address & contact information.
 */
export function validateCustomerCheckout(customer, settings) {
  const errors = [];
  if (!customer || typeof customer !== 'object') {
    return { valid: false, errors: ['Customer information is required.'] };
  }

  const name = typeof customer.fullName === 'string' ? customer.fullName.trim() : '';
  const email = typeof customer.email === 'string' ? customer.email.trim().toLowerCase() : '';
  const phone = normalizePhone(customer.phone || '');
  const addressLine1 = typeof customer.addressLine1 === 'string' ? customer.addressLine1.trim() : '';
  const addressLine2 = typeof customer.addressLine2 === 'string' ? customer.addressLine2.trim() : '';
  const city = typeof customer.city === 'string' ? customer.city.trim() : '';
  const district = typeof customer.district === 'string' ? customer.district.trim() : '';
  const state = typeof customer.state === 'string' ? customer.state.trim() : '';
  const pincode = typeof customer.pincode === 'string' ? customer.pincode.trim() : '';
  const instructions = typeof customer.deliveryInstructions === 'string'
    ? customer.deliveryInstructions.trim().slice(0, 300)
    : '';

  if (name.length < 2 || name.length > 100) errors.push('Please enter a valid full name.');
  if (!isValidEmail(email)) errors.push('Please enter a valid email address.');
  if (!isValidIndianPhone(phone)) errors.push('Please enter a valid 10-digit Indian mobile number.');
  if (addressLine1.length < 5 || addressLine1.length > 250) errors.push('Please enter your complete delivery address.');
  if (city.length < 2 || city.length > 80) errors.push('Please enter a valid city or town.');
  if (district.length < 2 || district.length > 80) errors.push('Please select or enter a valid district.');

  const allowedStates = Array.isArray(settings?.delivery_states) && settings.delivery_states.length > 0
    ? settings.delivery_states
    : ['Tamil Nadu'];

  if (settings?.delivery_enabled === false) {
    errors.push('Online orders are temporarily paused.');
  } else if (!isAllowedDeliveryState(state, allowedStates)) {
    errors.push(`Currently we deliver only to: ${allowedStates.join(', ')}.`);
  }

  if (!isValidIndianPincode(pincode)) {
    errors.push('Please enter a valid 6-digit Indian PIN code.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      fullName: name,
      email,
      phone,
      shippingAddress: {
        address_line1: addressLine1,
        address_line2: addressLine2,
        city,
        district,
        state,
        pincode,
      },
      deliveryInstructions: instructions,
    },
  };
}

/**
 * Calculates authoritative order totals strictly from DB-resolved unit prices.
 * NEVER accepts client-supplied prices or totals.
 */
export function calculateAuthoritativeTotals(resolvedItems, settings) {
  if (!Array.isArray(resolvedItems) || resolvedItems.length === 0) {
    throw new Error('Cart is empty.');
  }

  let subtotal = 0;
  for (const item of resolvedItems) {
    if (!Number.isInteger(item.unitPrice) || item.unitPrice < 0) {
      throw new Error('Invalid product unit price.');
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) {
      throw new Error('Invalid item quantity.');
    }
    const lineTotal = item.unitPrice * item.quantity;
    if (!Number.isSafeInteger(subtotal + lineTotal)) {
      throw new Error('Order total overflow.');
    }
    subtotal += lineTotal;
  }

  const minOrderAmount = Number.isInteger(settings?.min_order_amount) ? settings.min_order_amount : 0;
  if (subtotal < minOrderAmount) {
    const rupees = (minOrderAmount / 100).toFixed(2);
    throw new Error(`Minimum order amount is ₹${rupees}.`);
  }

  const flatShipping = Number.isInteger(settings?.flat_shipping_amount) ? settings.flat_shipping_amount : 0;
  const freeThreshold = Number.isInteger(settings?.free_shipping_threshold) ? settings.free_shipping_threshold : 0;

  const shippingAmount = freeThreshold > 0 && subtotal >= freeThreshold ? 0 : flatShipping;
  const discountAmount = 0;
  const totalAmount = Math.max(0, subtotal + shippingAmount - discountAmount);

  return {
    subtotal,
    shippingAmount,
    discountAmount,
    totalAmount,
    currency: 'INR',
  };
}

/**
 * Formats an integer paise amount as INR string (server-safe).
 */
export function formatPaiseToINR(paise) {
  const value = (Number(paise) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

/**
 * Validates customer-uploaded image metadata before issuing signed upload URL.
 */
export const ALLOWED_UPLOAD_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

export function validateUploadMetadata({ mimeType, fileSize, fileName }) {
  const errors = [];
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(mimeType)) {
    errors.push('Only JPG, JPEG, PNG, and WebP images are allowed.');
  }
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_UPLOAD_BYTES) {
    errors.push('Image file size must be between 1 byte and 8 MB.');
  }
  if (typeof fileName !== 'string' || fileName.trim().length === 0) {
    errors.push('Valid filename is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function extensionForMime(mimeType) {
  switch (mimeType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      return null;
  }
}
