import { useEffect, useState } from 'react';
import { Search, Eye, X, Lock, ExternalLink, Save } from 'lucide-react';
import {
  adminFetchOrders,
  adminUpdateOrderNotes,
  adminUpdateOrderStatus,
} from '../../services/adminService';
import { getSignedCustomerPhotoUrl } from '../../services/uploadService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime, formatPaise } from '../../utils/formatters';

const ORDER_STATUSES = [
  'pending_payment',
  'confirmed',
  'processing',
  'customization_in_progress',
  'ready_to_ship',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

const PAYMENT_STATUSES = [
  'created',
  'pending',
  'authorized',
  'captured',
  'failed',
  'partially_refunded',
  'refunded',
];

export default function AdminOrders() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [signedUrls, setSignedUrls] = useState({});
  const [updating, setUpdating] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await adminFetchOrders({
        search,
        orderStatus: orderFilter,
        paymentStatus: paymentFilter,
      });
      setOrders(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderFilter, paymentFilter]);

  const openOrder = (order) => {
    setSelected(order);
    setNextStatus(order.order_status);
    setStatusNote('');
    setInternalNotes(order.internal_notes || '');
    setSignedUrls({});
  };

  const handleLoadPrivatePhoto = async (itemId, objectPath) => {
    try {
      const url = await getSignedCustomerPhotoUrl(objectPath);
      setSignedUrls((prev) => ({ ...prev, [itemId]: url }));
    } catch (err) {
      showToast(err.message || 'Unable to generate signed URL.', 'error');
    }
  };

  const handleUpdateStatus = async () => {
    if (!selected || !nextStatus) return;
    setUpdating(true);
    try {
      await adminUpdateOrderStatus({
        orderId: selected.id,
        previousStatus: selected.order_status,
        newStatus: nextStatus,
        note: statusNote,
        adminUser: user,
      });
      showToast('Order status updated.', 'success');
      await loadOrders();
      setSelected((prev) => (prev ? { ...prev, order_status: nextStatus } : null));
      setStatusNote('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selected) return;
    try {
      await adminUpdateOrderNotes(selected.id, internalNotes);
      showToast('Internal notes saved.', 'success');
      await loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
          Orders Management
        </h1>
        <p className="text-sm text-charcoal/60">
          Review customizations, open customer photos via short-lived signed URLs, and update fulfilment status. Payment statuses cannot be manually forged.
        </p>
      </div>

      {/* Filters */}
      <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
            placeholder="Search order number, name, email, phone..."
            className="input-brand pl-9"
          />
        </div>
        <select
          value={orderFilter}
          onChange={(e) => setOrderFilter(e.target.value)}
          className="input-brand sm:w-48"
        >
          <option value="">All Fulfilment Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="input-brand sm:w-44"
        >
          <option value="">All Payment Statuses</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <button type="button" onClick={loadOrders} className="btn-primary py-2.5 text-xs">
          Search
        </button>
      </div>

      {/* Table */}
      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-charcoal/10 bg-sand/60 text-[11px] uppercase tracking-wider text-charcoal/60">
            <tr>
              <th className="px-5 py-3">Order #</th>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Total</th>
              <th className="px-5 py-3">Payment</th>
              <th className="px-5 py-3">Order Status</th>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-charcoal/10">
            {loading ? (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-charcoal/55">Loading orders...</td></tr>
            ) : orders.length === 0 ? (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-charcoal/55">No orders found.</td></tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-sand-soft/30">
                  <td className="px-5 py-3 font-mono text-xs font-bold">{order.order_number}</td>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-charcoal">{order.customer_name}</p>
                    <p className="text-[11px] text-charcoal/55">{order.customer_phone}</p>
                  </td>
                  <td className="px-5 py-3 font-semibold">{formatPaise(order.total_amount)}</td>
                  <td className="px-5 py-3"><PaymentStatusBadge status={order.payment_status} /></td>
                  <td className="px-5 py-3"><OrderStatusBadge status={order.order_status} /></td>
                  <td className="px-5 py-3 text-xs text-charcoal/60">{formatDateTime(order.created_at)}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(order)}
                      className="inline-flex items-center gap-1 rounded-full border border-charcoal/15 px-3 py-1 text-xs font-semibold hover:border-copper hover:text-copper-dark"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-ivory p-6 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-charcoal/10 pb-4">
              <div>
                <p className="font-mono text-2xl font-bold text-charcoal">{selected.order_number}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <PaymentStatusBadge status={selected.payment_status} />
                  <OrderStatusBadge status={selected.order_status} />
                </div>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-full p-1.5 hover:bg-charcoal/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-charcoal/10 bg-white p-4 text-xs space-y-1.5">
                <p className="label-brand">Customer &amp; Delivery</p>
                <p className="font-semibold text-sm text-charcoal">{selected.customer_name}</p>
                <p>{selected.customer_email} &bull; {selected.customer_phone}</p>
                <p className="text-charcoal/75">
                  {selected.shipping_address?.address_line1}
                  {selected.shipping_address?.address_line2 ? `, ${selected.shipping_address.address_line2}` : ''}
                </p>
                <p className="text-charcoal/75">
                  {selected.shipping_address?.city}, {selected.shipping_address?.district}, {selected.shipping_address?.state} - {selected.shipping_address?.pincode}
                </p>
                {selected.delivery_instructions && (
                  <p className="pt-1 text-forest"><strong>Instructions:</strong> {selected.delivery_instructions}</p>
                )}
              </div>

              <div className="rounded-2xl border border-charcoal/10 bg-white p-4 text-xs space-y-1.5">
                <p className="label-brand">Payment Summary</p>
                <p><strong>Subtotal:</strong> {formatPaise(selected.subtotal)}</p>
                <p><strong>Shipping:</strong> {formatPaise(selected.shipping_amount)}</p>
                <p><strong>Total:</strong> {formatPaise(selected.total_amount)}</p>
                <p className="font-mono text-[11px]"><strong>Razorpay Order:</strong> {selected.razorpay_order_id || '—'}</p>
                {(selected.payments || []).map((p) => (
                  <p key={p.id} className="font-mono text-[11px] text-charcoal/70">
                    Payment: {p.razorpay_payment_id || '—'} ({p.payment_status}, verified: {String(p.signature_verified)})
                  </p>
                ))}
              </div>
            </div>

            {/* Customized Items + Private Photo Viewer */}
            <div className="mt-5 space-y-3 rounded-2xl border border-charcoal/10 bg-white p-4">
              <p className="label-brand">Customized Items</p>
              {(selected.order_items || []).map((item) => (
                <div key={item.id} className="flex flex-col gap-3 border-b border-charcoal/10 pb-3 text-xs last:border-none sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-charcoal">
                      {item.product_name_snapshot} &times; {item.quantity}
                    </p>
                    {item.variant_snapshot?.variant_name && (
                      <p className="text-charcoal/65">Variation: {item.variant_snapshot.variant_name}</p>
                    )}
                    {item.customization_data?.design && (
                      <p><strong>Design:</strong> {item.customization_data.design}</p>
                    )}
                    {item.customization_data?.name && (
                      <p><strong>Name:</strong> {item.customization_data.name}</p>
                    )}
                    {item.customization_data?.message && (
                      <p><strong>Message:</strong> {item.customization_data.message}</p>
                    )}
                    {item.customization_data?.notes && (
                      <p><strong>Notes:</strong> {item.customization_data.notes}</p>
                    )}
                    {item.image_reference && (
                      <div className="pt-1.5">
                        {signedUrls[item.id] ? (
                          <div className="flex items-center gap-3">
                            <img
                              src={signedUrls[item.id]}
                              alt="Customer customization upload"
                              className="h-20 w-20 rounded-xl border border-charcoal/15 object-cover"
                            />
                            <a
                              href={signedUrls[item.id]}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-copper-dark hover:underline"
                            >
                              Open Full Resolution (10m link)
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleLoadPrivatePhoto(item.id, item.image_reference)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1 font-semibold text-forest hover:bg-forest hover:text-ivory"
                          >
                            <Lock className="h-3 w-3" />
                            View Private Customer Photo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <p className="font-bold text-charcoal">{formatPaise(item.subtotal)}</p>
                </div>
              ))}
            </div>

            {/* Status Update & Internal Notes */}
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-charcoal/10 bg-white p-4">
                <p className="label-brand">Update Fulfilment Status</p>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="input-brand text-xs"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional customer-visible status note"
                  className="input-brand text-xs"
                />
                <button
                  type="button"
                  disabled={updating}
                  onClick={handleUpdateStatus}
                  className="btn-accent w-full py-2 text-xs"
                >
                  {updating ? 'Updating...' : 'Update Status'}
                </button>
              </div>

              <div className="space-y-3 rounded-2xl border border-charcoal/10 bg-white p-4">
                <p className="label-brand">Internal Studio Notes</p>
                <textarea
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Private staff notes (never shown to customer)..."
                  className="input-brand text-xs resize-none"
                />
                <button type="button" onClick={handleSaveNotes} className="btn-outline w-full py-2 text-xs">
                  <Save className="h-3.5 w-3.5" />
                  Save Internal Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
