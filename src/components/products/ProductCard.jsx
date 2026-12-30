import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Star } from 'lucide-react';
import {
  computeDiscountPercent,
  formatPaise,
  getEffectivePrice,
  getOriginalPrice,
  getPrimaryImage,
} from '../../utils/formatters';
import { useCart } from '../../contexts/CartContext';
import { useToast } from '../../contexts/ToastContext';

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const firstVariant = Array.isArray(product.variants) && product.variants.length > 0
    ? product.variants[0]
    : null;

  const effectivePrice = getEffectivePrice(product, firstVariant);
  const originalPrice = getOriginalPrice(product, firstVariant);
  const discountPct = computeDiscountPercent(originalPrice, effectivePrice);
  const image = getPrimaryImage(product);

  // Show rating strictly when genuine approved review records exist
  const approvedReviews = Array.isArray(product.reviews)
    ? product.reviews.filter((r) => r.rating >= 1 && r.rating <= 5)
    : [];
  const averageRating = approvedReviews.length > 0
    ? approvedReviews.reduce((sum, r) => sum + Number(r.rating), 0) / approvedReviews.length
    : null;

  const schema = product.customization_schema || {};
  const requiresCustomization = Boolean(
    schema.photo?.required || schema.name?.required || schema.message?.required || schema.design?.required
  );

  const handleQuickAdd = () => {
    // If product requires personalization (photo/name/message), route to customization page
    if (requiresCustomization) {
      navigate(`/product/${product.slug}`);
      return;
    }

    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image,
      variantId: firstVariant?.id || null,
      variantName: firstVariant?.variant_name || '',
      unitPrice: effectivePrice,
      originalPrice,
      quantity: 1,
      customizationData: {},
    });
    showToast(`Added "${product.name}" to your cart.`, 'success');
  };

  return (
    <article className="group flex flex-col">
      <Link
        to={`/product/${product.slug}`}
        className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-sand"
      >
        <img
          src={image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        {discountPct > 0 && (
          <span className="absolute left-3 top-3 rounded-lg bg-ivory px-2 py-1 text-[11px] font-semibold text-copper-dark">
            {discountPct}% off
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col pt-4">
        <Link
          to={`/product/${product.slug}`}
          className="font-display text-lg font-medium leading-snug text-charcoal transition-colors group-hover:text-copper-dark"
        >
          {product.name}
        </Link>
        {product.category?.name && (
          <span className="mt-0.5 text-xs text-charcoal/65">{product.category.name}</span>
        )}

        {averageRating !== null && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-charcoal/70">
            <Star className="h-3.5 w-3.5 fill-copper text-copper" />
            <span className="font-semibold">{averageRating.toFixed(1)}</span>
            <span>({approvedReviews.length})</span>
          </div>
        )}

        <div className="mt-2.5 flex items-baseline gap-2">
          {firstVariant && <span className="text-xs text-charcoal/65">From</span>}
          <span className="text-base font-semibold text-forest">{formatPaise(effectivePrice)}</span>
          {discountPct > 0 && (
            <span className="text-xs text-charcoal/60 line-through">{formatPaise(originalPrice)}</span>
          )}
        </div>

        <div className="mt-auto pt-4">
          <button
            type="button"
            onClick={handleQuickAdd}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-forest/30 px-3 py-2.5 text-sm font-semibold text-forest transition-colors hover:border-forest hover:bg-forest hover:text-ivory"
          >
            <ShoppingBag className="h-4 w-4" />
            {requiresCustomization ? 'Customize' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
