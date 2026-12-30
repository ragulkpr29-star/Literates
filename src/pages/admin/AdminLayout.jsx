import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  CreditCard,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowLeft,
  ShieldAlert,
} from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import { useAuth } from '../../contexts/AuthContext';
import { PageLoader } from '../../components/common/LoadingSkeletons';
import { isSupabaseConfigured } from '../../lib/supabase';

const ADMIN_NAV = [
  { to: '/admin', icon: LayoutDashboard, label: 'Overview', end: true },
  { to: '/admin/products', icon: Package, label: 'Products & Categories' },
  { to: '/admin/orders', icon: ShoppingBag, label: 'Orders' },
  { to: '/admin/payments', icon: CreditCard, label: 'Payments & Refunds' },
  { to: '/admin/customers', icon: Users, label: 'Customers & Inbox' },
  { to: '/admin/settings', icon: Settings, label: 'Store Settings' },
];

export default function AdminLayout() {
  const { user, loading, isAdmin, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) return <PageLoader />;

  if (!isSupabaseConfigured || !user || !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 text-center">
        <div className="max-w-md rounded-3xl border border-charcoal/10 bg-white p-8 shadow-editorial">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sand text-copper-dark">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-semibold text-charcoal">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
            {!isSupabaseConfigured
              ? 'Connect your Supabase project in .env and configure an admin role in profiles/app_metadata to access the Admin Dashboard.'
              : !user
              ? 'Please sign in with an authorized administrator account to continue.'
              : 'Your current account does not have administrator permissions.'}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {!user && isSupabaseConfigured && (
              <Link to="/account" className="btn-accent">
                Sign In
              </Link>
            )}
            <Link to="/" className="btn-outline">
              Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-forest text-ivory">
      <div className="flex items-center justify-between border-b border-ivory/10 px-5 py-5">
        <BrandLogo variant="dark" compact />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-ivory/60 hover:bg-ivory/10 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-copper-light">
        Admin Console
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {ADMIN_NAV.map(({ to, icon: Icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-pine text-ivory shadow-[inset_3px_0_0_#BD805B]'
                  : 'text-ivory/75 hover:bg-pine/60 hover:text-ivory'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-2 border-t border-ivory/10 p-4 text-xs">
        <p className="truncate text-ivory/75">{user.email}</p>
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-ivory/80 hover:bg-ivory/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          View Storefront
        </Link>
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-rose-300 hover:bg-rose-500/15"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-charcoal/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative h-full w-64 max-w-[80vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-charcoal/10 bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-charcoal hover:bg-charcoal/5"
            aria-label="Open admin menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-lg font-semibold text-charcoal">
            LITERATES Admin
          </span>
          <Link to="/" className="text-xs font-semibold text-copper-dark">
            Store
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
