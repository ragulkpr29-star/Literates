import { useEffect, useState } from 'react';
import { RefreshCcw, ShieldCheck, X, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  adminFetchPayments,
  adminFetchWebhookEvents,
  adminInitiateRefund,
} from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import { PaymentStatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime, formatPaise, rupeesToPaise } from '../../utils/formatters';

export default function AdminPayments() {
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [tab, setTab] = useState('payments');
  const [loading, setLoading] = useState(true);

  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmountRupees, setRefundAmountRupees] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refunding, setRefunding] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pay, wh] = await Promise.all([adminFetchPayments(), adminFetchWebhookEvents()]);
      setPayments(pay);
      setWebhooks(wh);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openRefund = (payment) => {
    const refundedSoFar = (payment.refunds || [])
      .filter((r) => ['processed', 'pending'].includes(r.refund_status))
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const remaining = Math.max(0, payment.amount - refundedSoFar);
    setRefundTarget({ ...payment, remaining });
    setRefundAmountRupees((remaining / 100).toFixed(2));
    setRefundReason('');
  };

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setRefunding(true);
    try {
      const paise = rupeesToPaise(refundAmountRupees);
      await adminInitiateRefund({
        paymentId: refundTarget.id,
        amountPaise: paise,
        reason: refundReason || 'Admin initiated refund',
      });
      showToast('Refund submitted to Razorpay successfully.', 'success');
      setRefundTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRefunding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
            Payments, Refunds &amp; Webhooks
          </h1>
          <p className="text-sm text-charcoal/60">
            Reconcile verified Razorpay payments, monitor idempotent webhook logs, and initiate authorized refunds.
          </p>
        </div>
        <button type="button" onClick={loadData} className="btn-outline px-4 py-2 text-xs">
          <RefreshCcw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <div className="flex gap-2 border-b border-charcoal/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('payments')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'payments' ? 'bg-forest text-ivory' : 'bg-white border border-charcoal/15 text-charcoal/70'
          }`}
        >
          Payments ({payments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('webhooks')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'webhooks' ? 'bg-forest text-ivory' : 'bg-white border border-charcoal/15 text-charcoal/70'
          }`}
        >
          Webhook Log ({webhooks.length})
        </button>
      </div>

      {tab === 'payments' ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-charcoal/10 bg-sand/60 text-[11px] uppercase tracking-wider text-charcoal/60">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Razorpay IDs</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Method</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Sig Verified</th>
                <th className="px-5 py-3 text-right">Refund</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-charcoal/55">Loading...</td></tr>
              ) : payments.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-charcoal/55">No payment records yet.</td></tr>
              ) : (
                payments.map((p) => {
                  const canRefund = ['captured', 'partially_refunded'].includes(p.payment_status) && Boolean(p.razorpay_payment_id);
                  return (
                    <tr key={p.id} className="hover:bg-sand-soft/30">
                      <td className="px-5 py-3">
                        <p className="font-mono text-xs font-bold">{p.order?.order_number || '—'}</p>
                        <p className="text-[11px] text-charcoal/55">{p.order?.customer_name}</p>
                      </td>
                      <td className="px-5 py-3 font-mono text-[11px] text-charcoal/70">
                        <p>O: {p.razorpay_order_id}</p>
                        <p>P: {p.razorpay_payment_id || '—'}</p>
                      </td>
                      <td className="px-5 py-3 font-semibold">{formatPaise(p.amount)}</td>
                      <td className="px-5 py-3 text-xs capitalize">{p.payment_method || '—'}</td>
                      <td className="px-5 py-3"><PaymentStatusBadge status={p.payment_status} /></td>
                      <td className="px-5 py-3">
                        {p.signature_verified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Yes
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-charcoal/45">
                            <AlertCircle className="h-3.5 w-3.5" /> No
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {canRefund ? (
                          <button
                            type="button"
                            onClick={() => openRefund(p)}
                            className="rounded-full border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Refund
                          </button>
                        ) : (
                          <span className="text-xs text-charcoal/35">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-charcoal/10 bg-sand/60 uppercase tracking-wider text-charcoal/60">
              <tr>
                <th className="px-5 py-3">Event ID</th>
                <th className="px-5 py-3">Event Type</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Received</th>
                <th className="px-5 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              {webhooks.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-charcoal/55">No webhook events received yet.</td></tr>
              ) : (
                webhooks.map((w) => (
                  <tr key={w.id}>
                    <td className="px-5 py-3 font-mono">{w.razorpay_event_id}</td>
                    <td className="px-5 py-3 font-semibold">{w.event_type}</td>
                    <td className="px-5 py-3 uppercase">{w.processing_status}</td>
                    <td className="px-5 py-3 text-charcoal/60">{formatDateTime(w.received_at)}</td>
                    <td className="px-5 py-3 text-charcoal/60">{w.error_message || 'OK'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Refund Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4">
          <form onSubmit={handleRefundSubmit} className="w-full max-w-md space-y-4 rounded-3xl bg-ivory p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-charcoal/10 pb-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-charcoal">
                <ShieldCheck className="h-5 w-5 text-copper-dark" />
                Initiate Razorpay Refund
              </h2>
              <button type="button" onClick={() => setRefundTarget(null)} className="rounded-full p-1 hover:bg-charcoal/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-sand-soft p-3 text-xs space-y-1">
              <p><strong>Payment ID:</strong> <span className="font-mono">{refundTarget.razorpay_payment_id}</span></p>
              <p><strong>Remaining Refundable:</strong> {formatPaise(refundTarget.remaining)}</p>
            </div>

            <div>
              <label className="label-brand">Refund Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                max={(refundTarget.remaining / 100).toFixed(2)}
                required
                value={refundAmountRupees}
                onChange={(e) => setRefundAmountRupees(e.target.value)}
                className="input-brand"
              />
            </div>

            <div>
              <label className="label-brand">Reason *</label>
              <textarea
                required
                rows={2}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Customer cancellation, damaged item, partial adjustment..."
                className="input-brand"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" disabled={refunding} className="btn-accent">
                {refunding ? 'Processing...' : 'Confirm Refund'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
