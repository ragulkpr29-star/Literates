import { useState } from 'react';
import { MapPin, Mail, Phone, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { submitContactMessage } from '../services/catalogueService';

export default function Contact() {
  const { settings } = useStore();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'Custom Gift Inquiry',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitted(false);
    setSubmitting(true);
    try {
      await submitContactMessage(form);
      setSubmitted(true);
      setForm({
        name: '',
        email: '',
        phone: '',
        subject: 'Custom Gift Inquiry',
        message: '',
      });
    } catch (err) {
      setError(err.message || 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-brand py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">
          Get in Touch
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold text-charcoal sm:text-4xl">
          Contact Us
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal/70 sm:text-base">
          Have a question about photo requirements, custom sizes, bulk event gifts, or an existing order? Send us a message below.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div className="card-surface space-y-5 p-6">
            <h2 className="font-display text-xl font-semibold text-charcoal">
              LITERATES – Art Emporium
            </h2>

            <div className="flex items-start gap-3 text-sm text-charcoal/75">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-copper-dark" />
              <div>
                <p className="font-semibold text-charcoal">Studio Address</p>
                <p className="mt-0.5">{settings.address}</p>
              </div>
            </div>

            {settings.contact_email && (
              <div className="flex items-start gap-3 text-sm text-charcoal/75">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-copper-dark" />
                <div>
                  <p className="font-semibold text-charcoal">Email</p>
                  <a href={`mailto:${settings.contact_email}`} className="hover:text-copper-dark">
                    {settings.contact_email}
                  </a>
                </div>
              </div>
            )}

            {settings.contact_phone && (
              <div className="flex items-start gap-3 text-sm text-charcoal/75">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-copper-dark" />
                <div>
                  <p className="font-semibold text-charcoal">Phone</p>
                  <a href={`tel:${settings.contact_phone}`} className="hover:text-copper-dark">
                    {settings.contact_phone}
                  </a>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-sand-soft p-4 text-xs leading-relaxed text-forest">
              Online orders are delivered throughout Tamil Nadu. Store contact phone and email can be configured by the administrator inside Admin &gt; Store Settings.
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="card-surface space-y-4 p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold text-charcoal">
              Send a Message
            </h2>

            {submitted && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>Thank you! Your inquiry has been received and saved for our team to review.</span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-name" className="label-brand">Your Name *</label>
                <input
                  id="c-name"
                  type="text"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-brand"
                />
              </div>
              <div>
                <label htmlFor="c-email" className="label-brand">Email Address *</label>
                <input
                  id="c-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-brand"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-phone" className="label-brand">Phone (Optional)</label>
                <input
                  id="c-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="input-brand"
                />
              </div>
              <div>
                <label htmlFor="c-subject" className="label-brand">Subject</label>
                <select
                  id="c-subject"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="input-brand"
                >
                  <option value="Custom Gift Inquiry">Custom Gift Inquiry</option>
                  <option value="Order Status Help">Order Status Help</option>
                  <option value="Bulk / Event Gifts">Bulk / Event Gifts</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="c-message" className="label-brand">Message *</label>
              <textarea
                id="c-message"
                required
                minLength={10}
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Tell us about your gift idea or order number..."
                className="input-brand resize-none"
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-accent px-8 py-3">
              <Send className="h-4 w-4" />
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
