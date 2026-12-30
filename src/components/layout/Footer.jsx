import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone, ShieldCheck } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { useStore } from '../../contexts/StoreContext';

export default function Footer() {
  const { settings } = useStore();
  const socials = settings.social_links || {};
  const hasSocials = Boolean(socials.instagram || socials.facebook || socials.whatsapp);

  return (
    <footer className="bg-forest text-ivory">
      <div className="gold-rule" />
      <div className="container-brand py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <BrandLogo variant="dark" />
            <p className="max-w-xs text-sm leading-relaxed text-ivory/85">
              {settings.business_tagline || 'Customized Gifts & Personalized Creations'}. Thoughtfully personalized photo frames, acrylic keepsakes, and gifts delivered across Tamil Nadu.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-copper-light/30 bg-pine px-3 py-1 text-[11px] font-medium text-copper-light">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secured by Razorpay Checkout
            </div>
          </div>

          {/* Explore Links */}
          <div>
            <h3 className="font-display text-lg font-medium text-copper-light">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-ivory/80">
              <li><Link to="/" className="hover:text-ivory transition-colors">Home</Link></li>
              <li><Link to="/shop" className="hover:text-ivory transition-colors">Shop All Gifts</Link></li>
              <li><Link to="/categories" className="hover:text-ivory transition-colors">Categories</Link></li>
              <li><Link to="/track-order" className="hover:text-ivory transition-colors">Track Your Order</Link></li>
              <li><Link to="/my-orders" className="hover:text-ivory transition-colors">My Orders</Link></li>
              <li><Link to="/about" className="hover:text-ivory transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-ivory transition-colors">Contact Us</Link></li>
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h3 className="font-display text-lg font-medium text-copper-light">
              Policies
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-ivory/80">
              <li><Link to="/shipping-policy" className="hover:text-ivory transition-colors">Shipping &amp; Delivery Policy</Link></li>
              <li><Link to="/refund-policy" className="hover:text-ivory transition-colors">Cancellation &amp; Refund Policy</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-ivory transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-ivory transition-colors">Terms &amp; Conditions</Link></li>
            </ul>
          </div>

          {/* Studio Address & Contact */}
          <div>
            <h3 className="font-display text-lg font-medium text-copper-light">
              Visit &amp; Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-ivory/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-copper-light" />
                <span>{settings.address || 'R.S. Road, Vijayamangalam, Erode, Tamil Nadu, India'}</span>
              </li>
              {settings.contact_email ? (
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-copper-light" />
                  <a href={`mailto:${settings.contact_email}`} className="hover:text-ivory">
                    {settings.contact_email}
                  </a>
                </li>
              ) : null}
              {settings.contact_phone ? (
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-copper-light" />
                  <a href={`tel:${settings.contact_phone}`} className="hover:text-ivory">
                    {settings.contact_phone}
                  </a>
                </li>
              ) : null}
              {!settings.contact_email && !settings.contact_phone && (
                <li className="text-xs leading-relaxed text-ivory/80">
                  Have a customization question? Reach us directly via our{' '}
                  <Link to="/contact" className="text-sand underline underline-offset-2 hover:text-ivory">
                    Contact page
                  </Link>
                  .
                </li>
              )}
            </ul>

            {hasSocials && (
              <div className="mt-5 flex flex-wrap gap-3 text-xs font-medium">
                {socials.instagram && (
                  <a
                    href={socials.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-ivory/20 px-3 py-1 hover:border-copper hover:text-copper-light"
                  >
                    Instagram
                  </a>
                )}
                {socials.facebook && (
                  <a
                    href={socials.facebook}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-ivory/20 px-3 py-1 hover:border-copper hover:text-copper-light"
                  >
                    Facebook
                  </a>
                )}
                {socials.whatsapp && (
                  <a
                    href={socials.whatsapp}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-ivory/20 px-3 py-1 hover:border-copper hover:text-copper-light"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-ivory/10 pt-6 text-xs text-ivory/80 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} {settings.business_name} – {settings.business_subtitle}. All rights reserved.
          </p>
          <p>Delivering customized creations across Tamil Nadu.</p>
        </div>
      </div>
    </footer>
  );
}
