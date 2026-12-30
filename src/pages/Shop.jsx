import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, Gift } from 'lucide-react';
import { fetchCategories, fetchProducts } from '../services/catalogueService';
import ProductCard from '../components/products/ProductCard';
import { ProductGridSkeleton } from '../components/common/LoadingSkeletons';
import EmptyState from '../components/common/EmptyState';
import { getEffectivePrice } from '../utils/formatters';

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get('category') || '';
  const initialSearch = searchParams.get('search') || '';

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [sortBy, setSortBy] = useState('featured');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSearchInput(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      fetchCategories(),
      fetchProducts({
        categorySlug: activeCategory || null,
        search: initialSearch,
      }),
    ])
      .then(([cats, prods]) => {
        if (!active) return;
        setCategories(cats);
        setProducts(prods);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Could not load products.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeCategory, initialSearch]);

  const sortedProducts = useMemo(() => {
    const list = [...products];
    switch (sortBy) {
      case 'price_asc':
        return list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
      case 'price_desc':
        return list.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
      case 'name':
        return list.sort((a, b) => a.name.localeCompare(b.name));
      default:
        return list;
    }
  }, [products, sortBy]);

  const updateParams = (nextCategory, nextSearch) => {
    const params = new URLSearchParams();
    if (nextCategory) params.set('category', nextCategory);
    if (nextSearch?.trim()) params.set('search', nextSearch.trim());
    setSearchParams(params);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateParams(activeCategory, searchInput);
  };

  const clearFilters = () => {
    setSearchInput('');
    setSortBy('featured');
    setSearchParams({});
  };

  const currentCatObj = categories.find((c) => c.slug === activeCategory);

  return (
    <div className="container-brand py-10 sm:py-14">
      {/* Header */}
      <div className="border-b border-charcoal/10 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
          LITERATES Catalogue
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold text-charcoal sm:text-4xl">
          {currentCatObj ? currentCatObj.name : 'All Customized Gifts'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-charcoal/65 sm:text-base">
          {currentCatObj?.description ||
            'Browse our full collection of personalized photo frames, acrylic gifts, home decor, accessories, and special occasion keepsakes.'}
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Category Chips */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => updateParams('', initialSearch)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              !activeCategory
                ? 'bg-forest text-ivory'
                : 'border border-charcoal/15 bg-white text-charcoal/75 hover:border-charcoal/40'
            }`}
          >
            All Products
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParams(cat.slug, initialSearch)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                activeCategory === cat.slug
                  ? 'bg-copper-dark text-ivory'
                  : 'border border-charcoal/15 bg-white text-charcoal/75 hover:border-copper/40'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Search & Sort */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search gifts..."
              className="input-brand rounded-full pl-10 pr-4"
            />
          </form>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-charcoal/50" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-brand w-auto rounded-full py-2 pr-8 text-xs font-medium"
              aria-label="Sort products"
            >
              <option value="featured">Featured First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name: A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active filter count */}
      <div className="mt-5 flex items-center justify-between text-xs text-charcoal/60">
        <span>
          {loading ? 'Loading gifts...' : `${sortedProducts.length} product${sortedProducts.length === 1 ? '' : 's'} found`}
        </span>
        {(activeCategory || initialSearch) && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 font-semibold text-copper-dark hover:underline"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Results Grid */}
      <div className="mt-6">
        {loading ? (
          <ProductGridSkeleton count={8} />
        ) : sortedProducts.length === 0 ? (
          <EmptyState
            icon={Gift}
            title="No matching gifts found"
            description="Try a different keyword or clear your category filter to explore all personalized gifts."
            actionLabel="View All Products"
            onAction={clearFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {sortedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
