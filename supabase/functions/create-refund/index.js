/**
 * Edge Function: create-refund (ADMIN ONLY)
 *
 * Initiates a full or partial refund via Razorpay Refunds API,
 * prevents over-refunding, logs the refund in PostgreSQL, and updates
 * payment & order statuses accurately.
 */

import { createServiceClient } from '../_shared/supabase.js';
import {
  getRazorpayAuthConfig,
  handleCorsPreflight,
  jsonResponse,
  requireAdminUser,
} from '../_shared/http.js';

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

  const adminCheck = await requireAdminUser(req, supabase);
  if (!adminCheck.ok) {
    return jsonResponse(req, adminCheck.status, { error: adminCheck.error });
  }

  try {
    const body = await req.json();
    const paymentId = typeof body?.paymentId === 'string' ? body.paymentId.trim() : '';
    const requestedAmount = body?.amount != null ? Number(body.amount) : null; // integer paise
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 250) : 'Admin initiated refund';

    if (!paymentId) {
      return jsonResponse(req, 400, { error: 'paymentId is required.' });
    }

    const { data: payment, error: payErr } = await supabase
      .from('payments')
      .select('id, order_id, razorpay_payment_id, amount, currency, payment_status')
      .eq('id', paymentId)
      .maybeSingle();

    if (payErr || !payment) {
      return jsonResponse(req, 404, { error: 'Payment record not found.' });
    }

    if (!payment.razorpay_payment_id) {
      return jsonResponse(req, 400, { error: 'No Razorpay payment ID is associated with this record.' });
    }

    if (!['captured', 'partially_refunded'].includes(payment.payment_status)) {
      return jsonResponse(req, 400, {
        error: `Cannot refund a payment with status "${payment.payment_status}". Only captured or partially refunded payments are eligible.`,
      });
    }

    // Calculate already refunded amount to prevent over-refunding
    const { data: existingRefunds } = await supabase
      .from('refunds')
      .select('amount, refund_status')
      .eq('payment_id', payment.id)
      .in('refund_status', ['pending', 'processed']);

    const refundedSoFar = (existingRefunds || []).reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const remainingRefundable = payment.amount - refundedSoFar;

    if (remainingRefundable <= 0) {
      return jsonResponse(req, 400, { error: 'This payment has already been fully refunded.' });
    }

    const refundAmount = requestedAmount === null ? remainingRefundable : requestedAmount;
    if (!Number.isInteger(refundAmount) || refundAmount <= 0 || refundAmount > remainingRefundable) {
      return jsonResponse(req, 400, {
        error: `Refund amount must be between ₹0.01 and ₹${(remainingRefundable / 100).toFixed(2)}.`,
      });
    }

    const { authHeader } = getRazorpayAuthConfig();
    const rpRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(payment.razorpay_payment_id)}/refund`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: refundAmount,
          speed: 'normal',
          notes: { reason, initiated_by: adminCheck.user.email },
        }),
      }
    );

    if (!rpRes.ok) {
      const rpErr = await rpRes.text();
      console.error('Razorpay refund error:', rpRes.status, rpErr.slice(0, 300));
      return jsonResponse(req, 502, { error: 'Razorpay rejected the refund request. Please check the payment status in Razorpay Dashboard.' });
    }

    const rpRefund = await rpRes.json();
    const refundStatus = rpRefund.status === 'processed' ? 'processed' : rpRefund.status === 'failed' ? 'failed' : 'pending';

    const { data: refundRow, error: refErr } = await supabase
      .from('refunds')
      .insert({
        payment_id: payment.id,
        order_id: payment.order_id,
        razorpay_refund_id: rpRefund.id,
        amount: refundAmount,
        reason,
        refund_status: refundStatus,
        initiated_by: adminCheck.user.id,
      })
      .select('*')
      .single();

    if (refErr) {
      console.error('Failed to persist refund:', refErr.message);
      return jsonResponse(req, 500, { error: 'Refund initiated on Razorpay, but failed to log locally.' });
    }

    const isFullRefund = refundedSoFar + refundAmount >= payment.amount;
    const nextPaymentStatus = isFullRefund ? 'refunded' : 'partially_refunded';

    await supabase
      .from('payments')
      .update({ payment_status: nextPaymentStatus })
      .eq('id', payment.id);

    const { data: order } = await supabase
      .from('orders')
      .select('id, order_status')
      .eq('id', payment.order_id)
      .single();

    const nextOrderStatus = isFullRefund ? 'refunded' : order.order_status;
    await supabase
      .from('orders')
      .update({
        payment_status: nextPaymentStatus,
        order_status: nextOrderStatus,
      })
      .eq('id', payment.order_id);

    await supabase.from('order_status_history').insert({
      order_id: payment.order_id,
      previous_status: order.order_status,
      new_status: nextOrderStatus,
      changed_by: adminCheck.user.id,
      changed_by_label: `admin (${adminCheck.user.email})`,
      note: `${isFullRefund ? 'Full' : 'Partial'} refund of ₹${(refundAmount / 100).toFixed(2)} (${rpRefund.id}). Reason: ${reason}`,
    });

    return jsonResponse(req, 200, {
      refund: refundRow,
      paymentStatus: nextPaymentStatus,
      orderStatus: nextOrderStatus,
    });
  } catch (err) {
    console.error('create-refund error:', err?.message);
    return jsonResponse(req, 500, { error: 'Unexpected error while processing refund.' });
  }
});
