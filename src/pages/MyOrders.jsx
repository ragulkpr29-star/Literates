import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Package, LogOut, User, Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/common/StatusBadge';
import { formatDateTime, formatPaise } from '../utils/formatters';
import { PageLoader } from '../components/common/LoadingSkeletons';
import EmptyState from '../components/common/EmptyState';

export default function MyOrders() {
  const { user, profile, loading, signOut, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured || !supabase) {
      setFetching(false);
      return;
    }
    let active = true;
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!active) return;
        setOrders(data || []);
      })
      .finally(() => {
        if (active) setFetching(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/account" replace />;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({ fullName, phone });
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="container-brand py-10 sm:py-14">
      <div className="flex flex-col justify-between gap-4 border-b border-charcoal/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
            Customer Account
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-charcoal">
            My Orders &amp; Profile
          </h1>
        </div>
        <button type="button" onClick={signOut} className="btn-outline px-5 py-2 text-xs">
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Profile Card */}
        <div className="lg:col-span-4">
          <form onSubmit={handleSaveProfile} className="card-surface space-y-4 p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-charcoal">
              <User className="h-5 w-5 text-copper-dark" />
              Profile Details
            </h2>
            <div>
              <label className="label-brand">Email</label>
              <input
                type="email"
                value={user.email}
                readOnly
                className="input-brand bg-charcoal/[0.03] text-charcoal/60"
              />
            </div>
            <div>
              <label htmlFor="profile-name" className="label-brand">Full Name</label>
              <input
                id="profile-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-brand"
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="label-brand">Mobile Number</label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-brand"
              />
            </div>
            <button type="submit" disabled={savingProfile} className="btn-primary w-full">
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        {/* Orders List */}
        <div className="space-y-4 lg:col-span-8">
          <h2 className="font-display text-xl font-semibold text-charcoal">
            Order History
          </h2>

          {fetching ? (
            <div className="skeleton h-40 rounded-2xl" />
          ) : orders.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No orders yet"
              description="Once you place an order while signed in, it will appear here with live status updates."
              actionLabel="Browse Gifts"
              actionTo="/shop"
            />
          ) : (
            orders.map((order) => (
              <div key={order.id} className="card-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-charcoal/10 pb-3">
                  <div>
                    <p className="font-mono text-base font-bold text-charcoal">
                      {order.order_number}
                    </p>
                    <p className="text-xs text-charcoal/55">{formatDateTime(order.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <PaymentStatusBadge status={order.payment_status} />
                    <OrderStatusBadge status={order.order_status} />
                  </div>
                </div>

                <ul className="mt-3 space-y-1.5 text-xs text-charcoal/75">
                  {(order.order_items || []).map((item) => (
                    <li key={item.id} className="flex justify-between gap-2">
                      <span>
                        {item.product_name_snapshot} &times; {item.quantity}
                        {item.variant_snapshot?.variant_name ? ` (${item.variant_snapshot.variant_name})` : ''}
                      </span>
                      <span className="font-semibold text-charcoal">{formatPaise(item.subtotal)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-charcoal/10 pt-3">
                  <span className="text-sm font-bold text-charcoal">
                    Total: {formatPaise(order.total_amount)}
                  </span>
                  <Link
                    to={`/track-order?order=${encodeURIComponent(order.order_number)}`}
                    className="text-xs font-semibold text-copper-dark hover:underline"
                  >
                    View Tracking Timeline &rarr;
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
