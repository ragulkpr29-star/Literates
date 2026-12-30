/**
 * Shared cryptographic helpers using the standard Web Crypto API.
 * Compatible with both Supabase Edge Functions (Deno) and Node.js 20+.
 *
 * SECURITY:
 * - Never compare HMAC signatures with ===. Always use timingSafeEqualHex.
 * - Never store raw guest access tokens; store only sha256Hex(token).
 */

const encoder = new TextEncoder();

function bytesToHex(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Constant-time comparison of two hex strings (case-insensitive for hex digits).
 * Prevents timing side-channel attacks during signature and token checks.
 */
export function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length === 0 || normA.length !== normB.length) return false;
  if (!/^[0-9a-f]+$/.test(normA) || !/^[0-9a-f]+$/.test(normB)) return false;

  let diff = 0;
  for (let i = 0; i < normA.length; i += 1) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Computes HMAC-SHA256 hex digest using Web Crypto API.
 */
export async function hmacSha256Hex(message, secret) {
  if (!secret || typeof secret !== 'string') {
    throw new Error('HMAC secret is missing');
  }
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return bytesToHex(signature);
}

/**
 * Computes SHA-256 hex digest (used to hash guest order access tokens).
 */
export async function sha256Hex(value) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('Value to hash must be a non-empty string');
  }
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return bytesToHex(digest);
}

/**
 * Generates a cryptographically secure random hex token.
 */
export function generateSecureToken(byteLength = 24) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Verifies Razorpay Standard Checkout payment signature:
 *   HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export async function verifyRazorpayPaymentSignature({
  orderId,
  paymentId,
  signature,
  secret,
}) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  if (typeof orderId !== 'string' || typeof paymentId !== 'string' || typeof signature !== 'string') {
    return false;
  }
  const expected = await hmacSha256Hex(`${orderId}|${paymentId}`, secret);
  return timingSafeEqualHex(expected, signature);
}

/**
 * Verifies Razorpay Webhook signature using the ORIGINAL RAW request body
 * and RAZORPAY_WEBHOOK_SECRET (distinct from RAZORPAY_KEY_SECRET).
 */
export async function verifyRazorpayWebhookSignature({
  rawBody,
  signature,
  webhookSecret,
}) {
  if (typeof rawBody !== 'string' || !signature || !webhookSecret) return false;
  const expected = await hmacSha256Hex(rawBody, webhookSecret);
  return timingSafeEqualHex(expected, signature);
}
