/**
 * Security, Razorpay Signature Verification, Pricing Integrity & Webhook State
 * Machine Test Suite.
 *
 * Directly imports the pure JS helpers used by the Supabase Edge Functions:
 *   - supabase/functions/_shared/crypto.js
 *   - supabase/functions/_shared/pricing.js
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateSecureToken,
  hmacSha256Hex,
  sha256Hex,
  timingSafeEqualHex,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../supabase/functions/_shared/crypto.js';

import {
  calculateAuthoritativeTotals,
  deriveOrderStatusFromPayment,
  isValidIndianPhone,
  isValidIndianPincode,
  sanitizeCustomizationData,
  shouldUpdatePaymentStatus,
  validateCustomerCheckout,
  validateUploadMetadata,
} from '../supabase/functions/_shared/pricing.js';

const TEST_KEY_SECRET = 'test_rzp_key_secret_not_real';
const TEST_WEBHOOK_SECRET = 'test_whsec_distinct_secret';

test('HMAC-SHA256 payment signature accepts authentic Razorpay signature', async () => {
  const orderId = 'order_Test1234567890';
  const paymentId = 'pay_Test0987654321';
  const validSig = await hmacSha256Hex(`${orderId}|${paymentId}`, TEST_KEY_SECRET);

  const ok = await verifyRazorpayPaymentSignature({
    orderId,
    paymentId,
    signature: validSig,
    secret: TEST_KEY_SECRET,
  });
  assert.equal(ok, true);
});

test('HMAC-SHA256 payment signature rejects tampered signature, wrong order ID, or wrong secret', async () => {
  const orderId = 'order_Test1234567890';
  const paymentId = 'pay_Test0987654321';
  const validSig = await hmacSha256Hex(`${orderId}|${paymentId}`, TEST_KEY_SECRET);

  // Tampered last hex digit
  const tamperedSig = validSig.slice(0, -1) + (validSig.endsWith('0') ? '1' : '0');
  assert.equal(
    await verifyRazorpayPaymentSignature({ orderId, paymentId, signature: tamperedSig, secret: TEST_KEY_SECRET }),
    false
  );

  // Payment ID belonging to a different order
  assert.equal(
    await verifyRazorpayPaymentSignature({
      orderId: 'order_OtherOrder999',
      paymentId,
      signature: validSig,
      secret: TEST_KEY_SECRET,
    }),
    false
  );

  // Using webhook secret instead of API key secret must fail
  assert.equal(
    await verifyRazorpayPaymentSignature({ orderId, paymentId, signature: validSig, secret: TEST_WEBHOOK_SECRET }),
    false
  );

  // Missing / malformed inputs
  assert.equal(
    await verifyRazorpayPaymentSignature({ orderId: '', paymentId, signature: validSig, secret: TEST_KEY_SECRET }),
    false
  );
  assert.equal(
    await verifyRazorpayPaymentSignature({ orderId, paymentId, signature: 'not-hex!!!', secret: TEST_KEY_SECRET }),
    false
  );
});

test('Webhook signature verification validates raw body using distinct webhook secret', async () => {
  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 59900, currency: 'INR' } } },
  });
  const validSig = await hmacSha256Hex(rawBody, TEST_WEBHOOK_SECRET);

  assert.equal(
    await verifyRazorpayWebhookSignature({ rawBody, signature: validSig, webhookSecret: TEST_WEBHOOK_SECRET }),
    true
  );

  // Even a single whitespace change in raw body invalidates HMAC
  assert.equal(
    await verifyRazorpayWebhookSignature({ rawBody: `${rawBody} `, signature: validSig, webhookSecret: TEST_WEBHOOK_SECRET }),
    false
  );

  // API key secret must NOT validate webhook signature
  assert.equal(
    await verifyRazorpayWebhookSignature({ rawBody, signature: validSig, webhookSecret: TEST_KEY_SECRET }),
    false
  );
});

test('Constant-time hex comparison and SHA-256 guest access token hashing', async () => {
  const token = generateSecureToken(24);
  assert.equal(token.length, 48);

  const hashA = await sha256Hex(token);
  const hashB = await sha256Hex(token);
  const wrongHash = await sha256Hex(generateSecureToken(24));

  assert.equal(timingSafeEqualHex(hashA, hashB), true);
  assert.equal(timingSafeEqualHex(hashA, wrongHash), false);
  assert.equal(timingSafeEqualHex(hashA, hashA.slice(0, 10)), false);
});

test('Authoritative pricing ignores arbitrary client prices and calculates integer paise', () => {
  const settings = {
    min_order_amount: 19900,
    flat_shipping_amount: 9900,
    free_shipping_threshold: 149900,
  };

  // Below free shipping threshold: ₹399 × 2 = ₹798 + ₹99 shipping = ₹897 (89700 paise)
  const below = calculateAuthoritativeTotals(
    [{ unitPrice: 39900, quantity: 2, clientTamperedPrice: 100 }],
    settings
  );
  assert.deepEqual(below, {
    subtotal: 79800,
    shippingAmount: 9900,
    discountAmount: 0,
    totalAmount: 89700,
    currency: 'INR',
  });

  // Meets free shipping threshold: ₹799 × 2 = ₹1598 + ₹0 shipping
  const free = calculateAuthoritativeTotals([{ unitPrice: 79900, quantity: 2 }], settings);
  assert.equal(free.shippingAmount, 0);
  assert.equal(free.totalAmount, 159800);

  // Rejects below minimum order amount
  assert.throws(() => calculateAuthoritativeTotals([{ unitPrice: 10000, quantity: 1 }], settings));
});

test('Out-of-order webhook & payment status transitions cannot downgrade captured/refunded payments', () => {
  assert.equal(shouldUpdatePaymentStatus('created', 'authorized'), true);
  assert.equal(shouldUpdatePaymentStatus('authorized', 'captured'), true);
  assert.equal(shouldUpdatePaymentStatus('failed', 'captured'), true);

  // Delayed/stale events must NEVER downgrade captured or refunded
  assert.equal(shouldUpdatePaymentStatus('captured', 'authorized'), false);
  assert.equal(shouldUpdatePaymentStatus('captured', 'failed'), false);
  assert.equal(shouldUpdatePaymentStatus('captured', 'pending'), false);
  assert.equal(shouldUpdatePaymentStatus('partially_refunded', 'captured'), false);
  assert.equal(shouldUpdatePaymentStatus('partially_refunded', 'refunded'), true);
  assert.equal(shouldUpdatePaymentStatus('refunded', 'captured'), false);

  // Order fulfilment progression must never revert once customization/shipping started
  assert.equal(deriveOrderStatusFromPayment('pending_payment', 'captured'), 'confirmed');
  assert.equal(deriveOrderStatusFromPayment('customization_in_progress', 'captured'), 'customization_in_progress');
  assert.equal(deriveOrderStatusFromPayment('shipped', 'captured'), 'shipped');
  assert.equal(deriveOrderStatusFromPayment('confirmed', 'refunded'), 'refunded');
});

test('Checkout validates Tamil Nadu delivery state, 6-digit PIN code, and Indian mobile number', () => {
  const settings = { delivery_states: ['Tamil Nadu'], delivery_enabled: true };

  assert.equal(isValidIndianPhone('9876543210'), true);
  assert.equal(isValidIndianPhone('+91 98765 43210'), true);
  assert.equal(isValidIndianPhone('12345'), false);

  assert.equal(isValidIndianPincode('638056'), true);
  assert.equal(isValidIndianPincode('012345'), false);
  assert.equal(isValidIndianPincode('63805'), false);

  const valid = validateCustomerCheckout(
    {
      fullName: 'Ananya Karthik',
      email: 'ananya@example.com',
      phone: '9876543210',
      addressLine1: '12 R.S. Road',
      city: 'Vijayamangalam',
      district: 'Erode',
      state: 'Tamil Nadu',
      pincode: '638056',
    },
    settings
  );
  assert.equal(valid.valid, true);

  const wrongState = validateCustomerCheckout(
    {
      fullName: 'Ananya Karthik',
      email: 'ananya@example.com',
      phone: '9876543210',
      addressLine1: '12 Main Road',
      city: 'Bengaluru',
      district: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
    },
    settings
  );
  assert.equal(wrongState.valid, false);
});

test('Upload validation rejects disallowed MIME types and oversized images', () => {
  assert.equal(
    validateUploadMetadata({ mimeType: 'image/jpeg', fileSize: 1024 * 1024, fileName: 'photo.jpg' }).valid,
    true
  );
  assert.equal(
    validateUploadMetadata({ mimeType: 'image/svg+xml', fileSize: 2048, fileName: 'bad.svg' }).valid,
    false
  );
  assert.equal(
    validateUploadMetadata({ mimeType: 'image/png', fileSize: 12 * 1024 * 1024, fileName: 'huge.png' }).valid,
    false
  );
});

test('Customization sanitizer strips unexpected keys and bounds lengths', () => {
  const clean = sanitizeCustomizationData({
    name: '  Aarav  ',
    message: 'Happy Birthday!',
    evilKey: 'should be removed',
    notes: 'x'.repeat(500),
  });
  assert.equal(clean.name, 'Aarav');
  assert.equal(clean.evilKey, undefined);
  assert.equal(clean.notes.length, 350);
});
