import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useStore } from '../../contexts/StoreContext';
import { adminUpdateStoreSettings } from '../../services/adminService';
import { useToast } from '../../contexts/ToastContext';
import { paiseToRupeesInput, rupeesToPaise } from '../../utils/formatters';

export default function AdminSettings() {
  const { settings, refreshSettings } = useStore();
  const { showToast } = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      ...settings,
      flatShippingRupees: paiseToRupeesInput(settings.flat_shipping_amount),
      freeThresholdRupees: paiseToRupeesInput(settings.free_shipping_threshold),
      minOrderRupees: paiseToRupeesInput(settings.min_order_amount),
      social_links: {
        instagram: settings.social_links?.instagram || '',
        facebook: settings.social_links?.facebook || '',
        whatsapp: settings.social_links?.whatsapp || '',
      },
    });
  }, [settings]);

  if (!form) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminUpdateStoreSettings({
        ...form,
        flat_shipping_amount: rupeesToPaise(form.flatShippingRupees),
        free_shipping_threshold: rupeesToPaise(form.freeThresholdRupees),
        min_order_amount: rupeesToPaise(form.minOrderRupees),
      });
      await refreshSettings();
      showToast('Store settings saved.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-charcoal sm:text-3xl">
          Store Settings
        </h1>
        <p className="text-sm text-charcoal/60">
          Configure business details, shipping charges, free shipping threshold, and announcement banner.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface space-y-6 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-brand">Business Name</label>
            <input
              type="text"
              value={form.business_name}
              onChange={(e) => setForm({ ...form, business_name: e.target.value })}
              className="input-brand"
            />
          </div>
          <div>
            <label className="label-brand">Subtitle</label>
            <input
              type="text"
              value={form.business_subtitle}
              onChange={(e) => setForm({ ...form, business_subtitle: e.target.value })}
              className="input-brand"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-brand">Tagline</label>
            <input
              type="text"
              value={form.business_tagline}
              onChange={(e) => setForm({ ...form, business_tagline: e.target.value })}
              className="input-brand"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-brand">Announcement Bar Text</label>
            <input
              type="text"
              value={form.announcement_text}
              onChange={(e) => setForm({ ...form, announcement_text: e.target.value })}
              className="input-brand"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-brand">Studio Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-brand"
            />
          </div>
          <div>
            <label className="label-brand">Public Contact Email</label>
            <input
              type="email"
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              placeholder="Optional"
              className="input-brand"
            />
          </div>
          <div>
            <label className="label-brand">Public Contact Phone</label>
            <input
              type="text"
              value={form.contact_phone}
              onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
              placeholder="Optional"
              className="input-brand"
            />
          </div>
        </div>

        <div className="border-t border-charcoal/10 pt-5">
          <h2 className="font-display text-xl font-semibold text-charcoal">
            Shipping &amp; Order Rules
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-brand">Flat Shipping (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.flatShippingRupees}
                onChange={(e) => setForm({ ...form, flatShippingRupees: e.target.value })}
                className="input-brand"
              />
            </div>
            <div>
              <label className="label-brand">Free Shipping Above (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.freeThresholdRupees}
                onChange={(e) => setForm({ ...form, freeThresholdRupees: e.target.value })}
                className="input-brand"
              />
            </div>
            <div>
              <label className="label-brand">Minimum Order (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.minOrderRupees}
                onChange={(e) => setForm({ ...form, minOrderRupees: e.target.value })}
                className="input-brand"
              />
            </div>
          </div>

          <label className="mt-4 flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.delivery_enabled}
              onChange={(e) => setForm({ ...form, delivery_enabled: e.target.checked })}
            />
            Accept online delivery orders across Tamil Nadu
          </label>

          <div className="mt-4">
            <label className="label-brand">Shipping Policy Summary</label>
            <textarea
              rows={3}
              value={form.shipping_policy_summary}
              onChange={(e) => setForm({ ...form, shipping_policy_summary: e.target.value })}
              className="input-brand"
            />
          </div>
        </div>

        <div className="border-t border-charcoal/10 pt-5">
          <h2 className="font-display text-xl font-semibold text-charcoal">
            Social Media Links
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-brand">Instagram URL</label>
              <input
                type="url"
                value={form.social_links.instagram}
                onChange={(e) =>
                  setForm({ ...form, social_links: { ...form.social_links, instagram: e.target.value } })
                }
                placeholder="https://instagram.com/..."
                className="input-brand"
              />
            </div>
            <div>
              <label className="label-brand">Facebook URL</label>
              <input
                type="url"
                value={form.social_links.facebook}
                onChange={(e) =>
                  setForm({ ...form, social_links: { ...form.social_links, facebook: e.target.value } })
                }
                placeholder="https://facebook.com/..."
                className="input-brand"
              />
            </div>
            <div>
              <label className="label-brand">WhatsApp Link</label>
              <input
                type="url"
                value={form.social_links.whatsapp}
                onChange={(e) =>
                  setForm({ ...form, social_links: { ...form.social_links, whatsapp: e.target.value } })
                }
                placeholder="https://wa.me/..."
                className="input-brand"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-charcoal/10 pt-4">
          <button type="submit" disabled={saving} className="btn-accent px-8">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Store Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
