import { useStore } from '../contexts/StoreContext';
import { formatPaise } from '../utils/formatters';

function PolicyShell({ eyebrow, title, children }) {
  return (
    <div className="container-brand py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper-dark">{eyebrow}</p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold text-charcoal sm:text-4xl">
          {title}
        </h1>
        <div className="gold-rule my-6" />
        <div className="space-y-6 text-sm leading-relaxed text-charcoal/80">{children}</div>
      </div>
    </div>
  );
}

export function PrivacyPolicy() {
  const { settings } = useStore();
  return (
    <PolicyShell eyebrow="Legal" title="Privacy Policy">
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Information We Collect</h2>
        <p>
          When you place an order or contact {settings.business_name} – {settings.business_subtitle}, we collect only the details necessary to fulfil your customized gift order: your name, email address, phone number, Tamil Nadu delivery address, customization text, and any photograph you voluntarily upload.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Customer Photographs</h2>
        <p>
          Personal photographs uploaded for gift customization are stored in a private, access-restricted storage bucket. They are never published publicly and are accessed strictly via short-lived authorized links by our team to prepare your order.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Payment Security</h2>
        <p>
          All online payments are processed through Razorpay Standard Checkout. {settings.business_name} does not collect, process, or store card numbers, CVV codes, UPI PINs, or net banking credentials.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Contact</h2>
        <p>For privacy questions, write to us via our Contact page or visit: {settings.address}.</p>
      </section>
    </PolicyShell>
  );
}

export function TermsAndConditions() {
  const { settings } = useStore();
  return (
    <PolicyShell eyebrow="Legal" title="Terms & Conditions">
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Customized Orders</h2>
        <p>
          By placing a personalized order with {settings.business_name} – {settings.business_subtitle}, you confirm that you have the right to use any photographs, names, or text submitted for printing or engraving, and that spellings and dates entered at checkout are accurate.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Pricing &amp; Order Confirmation</h2>
        <p>
          All prices displayed are in Indian Rupees (INR). Final payable totals are recalculated and verified server-side prior to opening Razorpay Checkout. An order is confirmed only after backend payment signature verification succeeds.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Delivery Area</h2>
        <p>
          Online orders currently serve delivery addresses across Tamil Nadu, India. Valid 6-digit Indian PIN codes and complete street addresses are required.
        </p>
      </section>
    </PolicyShell>
  );
}

export function ShippingPolicy() {
  const { settings } = useStore();
  return (
    <PolicyShell eyebrow="Policies" title="Shipping & Delivery Policy">
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Coverage Area</h2>
        <p>
          We currently deliver customized gifts across Tamil Nadu from our studio at {settings.address}.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Shipping Charges</h2>
        <p>
          Standard flat shipping is <strong>{formatPaise(settings.flat_shipping_amount)}</strong>.
          {settings.free_shipping_threshold > 0 && (
            <> Orders of <strong>{formatPaise(settings.free_shipping_threshold)}</strong> or more qualify for free standard shipping.</>
          )}
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Preparation &amp; Dispatch</h2>
        <p>
          {settings.shipping_policy_summary} Order statuses progress manually through Confirmation, Processing, Customization in Progress, Ready to Ship, Shipped, and Delivered so you can follow real updates on our Track Order page.
        </p>
      </section>
    </PolicyShell>
  );
}

export function RefundPolicy() {
  return (
    <PolicyShell eyebrow="Policies" title="Cancellation & Refund Policy">
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Order Cancellations</h2>
        <p>
          Because our gifts are individually personalized, cancellation requests should be submitted through our Contact page as soon as possible after ordering—before customization work begins.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Damaged or Incorrect Items</h2>
        <p>
          If your customized gift arrives damaged or differs from the customization details submitted in your order, please reach out with your order number and photos of the package so our team can assist you promptly.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-charcoal">Refund Processing</h2>
        <p>
          Approved full or partial refunds are initiated securely through Razorpay back to your original payment method. Timing of reflection depends on your bank or payment provider.
        </p>
      </section>
    </PolicyShell>
  );
}
