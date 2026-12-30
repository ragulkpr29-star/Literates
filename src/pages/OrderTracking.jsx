import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  Clock,
  Package,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { ORDER_STATUS_ORDER, ORDER_TRACKING_STEPS } from '../lib/constants';
import { trackOrderLookup } from '../services/paymentService';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/common/StatusBadge';
import { formatDateTime, formatPaise } from '../utils/formatters';

export default function OrderTracking() {
  const [params] = useSearchParams();
  const initialOrder = params.get('order') || '';
  const initialToken = params.get('token') || '';

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const runLookup = async ({ ord, tok, em }) => {
    setError('');
    setLoading(true);
    setResult(null);
    try {
      const data = await trackOrderLookup({
        orderNumber: ord,
        token: tok,
        email: em,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || 'No order matched the details provided.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder) {
      const storedToken = initialToken || sessionStorage.getItem(`lit_order_${initialOrder}`) || '';
      if (storedToken) {
        setToken(storedToken);
        runLookup({ ord: initialOrder, tok: storedToken, em: '' });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrder, initialToken]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runLookup({ ord: orderNumber, tok: token, em: email });
  };

  const currentIdx = result?.order
    ? ORDER_STATUS_ORDER.indexOf(result.order.order_status)
    : -1;

  return (
    <div className="container-brand py-10 sm:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
          Order Status
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold text-charcoal sm:text-4xl">
          Track Your Order
        </h1>
        <p className="mt-2 text-sm text-charcoal/65">
          Enter your order number (for example, <code className="rounded bg-charcoal/5 px-1.5 py-0.5 text-xs">LIT-2026-00001</code>) and the email address used at checkout, or open your secure tracking link.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="card-surface mx-auto mt-8 grid max-w-3xl grid-cols-1 gap-4 p-6 sm:grid-cols-12 sm:items-end"
      >
        <div className="sm:col-span-5">
          <label htmlFor="track-order-num" className="label-brand">Order Number</label>
          <input
            id="track-order-num"
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="LIT-2026-00001"
            className="input-brand font-mono"
          />
        </div>
        <div className="sm:col-span-4">
          <label htmlFor="track-email" className="label-brand">
            Checkout Email {token ? '(Optional)' : '*'}
          </label>
          <input
            id="track-email"
            type="email"
            required={!token}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="input-brand"
          />
        </div>
        <div className="sm:col-span-3">
          <button type="submit" disabled={loading} className="btn-accent w-full py-2.5">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Track
          </button>
        </div>
      </form>

      {error && (
        <div className="mx-auto mt-6 flex max-w-3xl items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result?.order && (
        <div className="mx-auto mt-8 max-w-4xl space-y-6">
          {/* Header summary */}
          <div className="card-surface p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-charcoal/10 pb-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs text-charcoal/55">Order Reference</p>
                <p className="font-mono text-2xl font-bold text-charcoal">
                  {result.order.order_number}
                </p>
                <p className="mt-0.5 text-xs text-charcoal/55">
                  Placed {formatDateTime(result.order.created_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <PaymentStatusBadge status={result.order.payment_status} />
                <OrderStatusBadge status={result.order.order_status} />
              </div>
            </div>

            {/* 7-Step Fulfilment Timeline */}
            <div className="mt-6">
              <h2 className="font-display text-xl font-semibold text-charcoal">
                Fulfilment Progress
              </h2>

              {['cancelled', 'refunded'].includes(result.order.order_status) ? (
                <div className="mt-4 rounded-2xl border border-charcoal/15 bg-charcoal/5 p-4 text-sm text-charcoal">
                  This order is currently marked as <strong>{result.order.order_status.toUpperCase()}</strong>.
                </div>
              ) : (
                <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-7">
                  {ORDER_TRACKING_STEPS.map((step, idx) => {
                    const isDone = currentIdx >= idx;
                    const isCurrent = currentIdx === idx;
                    return (
                      <li
                        key={step.key}
                        className={`rounded-2xl border p-3 text-center transition-colors ${
                          isDone
                            ? 'border-copper/30 bg-sand/50'
                            : 'border-charcoal/10 bg-white opacity-60'
                        }`}
                      >
                        <div
                          className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full ${
                            isCurrent
                              ? 'bg-copper-dark text-ivory'
                              : isDone
                              ? 'bg-forest text-ivory'
                              : 'bg-charcoal/10 text-charcoal/40'
                          }`}
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <Clock className="h-4 w-4" />
                          )}
                        </div>
                        <p className="mt-2 text-[11px] font-bold leading-tight text-charcoal">
                          {step.label}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>

          {/* Items & Total */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="card-surface space-y-3 p-6 md:col-span-2">
              <h3 className="flex items-center gap-2 font-display text-xl font-semibold text-charcoal">
                <Package className="h-5 w-5 text-copper-dark" />
                Items in This Order
              </h3>
              <ul className="divide-y divide-charcoal/10">
                {(result.items || []).map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-charcoal">{item.product_name_snapshot}</p>
                      {item.variant_snapshot?.variant_name && (
                        <p className="text-xs text-charcoal/60">{item.variant_snapshot.variant_name}</p>
                      )}
                      {item.customization_data?.name && (
                        <p className="text-xs text-charcoal/65">
                          Name: {item.customization_data.name}
                        </p>
                      )}
                      <p className="text-xs text-charcoal/50">Qty: {item.quantity}</p>
                    </div>
                    <p className="font-semibold text-charcoal">{formatPaise(item.subtotal)}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card-surface space-y-3 p-6 text-sm">
              <h3 className="font-display text-xl font-semibold text-charcoal">Summary</h3>
              <dl className="space-y-2 border-b border-charcoal/10 pb-3">
                <div className="flex justify-between text-charcoal/70">
                  <dt>Subtotal</dt>
                  <dd>{formatPaise(result.order.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-charcoal/70">
                  <dt>Shipping</dt>
                  <dd>{result.order.shipping_amount === 0 ? 'FREE' : formatPaise(result.order.shipping_amount)}</dd>
                </div>
                <div className="flex justify-between font-bold text-charcoal">
                  <dt>Total</dt>
                  <dd>{formatPaise(result.order.total_amount)}</dd>
                </div>
              </dl>
              <div className="text-xs text-charcoal/65">
                <p className="font-semibold text-charcoal">Destination</p>
                <p>
                  {[result.order.shipping_city, result.order.shipping_district, result.order.shipping_state]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
          </div>

          {/* Audit History */}
          {Array.isArray(result.history) && result.history.length > 0 && (
            <div className="card-surface p-6">
              <h3 className="font-display text-xl font-semibold text-charcoal">
                Activity Log
              </h3>
              <ul className="mt-4 space-y-3 border-l-2 border-sand pl-4 text-xs">
                {result.history.map((h) => (
                  <li key={h.id}>
                    <p className="font-semibold capitalize text-charcoal">
                      {h.new_status.replace(/_/g, ' ')}
                    </p>
                    {h.note && <p className="text-charcoal/70">{h.note}</p>}
                    <p className="text-charcoal/45">{formatDateTime(h.created_at)}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
