import { isSupabaseConfigured, supabase } from '../lib/supabase';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let razorpayLoadPromise = null;

/**
 * Dynamically loads the official Razorpay Standard Checkout SDK once.
 */
export function loadRazorpayCheckoutScript() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  if (razorpayLoadPromise) return razorpayLoadPromise;

  razorpayLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayLoadPromise;
}

/**
 * Calls the `create-razorpay-order` Edge Function.
 * Frontend sends ONLY productId, variantId, quantity, customizationData, uploadedImageReference, and customer details.
 * Prices, shipping, and total payable amount are ALWAYS calculated on the server.
 */
export async function createRazorpayOrder({ items, customer }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Real checkout requires Supabase Edge Functions and Razorpay Test Mode credentials to be configured. Payments are never simulated on the frontend.'
    );
  }

  const sanitizedItems = items.map((item) => ({
    productId: item.productId,
    variantId: item.variantId || null,
    quantity: item.quantity,
    customizationData: item.customizationData || {},
    uploadedImageReference: item.uploadedImageReference || null,
  }));

  const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
    body: { items: sanitizedItems, customer },
  });

  if (error) {
    let msg = error.message || 'Unable to create order.';
    try {
      const parsed = await error.context?.json?.();
      if (parsed?.error) msg = parsed.error;
    } catch {
      // keep default error message
    }
    throw new Error(msg);
  }

  if (!data?.razorpayOrderId || !data?.razorpayKeyId) {
    throw new Error(data?.error || 'Payment gateway initialization returned incomplete data.');
  }

  return data;
}

/**
 * Calls the `verify-razorpay-payment` Edge Function to perform HMAC-SHA256
 * verification and authoritative Razorpay Payments API reconciliation.
 */
export async function verifyRazorpayPayment({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is required to verify Razorpay payments.');
  }

  const { data, error } = await supabase.functions.invoke('verify-razorpay-payment', {
    body: {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    },
  });

  if (error) {
    let msg = error.message || 'Payment verification failed.';
    try {
      const parsed = await error.context?.json?.();
      if (parsed?.error) msg = parsed.error;
    } catch {
      // keep default error message
    }
    throw new Error(msg);
  }

  return data;
}

/**
 * Opens Razorpay Standard Checkout modal and returns outcome through callbacks.
 * IMPORTANT: A successful checkout callback is NEVER treated as final proof of
 * payment; the caller MUST invoke verifyRazorpayPayment() next.
 */
export function openRazorpayCheckout({
  orderData,
  customer,
  onSuccess,
  onFailure,
  onDismiss,
}) {
  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK is not loaded.');
  }

  const options = {
    key: orderData.razorpayKeyId,
    amount: orderData.amount, // integer paise from server
    currency: orderData.currency || 'INR',
    name: 'LITERATES',
    description: `Order ${orderData.orderNumber} – Customized Gifts`,
    order_id: orderData.razorpayOrderId,
    prefill: {
      name: customer.fullName,
      email: customer.email,
      contact: customer.phone,
    },
    notes: {
      order_number: orderData.orderNumber,
    },
    theme: {
      color: '#D94683',
    },
    handler(response) {
      onSuccess?.(response);
    },
    modal: {
      ondismiss() {
        onDismiss?.();
      },
      confirm_close: true,
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', (response) => {
    onFailure?.(response?.error || { description: 'Payment failed. Please try again.' });
  });
  rzp.open();
  return rzp;
}

/**
 * Secure order lookup via `track-order` Edge Function.
 */
export async function trackOrderLookup({ orderNumber, token = '', email = '' }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Order tracking requires Supabase to be configured.');
  }

  const { data, error } = await supabase.functions.invoke('track-order', {
    body: { orderNumber, token, email },
  });

  if (error) {
    let msg = 'No order matched the details provided.';
    try {
      const parsed = await error.context?.json?.();
      if (parsed?.error) msg = parsed.error;
    } catch {
      // keep default
    }
    throw new Error(msg);
  }

  return data;
}
