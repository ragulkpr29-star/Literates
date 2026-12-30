import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  Upload,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import {
  fetchProductBySlug,
  submitProductReview,
} from '../services/catalogueService';
import { uploadCustomerPhoto } from '../services/uploadService';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  computeDiscountPercent,
  formatDateOnly,
  formatPaise,
  getEffectivePrice,
  getOriginalPrice,
  getPrimaryImage,
} from '../utils/formatters';
import { validateImageFile } from '../utils/validation';
import { PageLoader } from '../components/common/LoadingSkeletons';
import { isSupabaseConfigured } from '../lib/supabase';

export default function ProductDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  // Customization fields
  const [customName, setCustomName] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [customDesign, setCustomDesign] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [formErrors, setFormErrors] = useState({});

  // Private photo upload state
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadedPhoto, setUploadedPhoto] = useState(null); // { objectPath, previewUrl, fileName }

  // Review state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setActiveImage(0);
    fetchProductBySlug(slug)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setError('Product not found.');
          return;
        }
        setProduct(data);
        if (Array.isArray(data.variants) && data.variants.length > 0) {
          setSelectedVariant(data.variants[0]);
        } else {
          setSelectedVariant(null);
        }
        const designOpts = data.customization_schema?.design?.options;
        if (Array.isArray(designOpts) && designOpts.length > 0) {
          setCustomDesign(designOpts[0]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load product.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) return <PageLoader />;

  if (error || !product) {
    return (
      <div className="container-brand py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-charcoal">
          {error || 'Product not found'}
        </h1>
        <Link to="/shop" className="btn-primary mt-6">
          Back to Shop
        </Link>
      </div>
    );
  }

  const schema = product.customization_schema || {};
  const effectivePrice = getEffectivePrice(product, selectedVariant);
  const originalPrice = getOriginalPrice(product, selectedVariant);
  const discountPct = computeDiscountPercent(originalPrice, effectivePrice);
  const availableStock = selectedVariant ? selectedVariant.stock_quantity : product.stock_quantity;
  const isOutOfStock = availableStock <= 0;
  const primaryImage = getPrimaryImage(product);
  const galleryImages = Array.isArray(product.images) && product.images.filter(Boolean).length > 0
    ? product.images.filter(Boolean)
    : [primaryImage];

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setUploadError(validation.error);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (!isSupabaseConfigured) {
      // Honest preview handling when backend storage isn't connected yet
      const localPreview = URL.createObjectURL(file);
      setUploadedPhoto({
        objectPath: null,
        previewUrl: localPreview,
        fileName: file.name,
        localOnly: true,
      });
      setUploadError(
        'Local preview only: connect Supabase Storage (.env) to securely upload customer photos to the private bucket.'
      );
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const result = await uploadCustomerPhoto(file, setUploadProgress);
      setUploadedPhoto(result);
      setFormErrors((prev) => ({ ...prev, photo: undefined }));
      showToast('Photo uploaded securely.', 'success');
    } catch (err) {
      setUploadError(err.message || 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePhoto = () => {
    if (uploadedPhoto?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(uploadedPhoto.previewUrl);
    }
    setUploadedPhoto(null);
    setUploadProgress(0);
    setUploadError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const validateCustomization = () => {
    const errs = {};
    if (schema.photo?.enabled && schema.photo?.required && !uploadedPhoto) {
      errs.photo = 'Please upload your photograph before adding to cart.';
    }
    if (schema.name?.enabled && schema.name?.required && !customName.trim()) {
      errs.name = `Please enter ${schema.name.label || 'the required name'}.`;
    }
    if (schema.message?.enabled && schema.message?.required && !customMessage.trim()) {
      errs.message = `Please enter ${schema.message.label || 'the required message'}.`;
    }
    if (schema.design?.enabled && schema.design?.required && !customDesign.trim()) {
      errs.design = 'Please choose a design option.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const buildCartPayload = () => {
    const customizationData = {};
    if (customName.trim()) customizationData.name = customName.trim();
    if (customMessage.trim()) customizationData.message = customMessage.trim();
    if (customDesign.trim()) customizationData.design = customDesign.trim();
    if (customNotes.trim()) customizationData.notes = customNotes.trim();

    return {
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: primaryImage,
      variantId: selectedVariant?.id || null,
      variantName: selectedVariant?.variant_name || '',
      unitPrice: effectivePrice,
      originalPrice,
      quantity,
      customizationData,
      uploadedImageReference: uploadedPhoto?.objectPath || null,
      uploadedFileName: uploadedPhoto?.fileName || '',
      photoPreviewUrl: uploadedPhoto?.previewUrl || null,
    };
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    if (uploading) {
      showToast('Please wait for your photo upload to finish.', 'info');
      return;
    }
    if (!validateCustomization()) {
      showToast('Please complete the required personalization fields.', 'error');
      return;
    }
    addItem(buildCartPayload());
    showToast(`Added "${product.name}" to your cart.`, 'success');
  };

  const handleBuyNow = () => {
    if (isOutOfStock || uploading) return;
    if (!validateCustomization()) {
      showToast('Please complete the required personalization fields.', 'error');
      return;
    }
    addItem(buildCartPayload());
    navigate('/cart');
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/account');
      return;
    }
    setReviewSubmitting(true);
    try {
      await submitProductReview({
        productId: product.id,
        userId: user.id,
        authorName: profile?.full_name || user.email.split('@')[0],
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewComment('');
      showToast('Thank you! Your review has been submitted for approval.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not submit review.', 'error');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const approvedReviews = Array.isArray(product.reviews) ? product.reviews : [];
  const avgRating = approvedReviews.length > 0
    ? approvedReviews.reduce((s, r) => s + Number(r.rating), 0) / approvedReviews.length
    : null;

  return (
    <div className="container-brand py-8 sm:py-12">
      {/* Breadcrumb */}
      <div className="mb-6 flex items-center gap-2 text-xs text-charcoal/60">
        <Link to="/shop" className="inline-flex items-center gap-1 hover:text-charcoal">
          <ArrowLeft className="h-3.5 w-3.5" />
          Shop
        </Link>
        {product.category && (
          <>
            <span>/</span>
            <Link
              to={`/shop?category=${encodeURIComponent(product.category.slug)}`}
              className="hover:text-charcoal"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="truncate font-medium text-charcoal">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Product Image Column */}
        <div className="lg:col-span-6">
          <div className="lg:sticky lg:top-32 space-y-4">
            <div className="relative overflow-hidden rounded-3xl border border-charcoal/10 bg-sand-soft shadow-card">
              <img
                src={galleryImages[activeImage] || primaryImage}
                alt={product.name}
                className="aspect-square w-full object-cover"
              />
              {discountPct > 0 && (
                <span className="absolute left-4 top-4 rounded-full bg-copper-dark px-3 py-1 text-xs font-bold text-ivory">
                  Save {discountPct}%
                </span>
              )}
            </div>
            {galleryImages.length > 1 && (
              <div className="flex gap-3 overflow-x-auto p-0.5 no-scrollbar">
                {galleryImages.map((src, idx) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    aria-label={`Show image ${idx + 1} of ${galleryImages.length}`}
                    aria-pressed={idx === activeImage}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                      idx === activeImage ? 'border-copper' : 'border-transparent hover:border-copper/50'
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            {product.material && (
              <div className="rounded-2xl border border-charcoal/10 bg-white px-5 py-3.5 text-xs text-charcoal/70">
                <span className="font-semibold uppercase tracking-wider text-charcoal/50">Material:</span>{' '}
                <span className="font-medium text-charcoal">{product.material}</span>
              </div>
            )}
          </div>
        </div>

        {/* Customization & Purchase Column */}
        <div className="lg:col-span-6">
          <div className="space-y-6">
            <div>
              {product.category?.name && (
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
                  {product.category.name}
                </p>
              )}
              <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold leading-tight text-charcoal">
                {product.name}
              </h1>

              {avgRating !== null && (
                <div className="mt-2 flex items-center gap-1.5 text-sm text-charcoal/75">
                  <Star className="h-4 w-4 fill-copper-light text-copper-light" />
                  <span className="font-semibold">{avgRating.toFixed(1)}</span>
                  <span className="text-charcoal/50">({approvedReviews.length} verified reviews)</span>
                </div>
              )}

              <div className="mt-4 flex items-baseline gap-3">
                <span className="text-3xl font-bold text-charcoal">
                  {formatPaise(effectivePrice)}
                </span>
                {discountPct > 0 && (
                  <span className="text-lg text-charcoal/45 line-through">
                    {formatPaise(originalPrice)}
                  </span>
                )}
                <span className="text-xs text-charcoal/55">Inclusive of GST (if applicable)</span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-charcoal/75">
                {product.description}
              </p>

              <p className={`mt-3 text-xs font-semibold ${isOutOfStock ? 'text-rose-600' : 'text-emerald-700'}`}>
                {isOutOfStock
                  ? 'Currently out of stock'
                  : `In stock (${availableStock} available)`}
              </p>
            </div>

            {/* Variants / Sizes */}
            {Array.isArray(product.variants) && product.variants.length > 0 && (
              <div>
                <p className="label-brand">Select Size / Variation</p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {product.variants.map((variant) => {
                    const isSelected = selectedVariant?.id === variant.id;
                    const vPrice = variant.discounted_price ?? variant.price;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariant(variant)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                          isSelected
                            ? 'border-copper bg-sand/60 ring-1 ring-copper'
                            : 'border-charcoal/15 bg-white hover:border-charcoal/40'
                        }`}
                      >
                        <p className="text-xs font-semibold text-charcoal">{variant.variant_name}</p>
                        <p className="mt-0.5 text-xs text-charcoal/65">{formatPaise(vPrice)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Customization Card */}
            <div className="space-y-5 rounded-3xl border border-charcoal/10 bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-center justify-between border-b border-charcoal/10 pb-3">
                <h2 className="font-display text-xl font-semibold text-charcoal">
                  Personalize Your Gift
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-forest">
                  <Lock className="h-3 w-3" />
                  Private Upload
                </span>
              </div>

              {/* Photo Upload */}
              {schema.photo?.enabled && (
                <div>
                  <label className="label-brand">
                    {schema.photo.label || 'Upload Your Photograph'}
                    {schema.photo.required && <span className="ml-1 text-copper-dark">*</span>}
                  </label>

                  {!uploadedPhoto ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        handlePhotoSelect({ target: { files: e.dataTransfer.files } });
                      }}
                      className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
                        dragOver
                          ? 'border-copper bg-sand'
                          : 'border-copper/60 bg-sand-soft hover:border-copper hover:bg-sand/70'
                      }`}
                    >
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-forest text-copper-light">
                        <Upload className="h-6 w-6" />
                      </span>
                      <p className="mt-2 text-sm font-semibold text-charcoal">
                        Drop your photo here, or click to browse
                      </p>
                      <p className="mt-1 text-xs text-charcoal/55">
                        JPG, JPEG, PNG, or WebP &bull; Maximum 8 MB &bull; Stored privately
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-4 rounded-2xl border border-charcoal/10 bg-sand-soft/40 p-3">
                      <img
                        src={uploadedPhoto.previewUrl}
                        alt="Uploaded preview"
                        className="h-20 w-20 rounded-xl object-cover shadow-sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-charcoal">
                          {uploadedPhoto.fileName}
                        </p>
                        {uploadedPhoto.objectPath ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Uploaded to private storage
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs font-medium text-amber-700">
                            Local preview attached
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1 rounded-full border border-charcoal/15 bg-white px-3 py-1 text-[11px] font-semibold text-charcoal hover:border-copper"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={handleRemovePhoto}
                            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />

                  {uploading && (
                    <div className="mt-3">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-charcoal/10">
                        <div
                          className="h-full rounded-full bg-copper-dark transition-all duration-200"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-charcoal/60">
                        Uploading securely... {uploadProgress}%
                      </p>
                    </div>
                  )}

                  {uploadError && (
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-800">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      {uploadError}
                    </p>
                  )}

                  {formErrors.photo && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">{formErrors.photo}</p>
                  )}
                </div>
              )}

              {/* Design / Finish Option */}
              {schema.design?.enabled && Array.isArray(schema.design.options) && (
                <div>
                  <label className="label-brand">
                    {schema.design.label || 'Design / Style'}
                    {schema.design.required && <span className="ml-1 text-copper-dark">*</span>}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {schema.design.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setCustomDesign(opt)}
                        className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                          customDesign === opt
                            ? 'border-forest bg-forest text-ivory'
                            : 'border-charcoal/15 bg-white text-charcoal/75 hover:border-forest'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {formErrors.design && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">{formErrors.design}</p>
                  )}
                </div>
              )}

              {/* Personalized Name */}
              {schema.name?.enabled && (
                <div>
                  <label htmlFor="custom-name" className="label-brand">
                    {schema.name.label || 'Personalized Name'}
                    {schema.name.required && <span className="ml-1 text-copper-dark">*</span>}
                  </label>
                  <input
                    id="custom-name"
                    type="text"
                    maxLength={schema.name.maxLength || 60}
                    value={customName}
                    onChange={(e) => {
                      setCustomName(e.target.value);
                      setFormErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    placeholder="Enter name, initials, or title"
                    className="input-brand"
                  />
                  {formErrors.name && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">{formErrors.name}</p>
                  )}
                </div>
              )}

              {/* Custom Message */}
              {schema.message?.enabled && (
                <div>
                  <label htmlFor="custom-message" className="label-brand">
                    {schema.message.label || 'Custom Message'}
                    {schema.message.required && <span className="ml-1 text-copper-dark">*</span>}
                  </label>
                  <textarea
                    id="custom-message"
                    rows={3}
                    maxLength={schema.message.maxLength || 200}
                    value={customMessage}
                    onChange={(e) => {
                      setCustomMessage(e.target.value);
                      setFormErrors((prev) => ({ ...prev, message: undefined }));
                    }}
                    placeholder="Write your wish, date, or custom text"
                    className="input-brand resize-none"
                  />
                  {formErrors.message && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">{formErrors.message}</p>
                  )}
                </div>
              )}

              {/* Notes */}
              {schema.notes?.enabled !== false && (
                <div>
                  <label htmlFor="custom-notes" className="label-brand">
                    {schema.notes?.label || 'Additional Instructions (Optional)'}
                  </label>
                  <textarea
                    id="custom-notes"
                    rows={2}
                    maxLength={schema.notes?.maxLength || 250}
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder="Orientation preference, cropping notes, gift occasion..."
                    className="input-brand resize-none"
                  />
                </div>
              )}
            </div>

            {/* Quantity & Action Buttons */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="inline-flex h-12 items-center justify-between rounded-full border border-charcoal/20 bg-white px-2 sm:w-36">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-charcoal hover:bg-charcoal/5"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-sm font-bold text-charcoal">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(availableStock || 50, q + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-charcoal hover:bg-charcoal/5"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock || uploading}
                onClick={handleAddToCart}
                className="btn-primary h-12 flex-1"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to Cart &bull; {formatPaise(effectivePrice * quantity)}
              </button>

              <button
                type="button"
                disabled={isOutOfStock || uploading}
                onClick={handleBuyNow}
                className="btn-accent h-12 px-7"
              >
                Buy Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 border-t border-charcoal/10 pt-12">
        <h2 className="font-display text-2xl font-semibold text-charcoal">
          Customer Reviews
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {approvedReviews.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-charcoal/15 bg-white p-6 text-sm text-charcoal/60">
                No verified reviews published for this product yet. Reviews appear here after moderation once submitted by customers.
              </p>
            ) : (
              approvedReviews.map((review) => (
                <div key={review.id} className="rounded-2xl border border-charcoal/10 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-charcoal">{review.author_name}</p>
                    <span className="text-xs text-charcoal/50">{formatDateOnly(review.created_at)}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < review.rating ? 'fill-copper-light text-copper-light' : 'text-charcoal/15'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-charcoal/75">{review.comment}</p>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5">
            <form onSubmit={handleReviewSubmit} className="card-surface space-y-4 p-5">
              <h3 className="font-display text-xl font-semibold text-charcoal">
                Write a Review
              </h3>
              {!user ? (
                <p className="text-xs leading-relaxed text-charcoal/65">
                  Please{' '}
                  <Link to="/account" className="font-semibold text-copper-dark underline">
                    sign in
                  </Link>{' '}
                  to submit a review. Reviews are checked by our team before publishing.
                </p>
              ) : (
                <>
                  <div>
                    <label className="label-brand">Rating</label>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="p-1"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= reviewRating ? 'fill-copper-light text-copper-light' : 'text-charcoal/20'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="review-comment" className="label-brand">Your Feedback</label>
                    <textarea
                      id="review-comment"
                      required
                      minLength={10}
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share your experience with this customized gift..."
                      className="input-brand resize-none"
                    />
                  </div>
                  <button type="submit" disabled={reviewSubmitting} className="btn-primary w-full">
                    {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
