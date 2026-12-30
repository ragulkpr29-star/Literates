import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  IndianRupee,
  Clock,
  AlertTriangle,
  Truck,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { fetchDashboardMetrics } from '../../services/adminService';
import { formatDateTime, formatPaise } from '../../utils/formatters';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/common/StatusBadge';

export default function AdminOverview() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDashboardMetrics()
      .then(setMetrics)
      .catch((err) => setError(err.message || 'Unable to load dashboard metrics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  const cards = [
    { label: 'Total Orders', value: metrics.totalOrders, icon: ShoppingBag, tone: 'text-forest bg-sand' },
    {
      label: 'Net Captured Revenue',
      value: formatPaise(metrics.netCapturedRevenue),
      sub: metrics.totalRefunded > 0 ? `Refunded: ${formatPaise(metrics.totalRefunded)}` : 'Verified captured payments',
      icon: IndianRupee,
      tone: 'text-emerald-700 bg-emerald-50',
    },
    { label: 'Pending Payments', value: metrics.pendingPayments, icon: Clock, tone: 'text-amber-700 bg-amber-50' },
    { label: 'Failed Payments', value: metrics.failedPayments, icon: AlertTriangle, tone: 'text-rose-700 bg-rose-50' },
    { label: 'Awaiting Processing', value: metrics.awaitingProcessing, icon: Package, tone: 'text-forest bg-sand' },
    { label: 'Shipped', value: metrics.shippedOrders, icon: Truck, tone: 'text-forest bg-sand' },
    { label: 'Delivered', value: metrics.deliveredOrders, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
          Dashboard Overview
        </h1>
        <p className="mt-1 text-sm text-charcoal/60">
          Revenue reflects strictly verified captured payments net of processed/pending refunds.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, sub, icon: Icon, tone }) => (
          <div key={label} className="card-surface flex items-start justify-between gap-3 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/55">{label}</p>
              <p className="mt-2 font-display text-2xl font-bold text-charcoal">{value}</p>
              {sub && <p className="mt-0.5 text-[11px] text-charcoal/55">{sub}</p>}
            </div>
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      <div className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-charcoal/10 px-6 py-4">
          <h2 className="font-display text-xl font-semibold text-charcoal">Recent Orders</h2>
          <Link to="/admin/orders" className="text-xs font-semibold text-copper-dark hover:underline">
            View all &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-charcoal/10 bg-sand/50 text-[11px] uppercase tracking-wider text-charcoal/60">
              <tr>
                <th className="px-6 py-3">Order #</th>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Payment</th>
                <th className="px-6 py-3">Fulfilment</th>
                <th className="px-6 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              {metrics.recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-charcoal/55">
                    No orders placed yet.
                  </td>
                </tr>
              ) : (
                metrics.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-sand-soft/30">
                    <td className="px-6 py-3 font-mono text-xs font-bold">{order.order_number}</td>
                    <td className="px-6 py-3">{order.customer_name}</td>
                    <td className="px-6 py-3 font-semibold">{formatPaise(order.total_amount)}</td>
                    <td className="px-6 py-3"><PaymentStatusBadge status={order.payment_status} /></td>
                    <td className="px-6 py-3"><OrderStatusBadge status={order.order_status} /></td>
                    <td className="px-6 py-3 text-xs text-charcoal/60">{formatDateTime(order.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
