/**
 * Edge Function: track-order
 *
 * Secure order tracking lookup supporting:
 *   1. Authenticated order owner (user_id === auth.uid()).
 *   2. Authorized admin.
 *   3. Guest with a valid cryptographically secure tracking token
 *      (verified against stored SHA-256 hash in constant time).
 *   4. Guest lookup fallback ONLY when BOTH exact order_number AND exact
 *      customer_email match — returns sanitized status timeline (masks full address).
 */

import { createServiceClient } from '../_shared/supabase.js';
import {
  getOptionalUser,
  handleCorsPreflight,
  jsonResponse,
} from '../_shared/http.js';
import { sha256Hex, timingSafeEqualHex } from '../_shared/crypto.js';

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
    const orderNumber = typeof body?.orderNumber === 'string' ? body.orderNumber.trim().toUpperCase() : '';
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!orderNumber) {
      return jsonResponse(req, 400, { error: 'Order number is required.' });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select('id, order_number, user_id, customer_name, customer_email, shipping_address, subtotal, shipping_amount, discount_amount, total_amount, currency, payment_status, order_status, guest_access_token_hash, created_at, updated_at')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (error || !order) {
      return jsonResponse(req, 404, { error: 'No order matched the details provided.' });
    }

    const user = await getOptionalUser(req, supabase);
    let authorized = false;
    let isFullAccess = false;

    if (user && order.user_id === user.id) {
      authorized = true;
      isFullAccess = true;
    }

    if (!authorized && user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', user.id)
        .maybeSingle();
      if (profile?.role === 'admin' && profile?.is_active) {
        authorized = true;
        isFullAccess = true;
      }
    }

    if (!authorized && token && order.guest_access_token_hash) {
      const tokenHash = await sha256Hex(token);
      if (timingSafeEqualHex(tokenHash, order.guest_access_token_hash)) {
        authorized = true;
        isFullAccess = true;
      }
    }

    if (!authorized && email && order.customer_email.toLowerCase() === email) {
      authorized = true;
      isFullAccess = false; // Masked address view
    }

    if (!authorized) {
      return jsonResponse(req, 404, { error: 'No order matched the details provided.' });
    }

    const [{ data: items }, { data: history }] = await Promise.all([
      supabase
        .from('order_items')
        .select('id, product_name_snapshot, product_image_snapshot, variant_snapshot, quantity, unit_price, customization_data, subtotal')
        .eq('order_id', order.id),
      supabase
        .from('order_status_history')
        .select('id, previous_status, new_status, note, created_at')
        .eq('order_id', order.id)
        .order('created_at', { ascending: true }),
    ]);

    return jsonResponse(req, 200, {
      order: {
        id: order.id,
        order_number: order.order_number,
        customer_name: order.customer_name,
        shipping_city: order.shipping_address?.city || '',
        shipping_district: order.shipping_address?.district || '',
        shipping_state: order.shipping_address?.state || '',
        shipping_address: isFullAccess ? order.shipping_address : null,
        subtotal: order.subtotal,
        shipping_amount: order.shipping_amount,
        discount_amount: order.discount_amount,
        total_amount: order.total_amount,
        currency: order.currency,
        payment_status: order.payment_status,
        order_status: order.order_status,
        created_at: order.created_at,
        updated_at: order.updated_at,
      },
      items: items || [],
      history: history || [],
    });
  } catch (err) {
    console.error('track-order error:', err?.message);
    return jsonResponse(req, 500, { error: 'Unable to look up order status.' });
  }
});
