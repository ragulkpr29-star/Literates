/**
 * Edge Function: create-razorpay-order
 *
 * Responsibilities:
 *  1. Validate customer delivery information and Tamil Nadu eligibility.
 *  2. Fetch authoritative product & variant prices directly from Supabase DB.
 *     (NEVER trusts prices, totals, or discounts supplied by the frontend.)
 *  3. Validate stock availability.
 *  4. Calculate subtotal, shipping, and total in INTEGER PAISE.
 *  5. Generate a cryptographically secure guest access token (hash stored only in DB).
 *  6. Create a pending order + immutable order_items snapshots + initial payment row.
 *  7. Call Razorpay Orders API using server-side RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET.
 *  8. Return ONLY public checkout details (key_id, razorpay_order_id, amount, order_number, guest_token).
 */

import { createServiceClient } from '../_shared/supabase.js';
import {
  getOptionalUser,
  getRazorpayAuthConfig,
  handleCorsPreflight,
  jsonResponse,
} from '../_shared/http.js';
import { generateSecureToken, sha256Hex } from '../_shared/crypto.js';
import {
  calculateAuthoritativeTotals,
  sanitizeCustomizationData,
  validateCustomerCheckout,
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
    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const customer = body?.customer;

    if (rawItems.length === 0 || rawItems.length > 30) {
      return jsonResponse(req, 400, { error: 'Please include between 1 and 30 items in your cart.' });
    }

    // 1. Load authoritative store settings
    const { data: settings, error: settingsErr } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .single();

    if (settingsErr || !settings) {
      return jsonResponse(req, 500, { error: 'Unable to load store shipping configuration.' });
    }

    // 2. Validate customer & delivery address
    const customerCheck = validateCustomerCheckout(customer, settings);
    if (!customerCheck.valid) {
      return jsonResponse(req, 400, {
        error: customerCheck.errors[0],
        details: customerCheck.errors,
      });
    }

    // 3. Resolve optional authenticated user
    const user = await getOptionalUser(req, supabase);

    // 4. Fetch authoritative products & variants from DB
    const productIds = [...new Set(rawItems.map((item) => item?.productId).filter(Boolean))];
    if (productIds.length === 0) {
      return jsonResponse(req, 400, { error: 'Invalid product references.' });
    }

    const { data: products, error: prodErr } = await supabase
      .from('products')
      .select('id, name, base_price, discounted_price, images, is_active, stock_quantity, customization_schema')
      .in('id', productIds);

    if (prodErr || !products) {
      return jsonResponse(req, 500, { error: 'Unable to verify product catalogue.' });
    }

    const productMap = new Map(products.map((p) => [p.id, p]));

    const variantIds = [...new Set(rawItems.map((item) => item?.variantId).filter(Boolean))];
    let variantMap = new Map();
    if (variantIds.length > 0) {
      const { data: variants, error: varErr } = await supabase
        .from('product_variants')
        .select('id, product_id, variant_name, size, material, price, discounted_price, stock_quantity, is_active')
        .in('id', variantIds);

      if (varErr) {
        return jsonResponse(req, 500, { error: 'Unable to verify product variations.' });
      }
      variantMap = new Map((variants || []).map((v) => [v.id, v]));
    }

    // 5. Build authoritative line items (NEVER trust client price/unitPrice/subtotal)
    const resolvedItems = [];
    for (const rawItem of rawItems) {
      const productId = rawItem?.productId;
      const variantId = rawItem?.variantId || null;
      const quantity = Number(rawItem?.quantity);

      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        return jsonResponse(req, 400, { error: 'Item quantity must be between 1 and 50.' });
      }

      const product = productMap.get(productId);
      if (!product || !product.is_active) {
        return jsonResponse(req, 400, { error: 'One or more products are no longer available.' });
      }

      let unitPrice = product.discounted_price ?? product.base_price;
      let variantSnapshot = null;

      if (variantId) {
        const variant = variantMap.get(variantId);
        if (!variant || !variant.is_active || variant.product_id !== product.id) {
          return jsonResponse(req, 400, { error: `Invalid variation selected for ${product.name}.` });
        }
        if (variant.stock_quantity < quantity) {
          return jsonResponse(req, 400, {
            error: `Insufficient stock for ${product.name} (${variant.variant_name}).`,
          });
        }
        unitPrice = variant.discounted_price ?? variant.price;
        variantSnapshot = {
          id: variant.id,
          variant_name: variant.variant_name,
          size: variant.size,
          material: variant.material,
          price: unitPrice,
        };
      } else if (product.stock_quantity < quantity) {
        return jsonResponse(req, 400, { error: `Insufficient stock for ${product.name}.` });
      }

      const customizationData = sanitizeCustomizationData(rawItem?.customizationData);
      const imageRef = typeof rawItem?.uploadedImageReference === 'string'
        && rawItem.uploadedImageReference.length <= 300
        && !rawItem.uploadedImageReference.includes('..')
        && /^([a-f0-9-]+|guest)\/[a-zA-Z0-9._-]+$/.test(rawItem.uploadedImageReference)
        ? rawItem.uploadedImageReference
        : null;

      // Enforce required customization fields from DB schema
      const schema = product.customization_schema || {};
      if (schema.photo?.enabled && schema.photo?.required && !imageRef) {
        return jsonResponse(req, 400, {
          error: `Please upload a photo for "${product.name}".`,
        });
      }
      if (schema.name?.enabled && schema.name?.required && !customizationData.name) {
        return jsonResponse(req, 400, {
          error: `Please enter the required name/text for "${product.name}".`,
        });
      }
      if (schema.message?.enabled && schema.message?.required && !customizationData.message) {
        return jsonResponse(req, 400, {
          error: `Please enter the required message for "${product.name}".`,
        });
      }

      const primaryImage = Array.isArray(product.images) && product.images.length > 0
        ? String(product.images[0])
        : '';

      resolvedItems.push({
        productId: product.id,
        variantId,
        productName: product.name,
        productImage: primaryImage,
        variantSnapshot,
        quantity,
        unitPrice,
        subtotal: unitPrice * quantity,
        customizationData,
        imageRef,
      });
    }

    // 6. Compute authoritative INR paise totals
    let totals;
    try {
      totals = calculateAuthoritativeTotals(resolvedItems, settings);
    } catch (calcErr) {
      return jsonResponse(req, 400, { error: calcErr.message });
    }

    if (totals.totalAmount < 100) {
      return jsonResponse(req, 400, { error: 'Payable amount must be at least ₹1.00.' });
    }

    // 7. Create Razorpay Order first using server credentials
    const { keyId, authHeader } = getRazorpayAuthConfig();
    const receipt = `lit_${Date.now()}_${generateSecureToken(4)}`;

    const rpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: totals.totalAmount, // integer paise
        currency: 'INR',
        receipt,
        notes: {
          business: 'LITERATES – Art Emporium',
          customer_email: customerCheck.sanitized.email,
        },
      }),
    });

    if (!rpResponse.ok) {
      const rpErrText = await rpResponse.text();
      console.error('Razorpay order creation failed:', rpResponse.status, rpErrText.slice(0, 300));
      return jsonResponse(req, 502, {
        error: 'Unable to initialize payment gateway. Please try again shortly.',
      });
    }

    const rpOrder = await rpResponse.json();
    if (!rpOrder?.id || rpOrder.amount !== totals.totalAmount || rpOrder.currency !== 'INR') {
      return jsonResponse(req, 502, { error: 'Payment gateway returned an unexpected order response.' });
    }

    // 8. Generate guest access token (raw returned once to customer, SHA-256 hash saved in DB)
    const guestToken = generateSecureToken(24);
    const guestTokenHash = await sha256Hex(guestToken);

    // 9. Persist order in PostgreSQL
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert({
        user_id: user?.id || null,
        customer_name: customerCheck.sanitized.fullName,
        customer_email: customerCheck.sanitized.email,
        customer_phone: customerCheck.sanitized.phone,
        shipping_address: customerCheck.sanitized.shippingAddress,
        delivery_instructions: customerCheck.sanitized.deliveryInstructions,
        subtotal: totals.subtotal,
        shipping_amount: totals.shippingAmount,
        discount_amount: totals.discountAmount,
        total_amount: totals.totalAmount,
        currency: 'INR',
        payment_status: 'created',
        order_status: 'pending_payment',
        razorpay_order_id: rpOrder.id,
        razorpay_receipt: receipt,
        guest_access_token_hash: guestTokenHash,
      })
      .select('id, order_number, total_amount, subtotal, shipping_amount, currency, razorpay_order_id')
      .single();

    if (orderErr || !order) {
      console.error('Order insert error:', orderErr?.message);
      return jsonResponse(req, 500, { error: 'Failed to create order record.' });
    }

    // 10. Persist immutable order_items snapshots
    const itemRows = resolvedItems.map((item) => ({
      order_id: order.id,
      product_id: item.productId,
      variant_id: item.variantId,
      product_name_snapshot: item.productName,
      product_image_snapshot: item.productImage,
      variant_snapshot: item.variantSnapshot,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      customization_data: item.customizationData,
      image_reference: item.imageRef,
      subtotal: item.subtotal,
    }));

    const { error: itemsErr } = await supabase.from('order_items').insert(itemRows);
    if (itemsErr) {
      console.error('Order items insert error:', itemsErr.message);
      return jsonResponse(req, 500, { error: 'Failed to save order items.' });
    }

    // 11. Create initial payment row & status history entry
    await supabase.from('payments').insert({
      order_id: order.id,
      razorpay_order_id: rpOrder.id,
      amount: order.total_amount,
      currency: 'INR',
      payment_status: 'created',
      signature_verified: false,
    });

    await supabase.from('order_status_history').insert({
      order_id: order.id,
      previous_status: null,
      new_status: 'pending_payment',
      changed_by: user?.id || null,
      changed_by_label: user ? 'customer' : 'guest',
      note: 'Order created and awaiting Razorpay payment confirmation.',
    });

    return jsonResponse(req, 201, {
      orderId: order.id,
      orderNumber: order.order_number,
      razorpayOrderId: rpOrder.id,
      razorpayKeyId: keyId, // Public Key ID only (never Key Secret!)
      amount: order.total_amount,
      subtotal: order.subtotal,
      shippingAmount: order.shipping_amount,
      currency: 'INR',
      guestAccessToken: guestToken,
    });
  } catch (err) {
    console.error('create-razorpay-order unexpected error:', err?.message);
    return jsonResponse(req, 500, { error: 'An unexpected error occurred while creating your order.' });
  }
});
