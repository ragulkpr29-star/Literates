import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { fetchCategories, fetchProducts } from '../services/catalogueService';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), fetchProducts()])
      .then(([cats, prods]) => {
        if (!active) return;
        const map = {};
        prods.forEach((p) => {
          const slug = p.category?.slug;
          if (slug) map[slug] = (map[slug] || 0) + 1;
        });
        setCategories(cats);
        setCounts(map);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="container-brand py-10 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
          Explore by Collection
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold text-charcoal sm:text-4xl">
          Gift Categories
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal/65 sm:text-base">
          Choose a category below to customize photo frames, acrylic keepsakes, personalized home decor, everyday accessories, and curated occasion hampers.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton h-80 rounded-3xl" />
            ))
          : categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                className="group overflow-hidden rounded-3xl border border-charcoal/10 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
              >
                <div className="aspect-[4/3] overflow-hidden bg-sand-soft">
                  <img
                    src={cat.image_url || '/images/cat-photo-frames.jpg'}
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-charcoal group-hover:text-copper-dark">
                      {cat.name}
                    </h2>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-forest">
                      {counts[cat.slug] || 0} items
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
                    {cat.description}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-charcoal group-hover:text-copper-dark">
                    Browse Collection
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
      </div>
    </div>
  );
}
