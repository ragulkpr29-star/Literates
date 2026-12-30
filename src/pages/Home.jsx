import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  MapPin,
  ShieldCheck,
  Sparkles,
  Award,
} from 'lucide-react';
import {
  fetchCategories,
  fetchProducts,
  fetchTestimonials,
} from '../services/catalogueService';
import ProductCard from '../components/products/ProductCard';
import { ProductGridSkeleton } from '../components/common/LoadingSkeletons';

const WHY_CHOOSE = [
  {
    icon: Sparkles,
    title: 'Personalized Creations',
    description: 'Tailored with your photographs, names, dates, and heartfelt notes.',
  },
  {
    icon: Award,
    title: 'Quality Products',
    description: 'Carefully finished wood, clear cast acrylic, ceramic, and archival prints.',
  },
  {
    icon: Heart,
    title: 'Made With Care',
    description: 'Every layout is prepared thoughtfully in our Vijayamangalam studio.',
  },
  {
    icon: MapPin,
    title: 'Delivery Across Tamil Nadu',
    description: 'Safely packed customized gifts shipped to towns and cities across the state.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Online Payments',
    description: 'Verified Razorpay Checkout with server-side signature confirmation.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Choose your favourite product',
    description: 'Explore photo frames, acrylic keepsakes, lamps, mugs, and gift sets.',
  },
  {
    step: '02',
    title: 'Upload your photo & personalize',
    description: 'Add your image securely, choose your preferred size, and include your message.',
  },
  {
    step: '03',
    title: 'Place your order & receive it',
    description: 'Pay securely through Razorpay and track your customized gift step by step.',
  },
];

const GALLERY_ITEMS = [
  { src: '/images/products/customized-wall-clock.jpg', caption: 'Wall Clocks' },
  { src: '/images/products/personalized-led-name-lamp.jpg', caption: 'LED Name Lamps' },
  { src: '/images/products/customized-wall-hanging.jpg', caption: 'Wall Hangings' },
  { src: '/images/products/personalized-photo-cushion.jpg', caption: 'Photo Cushions' },
  { src: '/images/products/acrylic-photo-keychain.jpg', caption: 'Acrylic Keychains' },
  { src: '/images/products/personalized-scrapbook.jpg', caption: 'Scrapbooks' },
];

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCategories(),
      fetchProducts({ featuredOnly: true }),
      fetchTestimonials(),
    ])
      .then(([cats, prods, tests]) => {
        if (!active) return;
        setCategories(cats);
        setBestSellers(prods.slice(0, 8));
        setTestimonials(tests);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load storefront catalogue.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="lg:grid lg:min-h-[620px] lg:grid-cols-2">
        <div className="flex items-center px-4 py-14 sm:px-6 lg:py-16 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))] lg:pr-14">
          <div>
            <h1 className="font-display text-[2.6rem] font-semibold leading-[1.06] text-forest sm:text-6xl xl:text-[4.25rem]">
              Every gift tells a story.{' '}
              <span className="font-normal italic text-copper-dark">Make yours personal.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-charcoal/80 sm:text-lg">
              Photo frames, engraved acrylic and keepsakes, made to order with your photographs, names and dates.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/shop" className="btn-accent px-7 py-3.5">
                Explore Gifts
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/categories" className="btn-outline px-7 py-3.5">
                Customize Your Gift
              </Link>
            </div>
            <p className="mt-9 flex items-center gap-2 text-sm text-charcoal/75">
              <MapPin className="h-4 w-4 shrink-0 text-copper-dark" />
              Made in Vijayamangalam, Erode. Delivered across Tamil Nadu.
            </p>
          </div>
        </div>
        <div className="relative aspect-[4/3] lg:aspect-auto">
          <img
            src="/images/hero-gifts.jpg"
            alt="Walnut photo frame, engraved name lamp, acrylic stand and ribboned gift box on a linen table"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
      </section>

      {/* Section 4: Shop by Category */}
      <section className="container-brand py-16 sm:py-20">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-3xl font-semibold text-forest sm:text-4xl">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:text-copper-dark"
          >
            View all categories
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${encodeURIComponent(cat.slug)}`}
              className="group"
            >
              <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-sand">
                <img
                  src={cat.image_url || '/images/cat-photo-frames.jpg'}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="pt-3.5">
                <h3 className="font-display text-lg font-semibold leading-tight text-charcoal group-hover:text-copper-dark">
                  {cat.name}
                </h3>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-charcoal/60 group-hover:text-forest">
                  Explore
                  <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 5: Best Sellers */}
      <section className="border-y border-charcoal/10 bg-sand/60 py-16 sm:py-20">
        <div className="container-brand">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-3xl font-semibold text-forest sm:text-4xl">
                Best Sellers
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:text-copper-dark"
            >
              Shop all 25+ gifts
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {error && (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <div className="mt-8">
            {loading ? (
              <ProductGridSkeleton count={8} />
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
                {bestSellers.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 6: Why Choose Literates */}
      <section className="container-brand py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-3xl font-semibold text-forest sm:text-4xl">
              Why choose LITERATES?
            </h2>
            <p className="mt-4 max-w-sm text-base leading-relaxed text-charcoal/75">
              Thoughtful personalization, careful craftsmanship and transparent online ordering.
            </p>
          </div>
          <ul className="divide-y divide-charcoal/15 border-y border-charcoal/15 lg:col-span-8">
            {WHY_CHOOSE.map(({ icon: Icon, title, description }) => (
              <li key={title} className="grid grid-cols-[2rem_1fr] gap-x-4 gap-y-1 py-5 sm:grid-cols-[2rem_15rem_1fr]">
                <Icon className="mt-0.5 h-5 w-5 text-copper-dark" />
                <h3 className="font-display text-lg font-medium text-charcoal">{title}</h3>
                <p className="col-start-2 text-sm leading-relaxed text-charcoal/75 sm:col-start-3">{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Section 7: How Customization Works (Selective Dark Editorial Section) */}
      <section className="bg-forest py-16 text-ivory sm:py-20">
        <div className="container-brand">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-semibold text-ivory sm:text-4xl">
              How Customization Works
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map(({ step, title, description }) => (
              <div
                key={step}
                className="relative border-t border-copper pt-6"
              >
                <span className="font-display text-3xl font-semibold text-copper-light">{step}</span>
                <h3 className="mt-4 font-display text-xl font-semibold text-ivory">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ivory/85">{description}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link to="/shop" className="btn-accent px-8 py-3.5">
              Start Personalizing
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Section 8: Customer Testimonials (Transparent about sample entries) */}
      {testimonials.length > 0 && (
        <section className="container-brand py-16 sm:py-20">
          <div className="flex flex-col items-center text-center">
            <h2 className="font-display text-3xl font-semibold text-forest sm:text-4xl">
              Kind Words &amp; Memories
            </h2>
            {testimonials.some((t) => t.is_sample) && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-[11px] font-medium text-amber-900">
                Sample preview content shown for development — not published as verified reviews.
              </p>
            )}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <blockquote
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-charcoal/10 bg-white p-6 shadow-card"
              >
                <div>
                  {t.is_sample && (
                    <span className="mb-3 inline-block rounded-full bg-sand px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-forest">
                      Sample Content
                    </span>
                  )}
                  <p className="font-display text-lg italic leading-relaxed text-charcoal">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>
                <footer className="mt-5 border-t border-charcoal/10 pt-3.5">
                  <p className="text-sm font-semibold text-charcoal">{t.author_name}</p>
                  {t.city && <p className="text-xs text-charcoal/55">{t.city}, Tamil Nadu</p>}
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {/* Section 9: Gallery */}
      <section className="border-t border-charcoal/10 bg-sand-soft/70 py-16 sm:py-20">
        <div className="container-brand">
          <div className="flex flex-col items-center text-center">
            <h2 className="font-display text-3xl font-semibold text-forest sm:text-4xl">
              Crafted at LITERATES
            </h2>
            <p className="mt-2 max-w-lg text-sm text-charcoal/65">
              A glimpse into our personalized frames, acrylic designs, lamps, and gift keepsakes.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {GALLERY_ITEMS.map((item) => (
              <Link
                key={item.caption}
                to="/shop"
                className="group relative aspect-square overflow-hidden rounded-2xl bg-sand"
              >
                <img
                  src={item.src}
                  alt={item.caption}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-forest/90 px-3 py-2">
                  <p className="text-[11px] font-medium text-ivory">{item.caption}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
