/**
 * Edge Function: razorpay-webhook
 *
 * Idempotent, signature-verified Razorpay webhook handler.
 * Supports:
 *   - payment.authorized
 *   - payment.captured
 *   - payment.failed
 *   - order.paid
 *
 * SECURITY:
 *   - Reads the ORIGINAL RAW request body before JSON parsing.
 *   - Verifies X-Razorpay-Signature using RAZORPAY_WEBHOOK_SECRET
 *     (distinct from RAZORPAY_KEY_SECRET).
 *   - Records every event ID in webhook_events (UNIQUE constraint) to prevent
 *     duplicate fulfilment.
 *   - Uses shouldUpdatePaymentStatus() to handle out-of-order events safely.
 */

import { createServiceClient } from '../_shared/supabase.js';
import { jsonResponse } from '../_shared/http.js';
import { verifyRazorpayWebhookSignature } from '../_shared/crypto.js';
import {
  deriveOrderStatusFromPayment,
  shouldUpdatePaymentStatus,
} from '../_shared/pricing.js';

const SUPPORTED_EVENTS = new Set([
  'payment.authorized',
  'payment.captured',
  'payment.failed',
  'order.paid',
]);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed.' });
  }

  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!webhookSecret) {
    console.error('RAZORPAY_WEBHOOK_SECRET is not configured.');
    return jsonResponse(req, 500, { error: 'Webhook secret not configured.' });
  }

  // 1. Read ORIGINAL raw request body string (critical for HMAC verification)
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';
  const eventIdHeader = req.headers.get('x-razorpay-event-id') || '';

  const isValid = await verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    webhookSecret,
  });

  if (!isValid) {
    console.warn('Rejected webhook with invalid signature.');
    return jsonResponse(req, 400, { error: 'Invalid webhook signature.' });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse(req, 400, { error: 'Invalid JSON webhook payload.' });
  }

  const eventType = String(payload?.event || '');
  const paymentEntity = payload?.payload?.payment?.entity || null;
  const orderEntity = payload?.payload?.order?.entity || null;
  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id || '';
  const razorpayPaymentId = paymentEntity?.id || null;

  // Fallback deterministic event ID if Razorpay header is absent
  const eventId = eventIdHeader || `${eventType}:${razorpayOrderId}:${razorpayPaymentId || 'none'}:${payload?.created_at || ''}`;

  let supabase;
  try {
    supabase = createServiceClient();
  } catch {
    return jsonResponse(req, 500, { error: 'Server configuration error.' });
  }

  // 2. Idempotency check: insert event ID first (UNIQUE constraint stops races)
  const { error: insertEventErr } = await supabase.from('webhook_events').insert({
    razorpay_event_id: eventId,
    event_type: eventType,
    processing_status: 'received',
    payload_summary: {
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      amount: paymentEntity?.amount ?? orderEntity?.amount ?? null,
      currency: paymentEntity?.currency ?? orderEntity?.currency ?? null,
      status: paymentEntity?.status ?? orderEntity?.status ?? null,
    },
  });

  if (insertEventErr) {
    // 23505 = unique_violation -> already received/processed! Return 200 safely.
    if (insertEventErr.code === '23505') {
      return jsonResponse(req, 200, { status: 'duplicate_ignored', eventId });
    }
    console.error('webhook_events insert error:', insertEventErr.message);
    return jsonResponse(req, 500, { error: 'Failed to record webhook event.' });
  }

  // Ignore unsupported events cleanly while keeping audit log
  if (!SUPPORTED_EVENTS.has(eventType)) {
    await supabase
      .from('webhook_events')
      .update({ processing_status: 'ignored', processed_at: new Date().toISOString() })
      .eq('razorpay_event_id', eventId);
    return jsonResponse(req, 200, { status: 'ignored', eventType });
  }

  try {
    if (!razorpayOrderId) {
      throw new Error('Webhook payload missing razorpay_order_id.');
    }

    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('id, order_number, total_amount, currency, payment_status, order_status')
      .eq('razorpay_order_id', razorpayOrderId)
      .maybeSingle();

    if (orderErr || !order) {
      await supabase
        .from('webhook_events')
        .update({
          processing_status: 'ignored',
          error_message: 'No matching order found in database.',
          processed_at: new Date().toISOString(),
        })
        .eq('razorpay_event_id', eventId);
      return jsonResponse(req, 200, { status: 'order_not_found' });
    }

    // Amount & currency verification when provided
    const incomingAmount = paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount;
    const incomingCurrency = paymentEntity?.currency ?? orderEntity?.currency;
    if (incomingAmount != null && Number(incomingAmount) !== order.total_amount) {
      throw new Error(`Amount mismatch: expected ${order.total_amount}, received ${incomingAmount}`);
    }
    if (incomingCurrency && incomingCurrency !== order.currency) {
      throw new Error(`Currency mismatch: expected ${order.currency}, received ${incomingCurrency}`);
    }

    // Map event type to authoritative payment status
    let incomingStatus = 'pending';
    if (eventType === 'payment.authorized') incomingStatus = 'authorized';
    if (eventType === 'payment.captured' || eventType === 'order.paid') incomingStatus = 'captured';
    if (eventType === 'payment.failed') incomingStatus = 'failed';

    // Update payment record idempotently
    const { data: existingPayment } = await supabase
      .from('payments')
      .select('id, payment_status, signature_verified')
      .eq('razorpay_order_id', razorpayOrderId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const effectivePayStatus = existingPayment && !shouldUpdatePaymentStatus(existingPayment.payment_status, incomingStatus)
      ? existingPayment.payment_status
      : incomingStatus;

    const paymentData = {
      razorpay_payment_id: razorpayPaymentId || undefined,
      payment_method: paymentEntity?.method || undefined,
      payment_status: effectivePayStatus,
      signature_verified: true,
      failure_reason: eventType === 'payment.failed' ? (paymentEntity?.error_description || 'Payment failed') : '',
      captured_at: effectivePayStatus === 'captured' ? new Date().toISOString() : undefined,
    };

    if (existingPayment) {
      await supabase.from('payments').update(paymentData).eq('id', existingPayment.id);
    } else {
      await supabase.from('payments').insert({
        order_id: order.id,
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        amount: order.total_amount,
        currency: order.currency,
        payment_method: paymentEntity?.method || '',
        payment_status: effectivePayStatus,
        signature_verified: true,
        captured_at: effectivePayStatus === 'captured' ? new Date().toISOString() : null,
      });
    }

    // Out-of-order safe order update
    const nextOrderPaymentStatus = shouldUpdatePaymentStatus(order.payment_status, incomingStatus)
      ? incomingStatus
      : order.payment_status;
    const nextOrderStatus = deriveOrderStatusFromPayment(order.order_status, nextOrderPaymentStatus);

    if (nextOrderPaymentStatus !== order.payment_status || nextOrderStatus !== order.order_status) {
      await supabase
        .from('orders')
        .update({
          payment_status: nextOrderPaymentStatus,
          order_status: nextOrderStatus,
        })
        .eq('id', order.id);

      if (nextOrderStatus !== order.order_status) {
        await supabase.from('order_status_history').insert({
          order_id: order.id,
          previous_status: order.order_status,
          new_status: nextOrderStatus,
          changed_by_label: 'razorpay_webhook',
          note: `Webhook ${eventType} processed (${eventId}).`,
        });
      }
    }

    await supabase
      .from('webhook_events')
      .update({ processing_status: 'processed', processed_at: new Date().toISOString() })
      .eq('razorpay_event_id', eventId);

    return jsonResponse(req, 200, { status: 'processed', eventId, eventType });
  } catch (err) {
    console.error('razorpay-webhook processing error:', err?.message);
    await supabase
      .from('webhook_events')
      .update({
        processing_status: 'failed',
        error_message: err?.message || 'Processing error',
        processed_at: new Date().toISOString(),
      })
      .eq('razorpay_event_id', eventId);

    return jsonResponse(req, 500, { error: 'Webhook processing failed.' });
  }
});
