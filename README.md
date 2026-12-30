# LITERATES – Art Emporium | Customized Gifts E-Commerce Platform

A full-stack customized gifts e-commerce platform built with **React + Vite + Tailwind CSS**, **Supabase (PostgreSQL, Auth, Private Storage, Edge Functions, RLS)**, and **Razorpay Standard Checkout (Test Mode ready)** with authoritative server-side pricing, HMAC-SHA256 signature verification, and idempotent webhooks.

Studio Location: **R.S. Road, Vijayamangalam, Erode, Tamil Nadu, India**

---

## Architecture Overview

- **Frontend (`src/`)**: React 18, Vite, React Router v6, Tailwind CSS, Lucide React, `@supabase/supabase-js`
- **Database (`supabase/migrations/`)**:
  - `20261224000001_initial_schema.sql` — Normalized schema with all monetary values stored as **integer paise** (`100 paise = ₹1.00`), role-escalation guard trigger, unique `LIT-YYYY-NNNNN` order number generator, `webhook_events` idempotency table, immutable order item snapshots.
  - `20261224000002_rls_and_storage.sql` — Row Level Security (RLS) enabled on every table, private `customer-uploads` storage bucket, public-read/admin-write `product-images` bucket, guard trigger blocking manual changes to `orders.payment_status` / totals outside `service_role`.
  - `20261224000003_seed_catalogue.sql` — 5 categories, 25 initial products with size variations and per-product customization schemas, store settings, and clearly labelled sample testimonials.
- **Supabase Edge Functions (`supabase/functions/`)**:
  - `create-razorpay-order` — Validates Tamil Nadu checkout details, fetches authoritative prices & stock from PostgreSQL, computes totals in integer paise, creates Razorpay order via Orders API, stores SHA-256 hash of a cryptographically secure guest access token.
  - `verify-razorpay-payment` — Verifies `HMAC_SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)` in constant time, fetches authoritative payment record from Razorpay API to verify order linkage/amount/currency/capture status, updates DB idempotently.
  - `razorpay-webhook` — Reads the original raw body, verifies `X-Razorpay-Signature` with `RAZORPAY_WEBHOOK_SECRET`, deduplicates via `webhook_events.razorpay_event_id`, prevents out-of-order status downgrades.
  - `create-refund` — Protected admin-only endpoint for full or partial Razorpay refunds with over-refund prevention.
  - `track-order` — Secure lookup via authenticated owner, admin, hashed guest access token, or exact order number + email match (masked address).
  - `get-upload-url` — Validates MIME type (JPG/JPEG/PNG/WebP) and size (<= 8 MB) and issues signed upload URLs into the private `customer-uploads` bucket.
  - `get-signed-asset-url` — Issues short-lived (10-minute) signed read URLs for private customer photos to authorized admins or the authenticated file owner.

---

## Local Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Frontend Environment Variables

Copy `.env.example` to `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

> **Security:** Never place `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, or `SUPABASE_SERVICE_ROLE_KEY` in Vite `VITE_*` variables.

### 3. Apply Database Migrations

Using Supabase CLI (or copy-pasting each SQL file into the Supabase SQL Editor in order):

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

### 4. Configure Edge Function Secrets & Deploy

```bash
supabase secrets set \
  RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXX \
  RAZORPAY_KEY_SECRET=XXXXXXXXXXXXXXXXXXXX \
  RAZORPAY_WEBHOOK_SECRET=whsec_XXXXXXXXXXXXXXXX \
  ALLOWED_ORIGINS=http://localhost:5173,https://your-domain.vercel.app

supabase functions deploy create-razorpay-order
supabase functions deploy verify-razorpay-payment
supabase functions deploy razorpay-webhook
supabase functions deploy create-refund
supabase functions deploy track-order
supabase functions deploy get-upload-url
supabase functions deploy get-signed-asset-url
```

### 5. Configure Razorpay Webhook (Test Mode)

In your Razorpay Dashboard (**Settings → Webhooks → Add New Webhook**):
- **Webhook URL**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/razorpay-webhook`
- **Secret**: Same value as `RAZORPAY_WEBHOOK_SECRET` (distinct from your API Key Secret)
- **Active Events**:
  - `payment.authorized`
  - `payment.captured`
  - `payment.failed`
  - `order.paid`

### 6. Promote Your First Admin Account

Sign up normally on `/account`, then run this SQL once in the Supabase SQL Editor (using `postgres`/`service_role` privileges):

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'your-admin-email@example.com';
```

### 7. Run Locally & Run Security Tests

```bash
npm run dev
npm test
npm run build
```

---

## Deployment to Vercel

1. Import the repository into Vercel.
2. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. `vercel.json` is pre-configured with SPA rewrites and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
4. Update `ALLOWED_ORIGINS` in Supabase secrets to include your production Vercel URL.

---

## Notes Before Going Live

- Complete Razorpay KYC/onboarding and test every flow in **Test Mode** before swapping to Live Mode keys.
- Replace the 3 clearly marked **sample testimonials** in `public.testimonials` with verified customer feedback (or disable them).
- Configure your confirmed public phone number, contact email, postal code, and social links in **Admin → Store Settings**.
- Verify payment reconciliation by comparing Supabase `orders`, `payments`, `webhook_events`, and Razorpay Dashboard records.
