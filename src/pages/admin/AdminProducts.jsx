import { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  X,
  Save,
  Check,
  Power,
} from 'lucide-react';
import {
  adminDeleteVariant,
  adminFetchCategories,
  adminFetchProducts,
  adminSaveCategory,
  adminSaveProduct,
  adminSaveVariant,
  adminToggleProductActive,
  adminUploadProductImage,
} from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import {
  formatPaise,
  paiseToRupeesInput,
  rupeesToPaise,
  slugify,
} from '../../utils/formatters';

const DEFAULT_CUSTOMIZATION = {
  photo: { enabled: true, required: true, label: 'Upload Your Photograph' },
  name: { enabled: true, required: false, label: 'Personalized Name', maxLength: 50 },
  message: { enabled: true, required: false, label: 'Custom Message', maxLength: 160 },
  design: { enabled: false, required: false, label: 'Design Option', options: [] },
  notes: { enabled: true, required: false, label: 'Additional Instructions', maxLength: 250 },
};

export default function AdminProducts() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('products'); // 'products' | 'categories'

  // Product editor modal
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Variant inline form inside modal
  const [newVariant, setNewVariant] = useState({ variant_name: '', size: '', price: '', discounted_price: '', stock_quantity: 15 });

  // Category editor
  const [catForm, setCatForm] = useState({ name: '', slug: '', description: '', image_url: '', display_order: 0, is_active: true });

  const loadData = async () => {
    setLoading(true);
    try {
      const [prods, cats] = await Promise.all([adminFetchProducts(), adminFetchCategories()]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openNewProduct = () => {
    setEditing({
      name: '',
      slug: '',
      description: '',
      category_id: categories[0]?.id || '',
      basePriceRupees: '499',
      discountedPriceRupees: '',
      material: '',
      images: ['/images/cat-photo-frames.jpg'],
      customization_schema: structuredClone(DEFAULT_CUSTOMIZATION),
      is_featured: false,
      is_active: true,
      stock_quantity: 20,
      variants: [],
    });
  };

  const openEditProduct = (product) => {
    setEditing({
      ...product,
      basePriceRupees: paiseToRupeesInput(product.base_price),
      discountedPriceRupees: product.discounted_price ? paiseToRupeesInput(product.discounted_price) : '',
      customization_schema: {
        ...structuredClone(DEFAULT_CUSTOMIZATION),
        ...(product.customization_schema || {}),
      },
      images: Array.isArray(product.images) ? [...product.images] : [],
      variants: Array.isArray(product.variants) ? [...product.variants] : [],
    });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingImg(true);
    try {
      const url = await adminUploadProductImage(file);
      setEditing((prev) => ({ ...prev, images: [url, ...(prev.images || [])] }));
      showToast('Product image uploaded.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const base_price = rupeesToPaise(editing.basePriceRupees);
      const discounted_price = editing.discountedPriceRupees ? rupeesToPaise(editing.discountedPriceRupees) : null;
      if (discounted_price !== null && discounted_price > base_price) {
        throw new Error('Discounted price cannot exceed base price.');
      }

      await adminSaveProduct({
        ...editing,
        slug: editing.slug || slugify(editing.name),
        base_price,
        discounted_price,
      });

      showToast('Product saved successfully.', 'success');
      setEditing(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (prod) => {
    try {
      await adminToggleProductActive(prod.id, !prod.is_active);
      showToast(`${prod.name} ${prod.is_active ? 'deactivated' : 'activated'}.`, 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddVariant = async () => {
    if (!editing?.id || !newVariant.variant_name || !newVariant.price) return;
    try {
      const saved = await adminSaveVariant({
        product_id: editing.id,
        variant_name: newVariant.variant_name,
        size: newVariant.size,
        material: editing.material || '',
        price: rupeesToPaise(newVariant.price),
        discounted_price: newVariant.discounted_price ? rupeesToPaise(newVariant.discounted_price) : null,
        stock_quantity: Number(newVariant.stock_quantity) || 15,
      });
      setEditing((prev) => ({ ...prev, variants: [...(prev.variants || []), saved] }));
      setNewVariant({ variant_name: '', size: '', price: '', discounted_price: '', stock_quantity: 15 });
      showToast('Variation added.', 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRemoveVariant = async (variantId) => {
    try {
      await adminDeleteVariant(variantId);
      setEditing((prev) => ({ ...prev, variants: prev.variants.filter((v) => v.id !== variantId) }));
      showToast('Variation removed.', 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      await adminSaveCategory({
        ...catForm,
        slug: catForm.slug || slugify(catForm.name),
      });
      showToast('Category saved.', 'success');
      setCatForm({ name: '', slug: '', description: '', image_url: '', display_order: 0, is_active: true });
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
            Products &amp; Categories
          </h1>
          <p className="text-sm text-charcoal/60">
            Manage catalogue items, size variations, pricing, stock, and customization schemas.
          </p>
        </div>
        <button type="button" onClick={openNewProduct} className="btn-accent">
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-charcoal/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'products' ? 'bg-forest text-ivory' : 'bg-white text-charcoal/70 border border-charcoal/15'
          }`}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'categories' ? 'bg-forest text-ivory' : 'bg-white text-charcoal/70 border border-charcoal/15'
          }`}
        >
          Categories ({categories.length})
        </button>
      </div>

      {tab === 'products' ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-charcoal/10 bg-sand/60 text-[11px] uppercase tracking-wider text-charcoal/60">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Stock</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-charcoal/55">Loading...</td></tr>
              ) : (
                products.map((prod) => (
                  <tr key={prod.id} className="hover:bg-sand-soft/30">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={prod.images?.[0] || '/images/cat-photo-frames.jpg'}
                          alt={prod.name}
                          className="h-11 w-11 rounded-lg object-cover"
                        />
                        <div>
                          <p className="font-semibold text-charcoal">{prod.name}</p>
                          <p className="text-[11px] text-charcoal/50">
                            {prod.variants?.length || 0} variations
                            {prod.is_featured ? ' • Featured' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs text-charcoal/70">{prod.category?.name || '—'}</td>
                    <td className="px-5 py-3">
                      <p className="font-semibold">{formatPaise(prod.discounted_price ?? prod.base_price)}</p>
                      {prod.discounted_price && (
                        <p className="text-[11px] text-charcoal/45 line-through">{formatPaise(prod.base_price)}</p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs">{prod.stock_quantity}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          prod.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-charcoal/10 text-charcoal/60'
                        }`}
                      >
                        {prod.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          className="rounded-lg border border-charcoal/15 p-1.5 text-charcoal hover:border-copper hover:text-copper-dark"
                          title="Edit product"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(prod)}
                          className="rounded-lg border border-charcoal/15 p-1.5 text-charcoal hover:border-forest"
                          title={prod.is_active ? 'Deactivate' : 'Activate'}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {categories.map((cat) => (
              <div key={cat.id} className="card-surface flex items-center justify-between gap-4 p-4">
                <div className="flex items-center gap-3">
                  <img
                    src={cat.image_url || '/images/cat-photo-frames.jpg'}
                    alt={cat.name}
                    className="h-12 w-12 rounded-xl object-cover"
                  />
                  <div>
                    <p className="font-semibold text-charcoal">{cat.name}</p>
                    <p className="text-xs text-charcoal/55">/{cat.slug}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCatForm(cat)}
                  className="btn-outline px-3 py-1.5 text-xs"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleSaveCategory} className="card-surface space-y-3 p-5 lg:col-span-5">
            <h3 className="font-display text-xl font-semibold">
              {catForm.id ? 'Edit Category' : 'New Category'}
            </h3>
            <div>
              <label className="label-brand">Name *</label>
              <input
                type="text"
                required
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value, slug: catForm.id ? catForm.slug : slugify(e.target.value) })}
                className="input-brand"
              />
            </div>
            <div>
              <label className="label-brand">Slug *</label>
              <input
                type="text"
                required
                value={catForm.slug}
                onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                className="input-brand font-mono text-xs"
              />
            </div>
            <div>
              <label className="label-brand">Description</label>
              <textarea
                rows={2}
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                className="input-brand"
              />
            </div>
            <div>
              <label className="label-brand">Image URL</label>
              <input
                type="text"
                value={catForm.image_url}
                onChange={(e) => setCatForm({ ...catForm, image_url: e.target.value })}
                placeholder="/images/cat-photo-frames.jpg"
                className="input-brand"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={catForm.is_active}
                onChange={(e) => setCatForm({ ...catForm, is_active: e.target.checked })}
              />
              Active
            </label>
            <div className="flex gap-2">
              <button type="submit" className="btn-accent flex-1">Save Category</button>
              {catForm.id && (
                <button
                  type="button"
                  onClick={() => setCatForm({ name: '', slug: '', description: '', image_url: '', display_order: 0, is_active: true })}
                  className="btn-outline"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Product Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-ivory p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-charcoal/10 pb-4">
              <h2 className="font-display text-2xl font-semibold text-charcoal">
                {editing.id ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="rounded-full p-1.5 hover:bg-charcoal/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-brand">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value, slug: editing.id ? editing.slug : slugify(e.target.value) })}
                    className="input-brand"
                  />
                </div>
                <div>
                  <label className="label-brand">Slug *</label>
                  <input
                    type="text"
                    required
                    value={editing.slug}
                    onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                    className="input-brand font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="label-brand">Category</label>
                  <select
                    value={editing.category_id || ''}
                    onChange={(e) => setEditing({ ...editing, category_id: e.target.value })}
                    className="input-brand"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-brand">Material</label>
                  <input
                    type="text"
                    value={editing.material || ''}
                    onChange={(e) => setEditing({ ...editing, material: e.target.value })}
                    className="input-brand"
                  />
                </div>
                <div>
                  <label className="label-brand">Base Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editing.basePriceRupees}
                    onChange={(e) => setEditing({ ...editing, basePriceRupees: e.target.value })}
                    className="input-brand"
                  />
                </div>
                <div>
                  <label className="label-brand">Discounted Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editing.discountedPriceRupees}
                    onChange={(e) => setEditing({ ...editing, discountedPriceRupees: e.target.value })}
                    placeholder="Optional"
                    className="input-brand"
                  />
                </div>
                <div>
                  <label className="label-brand">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={editing.stock_quantity}
                    onChange={(e) => setEditing({ ...editing, stock_quantity: Number(e.target.value) })}
                    className="input-brand"
                  />
                </div>
                <div className="flex items-end gap-5 pb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={editing.is_featured}
                      onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
                    />
                    Featured
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={editing.is_active}
                      onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                    />
                    Active
                  </label>
                </div>
              </div>

              <div>
                <label className="label-brand">Description</label>
                <textarea
                  rows={3}
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="input-brand"
                />
              </div>

              {/* Images */}
              <div className="space-y-2 rounded-2xl border border-charcoal/10 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="label-brand mb-0">Product Images</span>
                  <label className="btn-outline cursor-pointer px-3 py-1.5 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImg ? 'Uploading...' : 'Upload Image'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(editing.images || []).map((url, idx) => (
                    <div key={`${url}-${idx}`} className="relative">
                      <img src={url} alt="" className="h-16 w-16 rounded-lg object-cover border border-charcoal/10" />
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, images: editing.images.filter((_, i) => i !== idx) })}
                        className="absolute -right-1 -top-1 rounded-full bg-rose-600 p-0.5 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Customization Toggles */}
              <div className="space-y-2 rounded-2xl border border-charcoal/10 bg-white p-4">
                <p className="label-brand">Customization Options</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {['photo', 'name', 'message', 'notes'].map((key) => {
                    const cfg = editing.customization_schema?.[key] || {};
                    return (
                      <div key={key} className="flex items-center justify-between rounded-xl border border-charcoal/10 px-3 py-2 text-xs">
                        <label className="flex items-center gap-2 font-semibold capitalize">
                          <input
                            type="checkbox"
                            checked={Boolean(cfg.enabled)}
                            onChange={(e) =>
                              setEditing({
                                ...editing,
                                customization_schema: {
                                  ...editing.customization_schema,
                                  [key]: { ...cfg, enabled: e.target.checked },
                                },
                              })
                            }
                          />
                          {key}
                        </label>
                        {key !== 'notes' && cfg.enabled && (
                          <label className="flex items-center gap-1 text-[11px] text-charcoal/65">
                            <input
                              type="checkbox"
                              checked={Boolean(cfg.required)}
                              onChange={(e) =>
                                setEditing({
                                  ...editing,
                                  customization_schema: {
                                    ...editing.customization_schema,
                                    [key]: { ...cfg, required: e.target.checked },
                                  },
                                })
                              }
                            />
                            Required
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Variants (only after product is saved once) */}
              {editing.id && (
                <div className="space-y-3 rounded-2xl border border-charcoal/10 bg-white p-4">
                  <p className="label-brand">Size / Price Variations</p>
                  {(editing.variants || []).map((v) => (
                    <div key={v.id} className="flex items-center justify-between rounded-xl bg-sand-soft/50 px-3 py-2 text-xs">
                      <span>
                        <strong>{v.variant_name}</strong> &bull; {formatPaise(v.discounted_price ?? v.price)} (Stock: {v.stock_quantity})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(v.id)}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <input
                      type="text"
                      placeholder="6 × 8 inches"
                      value={newVariant.variant_name}
                      onChange={(e) => setNewVariant({ ...newVariant, variant_name: e.target.value })}
                      className="input-brand col-span-2 text-xs sm:col-span-2"
                    />
                    <input
                      type="number"
                      placeholder="Price ₹"
                      value={newVariant.price}
                      onChange={(e) => setNewVariant({ ...newVariant, price: e.target.value })}
                      className="input-brand text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Disc ₹"
                      value={newVariant.discounted_price}
                      onChange={(e) => setNewVariant({ ...newVariant, discounted_price: e.target.value })}
                      className="input-brand text-xs"
                    />
                    <button type="button" onClick={handleAddVariant} className="btn-outline px-3 py-2 text-xs">
                      <Check className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-charcoal/10 pt-4">
                <button type="button" onClick={() => setEditing(null)} className="btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-accent">
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
