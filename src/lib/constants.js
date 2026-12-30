export const BRAND = {
  name: 'LITERATES',
  subtitle: 'Art Emporium',
  tagline: 'Customized Gifts & Personalized Creations',
  announcement: 'Make Every Moment Memorable – Customized Gifts Delivered Across Tamil Nadu!',
  address: 'R.S. Road, Vijayamangalam, Erode, Tamil Nadu, India',
  cityRegion: 'Vijayamangalam, Erode, Tamil Nadu',
};

export const TAMIL_NADU_DISTRICTS = [
  'Ariyalur',
  'Chengalpattu',
  'Chennai',
  'Coimbatore',
  'Cuddalore',
  'Dharmapuri',
  'Dindigul',
  'Erode',
  'Kallakurichi',
  'Kanchipuram',
  'Kanniyakumari',
  'Karur',
  'Krishnagiri',
  'Madurai',
  'Mayiladuthurai',
  'Nagapattinam',
  'Namakkal',
  'Nilgiris',
  'Perambalur',
  'Pudukkottai',
  'Ramanathapuram',
  'Ranipet',
  'Salem',
  'Sivaganga',
  'Tenkasi',
  'Thanjavur',
  'Theni',
  'Thoothukudi',
  'Tiruchirappalli',
  'Tirunelveli',
  'Tirupathur',
  'Tiruppur',
  'Tiruvallur',
  'Tiruvannamalai',
  'Tiruvarur',
  'Vellore',
  'Viluppuram',
  'Virudhunagar',
];

export const PAYMENT_STATUS_META = {
  created: { label: 'Created', className: 'bg-charcoal/5 text-charcoal/70 border-charcoal/15' },
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  authorized: { label: 'Authorized', className: 'bg-sky-50 text-sky-800 border-sky-200' },
  captured: { label: 'Captured (Paid)', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  failed: { label: 'Failed', className: 'bg-rose-50 text-rose-800 border-rose-200' },
  partially_refunded: { label: 'Partially Refunded', className: 'bg-stone-50 text-stone-800 border-stone-200' },
  refunded: { label: 'Refunded', className: 'bg-charcoal/10 text-charcoal border-charcoal/20' },
};

export const ORDER_STATUS_META = {
  pending_payment: { label: 'Pending Payment', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  confirmed: { label: 'Confirmed', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  processing: { label: 'Processing', className: 'bg-sky-50 text-sky-800 border-sky-200' },
  customization_in_progress: { label: 'Customization in Progress', className: 'bg-sand text-forest border-copper/30' },
  ready_to_ship: { label: 'Ready to Ship', className: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  shipped: { label: 'Shipped', className: 'bg-blue-50 text-blue-800 border-blue-200' },
  delivered: { label: 'Delivered', className: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  cancelled: { label: 'Cancelled', className: 'bg-rose-50 text-rose-800 border-rose-200' },
  refunded: { label: 'Refunded', className: 'bg-charcoal/10 text-charcoal border-charcoal/20' },
};

export const ORDER_TRACKING_STEPS = [
  { key: 'pending_payment', label: 'Order Placed', description: 'Your order request has been recorded.' },
  { key: 'confirmed', label: 'Payment Confirmed', description: 'Verified securely via Razorpay.' },
  { key: 'processing', label: 'Processing', description: 'Order reviewed by our studio team.' },
  { key: 'customization_in_progress', label: 'Customization in Progress', description: 'Artwork, print, or engraving underway.' },
  { key: 'ready_to_ship', label: 'Ready to Ship', description: 'Packed carefully with protective wrapping.' },
  { key: 'shipped', label: 'Shipped', description: 'Dispatched for delivery within Tamil Nadu.' },
  { key: 'delivered', label: 'Delivered', description: 'Handed over at your delivery address.' },
];

export const ORDER_STATUS_ORDER = ORDER_TRACKING_STEPS.map((s) => s.key);

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_UPLOAD_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

export const DEFAULT_STORE_SETTINGS = {
  business_name: BRAND.name,
  business_subtitle: BRAND.subtitle,
  business_tagline: BRAND.tagline,
  announcement_text: BRAND.announcement,
  address: BRAND.address,
  contact_email: '',
  contact_phone: '',
  flat_shipping_amount: 9900,
  free_shipping_threshold: 149900,
  min_order_amount: 19900,
  delivery_states: ['Tamil Nadu'],
  delivery_enabled: true,
  shipping_policy_summary:
    'We deliver customized gifts across Tamil Nadu. Dispatch timelines depend on product personalization and order confirmation.',
  social_links: { instagram: '', facebook: '', whatsapp: '' },
};
