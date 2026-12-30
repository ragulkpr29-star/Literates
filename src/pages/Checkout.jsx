import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  AlertCircle,
  Lock,
  ShoppingBag,
  Loader2,
  MapPin,
} from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { useToast } from '../contexts/ToastContext';
import { TAMIL_NADU_DISTRICTS } from '../lib/constants';
import { isSupabaseConfigured } from '../lib/supabase';
import { formatPaise } from '../utils/formatters';
import { validateCheckoutForm } from '../utils/validation';
import {
  createRazorpayOrder,
  loadRazorpayCheckoutScript,
  openRazorpayCheckout,
  verifyRazorpayPayment,
} from '../services/paymentService';
import EmptyState from '../components/common/EmptyState';

export default function Checkout() {
  const { items, subtotal, shippingAmount, totalAmount, clearCart } = useCart();
  const { user, profile } = useAuth();
  const { settings } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    district: 'Erode',
    state: 'Tamil Nadu',
    pincode: '',
    deliveryInstructions: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [gatewayError, setGatewayError] = useState('');

  useEffect(() => {
    if (profile || user) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || profile?.full_name || '',
        email: prev.email || profile?.email || user?.email || '',
        phone: prev.phone || profile?.phone || '',
      }));
    }
  }, [profile, user]);

  if (items.length === 0) {
    return (
      <div className="container-brand py-16">
        <EmptyState
          icon={ShoppingBag}
          title="No items to check out"
          description="Add a customized gift to your cart before proceeding to checkout."
          actionLabel="Browse Gifts"
          actionTo="/shop"
        />
      </div>
    );
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setGatewayError('');

    const validationErrors = validateCheckoutForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      showToast('Please review the highlighted delivery details.', 'error');
      return;
    }

    if (!isSupabaseConfigured) {
      setGatewayError(
        'Checkout requires Supabase Edge Functions and Razorpay Test Mode keys to be configured in your environment. Payment success is never simulated on the frontend.'
      );
      return;
    }

    const minOrder = settings.min_order_amount || 0;
    if (subtotal < minOrder) {
      setGatewayError(`Minimum order amount is ${formatPaise(minOrder)}.`);
      return;
    }

    setSubmitting(true);
    setStatusMessage('Preparing secure payment order...');

    try {
      // 1. Load official Razorpay Standard Checkout script
      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded) {
        throw new Error('Could not load Razorpay Checkout. Please check your internet connection or ad-blocker and try again.');
      }

      // 2. Ask server Edge Function to validate prices, create DB order & Razorpay order
      const orderData = await createRazorpayOrder({
        items,
        customer: form,
      });

      // Persist guest tracking token safely in sessionStorage for the result page
      if (orderData.guestAccessToken && orderData.orderNumber) {
        try {
          sessionStorage.setItem(
            `lit_order_${orderData.orderNumber}`,
            orderData.guestAccessToken
          );
        } catch {
          // ignore storage restrictions
        }
      }

      setStatusMessage('Opening Razorpay Checkout...');

      // 3. Open official Razorpay Standard Checkout modal
      openRazorpayCheckout({
        orderData,
        customer: form,
        onSuccess: async (rpResponse) => {
          setStatusMessage('Verifying payment signature securely...');
          try {
            const verifyResult = await verifyRazorpayPayment({
              razorpay_order_id: rpResponse.razorpay_order_id,
              razorpay_payment_id: rpResponse.razorpay_payment_id,
              razorpay_signature: rpResponse.razorpay_signature,
            });

            clearCart();
            navigate(
              `/payment-result?status=${encodeURIComponent(
                verifyResult.isCaptured ? 'success' : 'pending'
              )}&order=${encodeURIComponent(orderData.orderNumber)}&token=${encodeURIComponent(
                orderData.guestAccessToken || ''
              )}&payment_id=${encodeURIComponent(rpResponse.razorpay_payment_id || '')}`
            );
          } catch (verifyErr) {
            // Do NOT clear cart or show fake success on verification failure!
            navigate(
              `/payment-result?status=verification_failed&order=${encodeURIComponent(
                orderData.orderNumber
              )}&token=${encodeURIComponent(
                orderData.guestAccessToken || ''
              )}&reason=${encodeURIComponent(verifyErr.message || 'Signature verification failed.')}`
            );
          } finally {
            setSubmitting(false);
            setStatusMessage('');
          }
        },
        onFailure: (rpError) => {
          setSubmitting(false);
          setStatusMessage('');
          const reason = rpError?.description || rpError?.reason || 'Payment failed or was declined.';
          navigate(
            `/payment-result?status=failed&order=${encodeURIComponent(
              orderData.orderNumber
            )}&token=${encodeURIComponent(
              orderData.guestAccessToken || ''
            )}&reason=${encodeURIComponent(reason)}`
          );
        },
        onDismiss: () => {
          setSubmitting(false);
          setStatusMessage('');
          showToast(
            `Payment window closed. Order ${orderData.orderNumber} remains pending payment.`,
            'info',
            5000
          );
        },
      });
    } catch (err) {
      setSubmitting(false);
      setStatusMessage('');
      setGatewayError(err.message || 'Unable to start checkout. Please try again.');
    }
  };

  return (
    <div className="container-brand py-10 sm:py-14">
      <div className="border-b border-charcoal/10 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
          Delivery &amp; Secure Payment
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-charcoal">
          Checkout
        </h1>
        {!user && (
          <p className="mt-2 text-xs text-charcoal/65">
            Checking out as a guest — no account required. Have an account?{' '}
            <Link to="/account" className="font-semibold text-copper-dark underline">
              Sign in
            </Link>{' '}
            to save orders under your profile.
          </p>
        )}
      </div>

      {!isSupabaseConfigured && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Backend Configuration Required for Real Payments</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900">
              Razorpay Test Mode checkout uses Supabase Edge Functions for server-side price calculation and HMAC-SHA256 signature verification. Configure your <code className="rounded bg-amber-100 px-1">.env</code> and Edge Function secrets to place live test orders.
            </p>
          </div>
        </div>
      )}

      {gatewayError && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <p>{gatewayError}</p>
        </div>
      )}

      <form onSubmit={handleCheckoutSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Customer & Delivery Details */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card-surface space-y-5 p-6">
            <h2 className="font-display text-xl font-semibold text-charcoal">
              Contact Information
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fullName" className="label-brand">Full Name *</label>
                <input
                  id="fullName"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="Enter your full name"
                  className="input-brand"
                />
                {errors.fullName && <p className="mt-1 text-xs text-rose-600">{errors.fullName}</p>}
              </div>

              <div>
                <label htmlFor="email" className="label-brand">Email Address *</label>
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="you@example.com"
                  className="input-brand"
                />
                {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="phone" className="label-brand">Mobile Number (10 digits) *</label>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="input-brand"
                />
                {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>}
              </div>
            </div>
          </div>

          <div className="card-surface space-y-5 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-charcoal">
                Delivery Address
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                <MapPin className="h-3 w-3 text-copper-dark" />
                Tamil Nadu Only
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="addressLine1" className="label-brand">House / Door No. &amp; Street *</label>
                <input
                  id="addressLine1"
                  type="text"
                  value={form.addressLine1}
                  onChange={(e) => updateField('addressLine1', e.target.value)}
                  placeholder="Door number, building, street name"
                  className="input-brand"
                />
                {errors.addressLine1 && <p className="mt-1 text-xs text-rose-600">{errors.addressLine1}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="addressLine2" className="label-brand">Area / Landmark (Optional)</label>
                <input
                  id="addressLine2"
                  type="text"
                  value={form.addressLine2}
                  onChange={(e) => updateField('addressLine2', e.target.value)}
                  placeholder="Colony, landmark, apartment"
                  className="input-brand"
                />
              </div>

              <div>
                <label htmlFor="city" className="label-brand">City / Town *</label>
                <input
                  id="city"
                  type="text"
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  placeholder="e.g. Vijayamangalam, Erode"
                  className="input-brand"
                />
                {errors.city && <p className="mt-1 text-xs text-rose-600">{errors.city}</p>}
              </div>

              <div>
                <label htmlFor="district" className="label-brand">District *</label>
                <select
                  id="district"
                  value={form.district}
                  onChange={(e) => updateField('district', e.target.value)}
                  className="input-brand"
                >
                  {TAMIL_NADU_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                {errors.district && <p className="mt-1 text-xs text-rose-600">{errors.district}</p>}
              </div>

              <div>
                <label htmlFor="state" className="label-brand">State *</label>
                <input
                  id="state"
                  type="text"
                  value={form.state}
                  readOnly
                  className="input-brand bg-charcoal/[0.03] text-charcoal/70"
                />
                {errors.state && <p className="mt-1 text-xs text-rose-600">{errors.state}</p>}
              </div>

              <div>
                <label htmlFor="pincode" className="label-brand">PIN Code (6 digits) *</label>
                <input
                  id="pincode"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={form.pincode}
                  onChange={(e) => updateField('pincode', e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="e.g. 638056"
                  className="input-brand"
                />
                {errors.pincode && <p className="mt-1 text-xs text-rose-600">{errors.pincode}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="deliveryInstructions" className="label-brand">
                  Delivery Instructions (Optional)
                </label>
                <textarea
                  id="deliveryInstructions"
                  rows={2}
                  maxLength={300}
                  value={form.deliveryInstructions}
                  onChange={(e) => updateField('deliveryInstructions', e.target.value)}
                  placeholder="Landmark tip or preferred delivery notes"
                  className="input-brand resize-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Order Summary Column */}
        <div className="lg:col-span-5">
          <div className="space-y-5 rounded-2xl border-t-4 border-copper bg-sand p-6 lg:sticky lg:top-32">
            <h2 className="font-display text-xl font-semibold text-charcoal">
              Order Summary ({items.length} {items.length === 1 ? 'item' : 'items'})
            </h2>

            <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <li
                  key={item.lineId}
                  className="flex gap-3 border-b border-charcoal/10 pb-3 text-xs last:border-none"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-14 w-14 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-charcoal">{item.name}</p>
                    {item.variantName && (
                      <p className="text-charcoal/60">{item.variantName}</p>
                    )}
                    {item.customizationData?.name && (
                      <p className="truncate text-charcoal/60">
                        Name: {item.customizationData.name}
                      </p>
                    )}
                    {item.uploadedFileName && (
                      <p className="truncate text-forest">Photo: {item.uploadedFileName}</p>
                    )}
                    <p className="mt-0.5 text-charcoal/55">Qty: {item.quantity}</p>
                  </div>
                  <p className="font-bold text-charcoal">
                    {formatPaise(item.unitPrice * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="space-y-2 border-t border-charcoal/10 pt-4 text-sm">
              <div className="flex justify-between text-charcoal/75">
                <dt>Subtotal</dt>
                <dd className="font-semibold text-charcoal">{formatPaise(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-charcoal/75">
                <dt>Shipping (Tamil Nadu)</dt>
                <dd className="font-semibold text-charcoal">
                  {shippingAmount === 0 ? 'FREE' : formatPaise(shippingAmount)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-charcoal/10 pt-3 text-base font-bold text-charcoal">
                <dt>Total Payable</dt>
                <dd>{formatPaise(totalAmount)}</dd>
              </div>
            </dl>

            <div className="rounded-xl border border-charcoal/10 bg-sand-soft/60 p-3 text-[11px] leading-relaxed text-charcoal/70">
              <ShieldCheck className="mr-1 inline h-4 w-4 text-copper-dark" />
              Your payable amount is calculated authoritatively on our server in paise (INR) before opening Razorpay Checkout. Card details are never stored on LITERATES servers.
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="btn-accent w-full py-3.5 text-sm"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {statusMessage || 'Processing...'}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Pay {formatPaise(totalAmount)} with Razorpay
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-charcoal/50">
              Razorpay Test Mode ready &bull; By paying, you agree to our{' '}
              <Link to="/terms" className="underline">Terms</Link> &amp;{' '}
              <Link to="/refund-policy" className="underline">Refund Policy</Link>.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
