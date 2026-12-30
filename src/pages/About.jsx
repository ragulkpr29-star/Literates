import { Link } from 'react-router-dom';
import { MapPin, Heart, Sparkles, ShieldCheck, ArrowRight } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';

export default function About() {
  const { settings } = useStore();

  return (
    <div>
      <section className="border-b border-charcoal/10 bg-sand-soft py-16 sm:py-20">
        <div className="container-brand grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
              Our Story
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-charcoal sm:text-4xl">
              LITERATES – <span className="italic text-forest">Art Emporium</span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-charcoal/75 sm:text-base">
              Based in Vijayamangalam, Erode, Tamil Nadu, LITERATES – Art Emporium is an independent customized gift studio dedicated to transforming everyday memories into lasting personalized keepsakes.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-charcoal/75 sm:text-base">
              From classic wooden photo frames and crystal-clear acrylic name plates to warm LED lamps, photo mugs, cushions, and curated gift hampers, each item is customized individually to reflect the names, photographs, and messages that matter most to you.
            </p>
            <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-forest">
              <MapPin className="h-4 w-4 text-copper-dark" />
              {settings.address}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-charcoal/10 bg-white shadow-editorial">
              <img
                src="/images/hero-gifts.jpg"
                alt="LITERATES personalized gift creations"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="container-brand py-16">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="card-surface p-6">
            <Sparkles className="h-6 w-6 text-copper-dark" />
            <h2 className="mt-4 font-display text-xl font-semibold text-charcoal">
              Made for Your Story
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/70">
              Every order is personalized using the exact photograph, caption, and layout preferences you submit online.
            </p>
          </div>
          <div className="card-surface p-6">
            <Heart className="h-6 w-6 text-copper-dark" />
            <h2 className="mt-4 font-display text-xl font-semibold text-charcoal">
              Careful Presentation
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/70">
              Each piece is inspected and packed securely before dispatch so it arrives ready to gift across Tamil Nadu.
            </p>
          </div>
          <div className="card-surface p-6">
            <ShieldCheck className="h-6 w-6 text-copper-dark" />
            <h2 className="mt-4 font-display text-xl font-semibold text-charcoal">
              Private &amp; Secure
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/70">
              Customer photographs are stored privately and online payments are processed and verified through Razorpay.
            </p>
          </div>
        </div>

        <div className="mt-12 text-center">
          <Link to="/shop" className="btn-accent px-8 py-3.5">
            Explore Our Gifts
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
