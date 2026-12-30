/**
 * Formatting helpers. All monetary inputs are integer PAISE (100 paise = ₹1).
 */

export function formatPaise(paise) {
  const value = (Number(paise) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function getEffectivePrice(product, variant = null) {
  if (variant) {
    return variant.discounted_price ?? variant.price;
  }
  return product?.discounted_price ?? product?.base_price ?? 0;
}

export function getOriginalPrice(product, variant = null) {
  if (variant) return variant.price;
  return product?.base_price ?? 0;
}

export function computeDiscountPercent(originalPaise, effectivePaise) {
  if (!originalPaise || effectivePaise >= originalPaise) return 0;
  return Math.round(((originalPaise - effectivePaise) / originalPaise) * 100);
}

export function getPrimaryImage(product) {
  if (Array.isArray(product?.images) && product.images.length > 0 && product.images[0]) {
    return product.images[0];
  }
  return '/images/cat-photo-frames.jpg';
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatDateOnly(isoString) {
  if (!isoString) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function rupeesToPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function paiseToRupeesInput(paise) {
  const num = Number(paise);
  if (!Number.isFinite(num)) return '';
  return (num / 100).toString();
}
