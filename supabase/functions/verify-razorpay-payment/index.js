/**
 * Edge Function: verify-razorpay-payment
 *
 * Security-critical payment verification:
 *  1. Validates required Razorpay callback parameters.
 *  2. Looks up the authoritative order in Supabase by razorpay_order_id.
 *  3. Verifies HMAC_SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)
 *     using constant-time comparison.
 *  4. Fetches the authoritative payment object directly from Razorpay API to verify:
 *       - payment.order_id matches order.razorpay_order_id
 *       - payment.amount matches order.total_amount (in paise)
 *       - payment.currency === 'INR'
 *       - actual payment status (captured vs authorized vs failed)
 *  5. Updates payments & orders idempotently (safe on duplicate calls).
 *  6. Never trusts frontend-supplied amount or status flags.
 */

import { createServiceClient } from '../_shared/supabase.js';
import {
  getRazorpayAuthConfig,
  handleCorsPreflight,
  jsonResponse,
} from '../_shared/http.js';
import { verifyRazorpayPaymentSignature } from '../_shared/crypto.js';
import {
  deriveOrderStatusFromPayment,
  shouldUpdatePaymentStatus,
} from '../_shared/pricing.js';

Deno.serve(async (req) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed.' });
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch {
    return jsonResponse(req, 500, { error: 'Server configuration error.' });
  }

  try {
    const body = await req.json();
    const razorpayOrderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const razorpayPaymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const razorpaySignature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return jsonResponse(req, 400, {
        verified: false,
        error: 'Missing required Razorpay payment verification parameters.',
      });
    }

    // 1. Fetch authoritative DB order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('id, order_number, total_amount, currency, payment_status, order_status, razorpay_order_id')
      .eq('razorpay_order_id', razorpayOrderId)
      .maybeSingle();

    if (orderErr || !order) {
      return jsonResponse(req, 404, {
        verified: false,
        error: 'Order not found for the supplied Razorpay order ID.',
      });
    }

    // 2. Cryptographic HMAC-SHA256 signature verification
    const { keySecret, authHeader } = getRazorpayAuthConfig();
    const signatureValid = await verifyRazorpayPaymentSignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
      secret: keySecret,
    });

    if (!signatureValid) {
      console.warn('Rejected invalid Razorpay signature for order:', order.order_number);
      return jsonResponse(req, 400, {
        verified: false,
        error: 'Payment signature verification failed. Payment was NOT confirmed.',
      });
    }

    // 3. Server-to-server verification against Razorpay Payments API
    const rpRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}`, {
      method: 'GET',
      headers: { Authorization: authHeader },
    });

    if (!rpRes.ok) {
      console.error('Failed to fetch payment from Razorpay API:', rpRes.status);
      return jsonResponse(req, 502, {
        verified: false,
        error: 'Signature matched, but payment status could not be confirmed with Razorpay right now. If debited, your order will auto-update via webhook.',
      });
    }

    const rpPayment = await rpRes.json();

    // Confirm payment belongs to this exact Razorpay order, amount, and currency
    if (rpPayment.order_id !== order.razorpay_order_id) {
      return jsonResponse(req, 400, {
        verified: false,
        error: 'Payment ID does not belong to this order.',
      });
    }

    if (rpPayment.amount !== order.total_amount || rpPayment.currency !== order.currency) {
      return jsonResponse(req, 400, {
        verified: false,
        error: 'Payment amount or currency mismatch detected.',
      });
    }

    const verifiedStatus = ['captured', 'authorized', 'failed', 'refunded'].includes(rpPayment.status)
      ? rpPayment.status
      : 'pending';

    // 4. Upsert/update payment record idempotently
    const { data: existingPayment } = await supabase
      .from('payments')
      .select('id, payment_status')
      .eq('razorpay_order_id', razorpayOrderId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const effectivePaymentStatus = existingPayment && !shouldUpdatePaymentStatus(existingPayment.payment_status, verifiedStatus)
      ? existingPayment.payment_status
      : verifiedStatus;

    const paymentPatch = {
      razorpay_payment_id: razorpayPaymentId,
      amount: rpPayment.amount,
      currency: rpPayment.currency,
      payment_method: rpPayment.method || '',
      payment_status: effectivePaymentStatus,
      signature_verified: true,
      failure_reason: rpPayment.error_description || '',
      captured_at: effectivePaymentStatus === 'captured' ? new Date().toISOString() : null,
      raw_meta: {
        bank: rpPayment.bank || null,
        wallet: rpPayment.wallet || null,
        vpa: rpPayment.vpa || null,
        email: rpPayment.email || null,
        razorpay_status: rpPayment.status,
      },
    };

    if (existingPayment) {
      await supabase.from('payments').update(paymentPatch).eq('id', existingPayment.id);
    } else {
      await supabase.from('payments').insert({
        order_id: order.id,
        razorpay_order_id: razorpayOrderId,
        ...paymentPatch,
      });
    }

    // 5. Update order statuses (separate payment_status & order_status)
    const nextPaymentStatus = shouldUpdatePaymentStatus(order.payment_status, verifiedStatus)
      ? verifiedStatus
      : order.payment_status;

    const nextOrderStatus = deriveOrderStatusFromPayment(order.order_status, nextPaymentStatus);

    if (nextPaymentStatus !== order.payment_status || nextOrderStatus !== order.order_status) {
      await supabase
        .from('orders')
        .update({
          payment_status: nextPaymentStatus,
          order_status: nextOrderStatus,
        })
        .eq('id', order.id);

      if (nextOrderStatus !== order.order_status) {
        await supabase.from('order_status_history').insert({
          order_id: order.id,
          previous_status: order.order_status,
          new_status: nextOrderStatus,
          changed_by_label: 'razorpay_verification',
          note: `Payment ${nextPaymentStatus} verified via HMAC-SHA256 (${razorpayPaymentId}).`,
        });
      }
    }

    return jsonResponse(req, 200, {
      verified: true,
      orderId: order.id,
      orderNumber: order.order_number,
      paymentStatus: nextPaymentStatus,
      orderStatus: nextOrderStatus,
      razorpayPaymentId,
      isCaptured: nextPaymentStatus === 'captured',
    });
  } catch (err) {
    console.error('verify-razorpay-payment error:', err?.message);
    return jsonResponse(req, 500, {
      verified: false,
      error: 'Unexpected error during payment verification.',
    });
  }
});
