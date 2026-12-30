import { ORDER_STATUS_META, PAYMENT_STATUS_META } from '../../lib/constants';

export function PaymentStatusBadge({ status }) {
  const meta = PAYMENT_STATUS_META[status] || {
    label: status || 'Unknown',
    className: 'bg-charcoal/5 text-charcoal/70 border-charcoal/15',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function OrderStatusBadge({ status }) {
  const meta = ORDER_STATUS_META[status] || {
    label: status || 'Unknown',
    className: 'bg-charcoal/5 text-charcoal/70 border-charcoal/15',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
