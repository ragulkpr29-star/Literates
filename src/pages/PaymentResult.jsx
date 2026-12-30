import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';

export default function PaymentResult() {
  const [params] = useSearchParams();
  const status = params.get('status') || 'pending';
  const orderNumber = params.get('order') || '';
  const token = params.get('token') || '';
  const paymentId = params.get('payment_id') || '';
  const reason = params.get('reason') || '';

  const trackUrl = orderNumber
    ? `/track-order?order=${encodeURIComponent(orderNumber)}${token ? `&token=${encodeURIComponent(token)}` : ''}`
    : '/track-order';

  const configMap = {
    success: {
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-600',
      title: 'Payment Verified & Order Confirmed',
      body: 'Thank you for ordering with LITERATES – Art Emporium. Your payment has been cryptographically verified by our server and your order is now queued for processing.',
    },
    pending: {
      icon: Clock,
      iconClass: 'bg-amber-50 text-amber-600',
      title: 'Payment Verification Pending',
      body: 'Your payment signature matched, and final capture confirmation is awaiting update from Razorpay. Your order status will automatically refresh once captured via webhook.',
    },
    failed: {
      icon: XCircle,
      iconClass: 'bg-rose-50 text-rose-600',
      title: 'Payment Could Not Be Completed',
      body: reason || 'Your payment was declined or cancelled. No order has been confirmed as paid.',
    },
    verification_failed: {
      icon: ShieldAlert,
      iconClass: 'bg-rose-50 text-rose-700',
      title: 'Payment Verification Failed',
      body: reason || 'We could not cryptographically verify the payment callback. If money was debited, please do not pay twice—contact us with your order number.',
    },
  };

  const view = configMap[status] || configMap.pending;
  const Icon = view.icon;

  return (
    <div className="container-brand py-16 sm:py-24">
      <div className="mx-auto max-w-xl rounded-3xl border border-charcoal/10 bg-white p-8 text-center shadow-editorial sm:p-10">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${view.iconClass}`}>
          <Icon className="h-9 w-9" />
        </div>

        <h1 className="mt-6 font-display text-2xl font-semibold text-charcoal sm:text-3xl">
          {view.title}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-charcoal/70">{view.body}</p>

        {(orderNumber || paymentId) && (
          <div className="mt-6 space-y-1.5 rounded-2xl border border-charcoal/10 bg-sand-soft/60 p-4 text-left text-xs">
            {orderNumber && (
              <div className="flex justify-between">
                <span className="text-charcoal/60">Order Number</span>
                <span className="font-mono font-bold text-charcoal">{orderNumber}</span>
              </div>
            )}
            {paymentId && (
              <div className="flex justify-between">
                <span className="text-charcoal/60">Razorpay Payment ID</span>
                <span className="font-mono text-charcoal">{paymentId}</span>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          {orderNumber && (
            <Link to={trackUrl} className="btn-accent">
              Track Order Status
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {status === 'failed' || status === 'verification_failed' ? (
            <Link to="/checkout" className="btn-outline">
              Return to Checkout
            </Link>
          ) : (
            <Link to="/shop" className="btn-outline">
              Continue Shopping
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
