import { useEffect, useState } from 'react';
import {
  adminFetchContactMessages,
  adminFetchCustomers,
  adminUpdateContactStatus,
} from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import { formatDateOnly, formatDateTime, formatPaise } from '../../utils/formatters';

export default function AdminCustomers() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [tab, setTab] = useState('customers');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cust, msgs] = await Promise.all([
        adminFetchCustomers(),
        adminFetchContactMessages(),
      ]);
      setCustomers(cust);
      setMessages(msgs);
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

  const markMessage = async (id, status) => {
    try {
      await adminUpdateContactStatus(id, status);
      await loadData();
      showToast(`Message marked ${status}.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
          Customers &amp; Inquiries
        </h1>
        <p className="text-sm text-charcoal/60">
          View registered customer profiles, order counts, and Contact Us messages.
        </p>
      </div>

      <div className="flex gap-2 border-b border-charcoal/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('customers')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'customers' ? 'bg-forest text-ivory' : 'bg-white border border-charcoal/15 text-charcoal/70'
          }`}
        >
          Customers ({customers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('inbox')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'inbox' ? 'bg-forest text-ivory' : 'bg-white border border-charcoal/15 text-charcoal/70'
          }`}
        >
          Contact Inbox ({messages.filter((m) => m.status === 'new').length} new)
        </button>
      </div>

      {tab === 'customers' ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-charcoal/10 bg-sand/60 text-[11px] uppercase tracking-wider text-charcoal/60">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-charcoal/55">Loading...</td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-charcoal">{c.full_name || '—'}</p>
                      <p className="text-xs text-charcoal/55">{c.email}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">{c.phone || '—'}</td>
                    <td className="px-5 py-3 text-xs uppercase">{c.role}</td>
                    <td className="px-5 py-3 text-xs">
                      <strong>{c.total_orders}</strong>
                      {c.orders?.[0] && (
                        <span className="ml-1.5 text-charcoal/50">
                          (last {formatPaise(c.orders[0].total_amount)})
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-charcoal/60">{formatDateOnly(c.created_at)}</td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {c.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="card-surface p-10 text-center text-sm text-charcoal/55">
              No contact inquiries yet.
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="card-surface space-y-2 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-charcoal">{m.subject} — {m.name}</p>
                    <p className="text-xs text-charcoal/60">{m.email}{m.phone ? ` • ${m.phone}` : ''} • {formatDateTime(m.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-semibold uppercase text-forest">
                      {m.status}
                    </span>
                    {m.status !== 'replied' && (
                      <button
                        type="button"
                        onClick={() => markMessage(m.id, m.status === 'new' ? 'read' : 'replied')}
                        className="btn-outline px-3 py-1 text-xs"
                      >
                        Mark {m.status === 'new' ? 'Read' : 'Replied'}
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-charcoal/80">{m.message}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
