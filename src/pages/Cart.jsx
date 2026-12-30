import { Link } from 'react-router-dom';
import {
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  ArrowRight,
  Lock,
  Image as ImageIcon,
  Truck,
} from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { formatPaise } from '../utils/formatters';
import EmptyState from '../components/common/EmptyState';

export default function Cart() {
  const {
    items,
    subtotal,
    shippingAmount,
    totalAmount,
    freeThreshold,
    amountToFreeShipping,
    updateQuantity,
    removeItem,
  } = useCart();

  if (items.length === 0) {
    return (
      <div className="container-brand py-14 sm:py-20">
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping cart is empty"
          description="Explore our customized photo frames, acrylic gifts, lamps, and keepsake boxes to start creating something meaningful."
          actionLabel="Explore Gifts"
          actionTo="/shop"
        />
      </div>
    );
  }

  const progressPct = freeThreshold > 0
    ? Math.min(100, Math.round((subtotal / freeThreshold) * 100))
    : 100;

  return (
    <div className="container-brand py-10 sm:py-14">
      <div className="border-b border-charcoal/10 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
          Review Selections
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-charcoal">
          Shopping Cart
        </h1>
      </div>

      {/* Free Shipping Indicator */}
      {freeThreshold > 0 && (
        <div className="mt-6 rounded-2xl border border-copper-light/30 bg-sand-soft/70 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-forest sm:text-sm">
            <Truck className="h-4 w-4 text-copper-dark" />
            {amountToFreeShipping > 0 ? (
              <span>
                Add <strong>{formatPaise(amountToFreeShipping)}</strong> more to qualify for free shipping across Tamil Nadu!
              </span>
            ) : (
              <span className="text-emerald-800">
                You qualify for free standard shipping across Tamil Nadu.
              </span>
            )}
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-charcoal/10">
            <div
              className="h-full rounded-full bg-copper-dark transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Line Items */}
        <div className="space-y-4 lg:col-span-8">
          {items.map((item) => {
            const cust = item.customizationData || {};
            const hasCustText = Boolean(cust.name || cust.message || cust.design || cust.notes);

            return (
              <div
                key={item.lineId}
                className="flex flex-col gap-4 rounded-2xl border border-charcoal/10 bg-white p-4 shadow-card sm:flex-row sm:p-5"
              >
                <Link
                  to={`/product/${item.slug}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-sand-soft sm:h-28 sm:w-28"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                </Link>

                <div className="flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        to={`/product/${item.slug}`}
                        className="font-display text-lg font-semibold text-charcoal hover:text-copper-dark"
                      >
                        {item.name}
                      </Link>
                      {item.variantName && (
                        <p className="mt-0.5 text-xs font-medium text-charcoal/60">
                          Size / Variation: <strong className="text-charcoal">{item.variantName}</strong>
                        </p>
                      )}
                    </div>

                    <p className="text-base font-bold text-charcoal">
                      {formatPaise(item.unitPrice * item.quantity)}
                    </p>
                  </div>

                  {/* Preserved Customization Summary */}
                  {(hasCustText || item.uploadedImageReference || item.uploadedFileName) && (
                    <div className="mt-3 space-y-1 rounded-xl border border-charcoal/10 bg-sand-soft/45 p-3 text-xs text-charcoal/75">
                      {(item.uploadedImageReference || item.uploadedFileName) && (
                        <div className="flex items-center gap-2 font-medium text-forest">
                          {item.photoPreviewUrl ? (
                            <img
                              src={item.photoPreviewUrl}
                              alt="Custom upload"
                              className="h-7 w-7 rounded-md object-cover"
                            />
                          ) : (
                            <ImageIcon className="h-4 w-4 text-copper-dark" />
                          )}
                          <span className="truncate">
                            Photo attached: {item.uploadedFileName || 'Private upload'}
                          </span>
                        </div>
                      )}
                      {cust.design && (
                        <p>
                          <span className="font-semibold text-charcoal">Design:</span> {cust.design}
                        </p>
                      )}
                      {cust.name && (
                        <p>
                          <span className="font-semibold text-charcoal">Name / Title:</span> {cust.name}
                        </p>
                      )}
                      {cust.message && (
                        <p>
                          <span className="font-semibold text-charcoal">Message:</span> {cust.message}
                        </p>
                      )}
                      {cust.notes && (
                        <p>
                          <span className="font-semibold text-charcoal">Notes:</span> {cust.notes}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                    <div className="inline-flex items-center rounded-full border border-charcoal/15 bg-ivory px-1.5 py-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.lineId, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-charcoal hover:bg-charcoal/5 disabled:opacity-35"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[28px] text-center text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.lineId, item.quantity + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-charcoal hover:bg-charcoal/5"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="text-xs text-charcoal/55">
                      {formatPaise(item.unitPrice)} each
                    </span>

                    <button
                      type="button"
                      onClick={() => removeItem(item.lineId)}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-forest hover:text-copper-dark"
          >
            &larr; Continue Shopping
          </Link>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4">
          <div className="space-y-5 rounded-2xl border-t-4 border-copper bg-sand p-6 lg:sticky lg:top-32">
            <h2 className="font-display text-xl font-semibold text-charcoal">
              Order Summary
            </h2>

            <dl className="space-y-2.5 border-y border-charcoal/10 py-4 text-sm">
              <div className="flex justify-between text-charcoal/75">
                <dt>Subtotal</dt>
                <dd className="font-semibold text-charcoal">{formatPaise(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-charcoal/75">
                <dt>Shipping (Tamil Nadu)</dt>
                <dd className="font-semibold text-charcoal">
                  {shippingAmount === 0 ? 'FREE' : formatPaise(shippingAmount)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-charcoal/10 pt-3 text-base font-bold text-charcoal">
                <dt>Estimated Total</dt>
                <dd>{formatPaise(totalAmount)}</dd>
              </div>
            </dl>

            <p className="text-[11px] leading-relaxed text-charcoal/55">
              Final payable amounts are securely verified and recalculated on the server before Razorpay Checkout opens.
            </p>

            <Link to="/checkout" className="btn-accent w-full py-3.5">
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-charcoal/55">
              <Lock className="h-3.5 w-3.5 text-copper-dark" />
              Secure Razorpay Payments
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
