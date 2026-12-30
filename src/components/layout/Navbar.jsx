import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Search,
  ShoppingBag,
  User,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop' },
  { to: '/categories', label: 'Categories' },
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const { itemCount } = useCart();
  const { user, isAdmin } = useAuth();
  const { settings } = useStore();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    if (q) {
      navigate(`/shop?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/shop');
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full">
      {/* Announcement Bar */}
      <div className="bg-sand px-4 py-2 text-center text-xs font-medium text-forest">
        {settings.announcement_text ||
          'Make Every Moment Memorable – Customized Gifts Delivered Across Tamil Nadu!'}
      </div>

      {/* Main Sticky Navigation */}
      <div className="bg-forest text-ivory">
        <div className="container-brand flex h-16 items-center justify-between gap-2 sm:gap-4 lg:h-20">
          <div className="-ml-2 flex items-center gap-1 sm:gap-3 lg:ml-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ivory hover:bg-pine lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="shrink-0" aria-label="LITERATES Home">
              <BrandLogo variant="dark" />
            </Link>
          </div>

          <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `relative py-1 text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-copper-light after:absolute after:-bottom-0.5 after:left-0 after:h-[2px] after:w-full after:bg-copper'
                      : 'text-ivory/85 hover:text-ivory'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ivory/85 transition-colors hover:bg-pine hover:text-ivory"
              aria-label="Search gifts"
            >
              <Search className="h-[19px] w-[19px]" />
            </button>

            {isAdmin && (
              <Link
                to="/admin"
                className="hidden items-center gap-1.5 rounded-full border border-copper-light/50 px-3 py-1.5 text-xs font-semibold text-copper-light transition-colors hover:bg-pine hover:text-ivory sm:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}

            <Link
              to={user ? '/my-orders' : '/account'}
              className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full text-ivory/85 transition-colors hover:bg-pine hover:text-ivory"
              aria-label="Account"
              title={user ? 'My Account & Orders' : 'Sign In / Account'}
            >
              <User className="h-[19px] w-[19px]" />
            </Link>

            <Link
              to="/cart"
              className="relative inline-flex h-10 items-center gap-2 rounded-xl bg-copper px-3.5 text-xs font-semibold text-[#0F2A22] transition-colors hover:bg-copper-light sm:px-4"
              aria-label={`Shopping cart with ${itemCount} items`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-forest px-1.5 text-[11px] font-bold text-ivory">
                {itemCount}
              </span>
            </Link>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-charcoal/10 bg-ivory px-4 py-3 text-charcoal">
            <form onSubmit={handleSearchSubmit} className="container-brand flex max-w-2xl items-center gap-2">
              <Search className="h-4 w-4 shrink-0 text-charcoal/45" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search photo frames, acrylic lamps, mugs, couple gifts..."
                autoFocus
                className="w-full border-none bg-transparent py-1.5 text-sm text-charcoal placeholder:text-charcoal/40 focus:outline-none focus:ring-0"
              />
              <button type="submit" className="btn-primary px-4 py-2 text-xs">
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-full p-1.5 text-charcoal/50 hover:bg-charcoal/5 hover:text-charcoal"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div
            className="absolute inset-0 bg-charcoal/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative flex h-full w-80 max-w-[85vw] flex-col bg-ivory shadow-2xl">
            <div className="flex items-center justify-between border-b border-charcoal/10 px-5 py-4">
              <BrandLogo compact />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-2 text-charcoal/70 hover:bg-charcoal/5"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="border-b border-charcoal/10 p-4">
              <div className="flex items-center gap-2 rounded-full border border-charcoal/15 bg-white px-3.5 py-2">
                <Search className="h-4 w-4 text-charcoal/45" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search gifts..."
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
              </div>
            </form>

            <nav className="flex-1 overflow-y-auto px-4 py-4">
              <ul className="space-y-1">
                {NAV_LINKS.map((link) => (
                  <li key={link.to}>
                    <NavLink
                      to={link.to}
                      end={link.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `block rounded-xl px-4 py-2.5 text-sm font-medium ${
                          isActive
                            ? 'bg-sand text-forest'
                            : 'text-charcoal/80 hover:bg-charcoal/5'
                        }`
                      }
                    >
                      {link.label}
                    </NavLink>
                  </li>
                ))}
                <li>
                  <NavLink
                    to="/track-order"
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-xl px-4 py-2.5 text-sm font-medium text-charcoal/80 hover:bg-charcoal/5"
                  >
                    Track Order
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to={user ? '/my-orders' : '/account'}
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-xl px-4 py-2.5 text-sm font-medium text-charcoal/80 hover:bg-charcoal/5"
                  >
                    {user ? 'My Orders & Account' : 'Sign In / Create Account'}
                  </NavLink>
                </li>
                {isAdmin && (
                  <li>
                    <NavLink
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="mt-2 flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-ivory"
                    >
                      <ShieldCheck className="h-4 w-4 text-copper-light" />
                      Admin Dashboard
                    </NavLink>
                  </li>
                )}
              </ul>
            </nav>

            <div className="border-t border-charcoal/10 p-4 text-xs text-charcoal/60">
              {settings.address}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
