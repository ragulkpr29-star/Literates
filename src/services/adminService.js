import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { validateImageFile } from '../utils/validation';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured. Admin operations require a live Supabase connection.');
  }
  return supabase;
}

// ---------- Dashboard Overview ----------
export async function fetchDashboardMetrics() {
  const client = requireClient();
  const [ordersRes, paymentsRes, productsRes] = await Promise.all([
    client.from('orders').select('id, order_number, customer_name, total_amount, payment_status, order_status, created_at').order('created_at', { ascending: false }),
    client.from('payments').select('id, amount, payment_status'),
    client.from('refunds').select('id, amount, refund_status'),
  ]);

  if (ordersRes.error) throw new Error(ordersRes.error.message);

  const orders = ordersRes.data || [];
  const refunds = productsRes.data || [];

  const capturedRevenue = orders
    .filter((o) => ['captured', 'partially_refunded', 'refunded'].includes(o.payment_status))
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const totalRefunded = refunds
    .filter((r) => ['processed', 'pending'].includes(r.refund_status))
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  return {
    totalOrders: orders.length,
    grossCapturedRevenue: capturedRevenue,
    totalRefunded,
    netCapturedRevenue: Math.max(0, capturedRevenue - totalRefunded),
    pendingPayments: orders.filter((o) => ['created', 'pending', 'authorized'].includes(o.payment_status)).length,
    failedPayments: orders.filter((o) => o.payment_status === 'failed').length,
    awaitingProcessing: orders.filter((o) => ['confirmed', 'processing', 'customization_in_progress', 'ready_to_ship'].includes(o.order_status)).length,
    shippedOrders: orders.filter((o) => o.order_status === 'shipped').length,
    deliveredOrders: orders.filter((o) => o.order_status === 'delivered').length,
    recentOrders: orders.slice(0, 8),
    paymentCount: (paymentsRes.data || []).length,
  };
}

// ---------- Products & Categories ----------
export async function adminFetchCategories() {
  const client = requireClient();
  const { data, error } = await client.from('categories').select('*').order('display_order', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function adminSaveCategory(category) {
  const client = requireClient();
  const payload = {
    name: category.name.trim(),
    slug: category.slug.trim(),
    description: (category.description || '').trim(),
    image_url: (category.image_url || '').trim(),
    display_order: Number(category.display_order) || 0,
    is_active: Boolean(category.is_active),
  };
  if (category.id) {
    const { data, error } = await client.from('categories').update(payload).eq('id', category.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  const { data, error } = await client.from('categories').insert(payload).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function adminFetchProducts() {
  const client = requireClient();
  const { data, error } = await client
    .from('products')
    .select('*, category:categories(id, name, slug), variants:product_variants(*)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function adminSaveProduct(product) {
  const client = requireClient();
  const payload = {
    name: product.name.trim(),
    slug: product.slug.trim(),
    description: (product.description || '').trim(),
    category_id: product.category_id || null,
    base_price: Number(product.base_price),
    discounted_price: product.discounted_price ? Number(product.discounted_price) : null,
    material: (product.material || '').trim(),
    images: Array.isArray(product.images) ? product.images : [],
    customization_schema: product.customization_schema || {},
    is_featured: Boolean(product.is_featured),
    is_active: Boolean(product.is_active),
    stock_quantity: Number(product.stock_quantity) || 0,
  };

  if (product.id) {
    const { data, error } = await client.from('products').update(payload).eq('id', product.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  const { data, error } = await client.from('products').insert(payload).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function adminToggleProductActive(id, isActive) {
  const client = requireClient();
  const { error } = await client.from('products').update({ is_active: isActive }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function adminSaveVariant(variant) {
  const client = requireClient();
  const payload = {
    product_id: variant.product_id,
    variant_name: variant.variant_name.trim(),
    size: (variant.size || '').trim(),
    material: (variant.material || '').trim(),
    price: Number(variant.price),
    discounted_price: variant.discounted_price ? Number(variant.discounted_price) : null,
    stock_quantity: Number(variant.stock_quantity) || 0,
    is_active: variant.is_active !== false,
    display_order: Number(variant.display_order) || 0,
  };
  if (variant.id) {
    const { data, error } = await client.from('product_variants').update(payload).eq('id', variant.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  const { data, error } = await client.from('product_variants').insert(payload).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function adminDeleteVariant(id) {
  const client = requireClient();
  const { error } = await client.from('product_variants').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function adminUploadProductImage(file) {
  const check = validateImageFile(file);
  if (!check.valid) throw new Error(check.error);
  const client = requireClient();

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const filePath = `catalogue/${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${ext}`;

  const { error } = await client.storage.from('product-images').upload(filePath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);

  const { data } = client.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}

// ---------- Orders ----------
export async function adminFetchOrders({ search = '', orderStatus = '', paymentStatus = '' } = {}) {
  const client = requireClient();
  let query = client
    .from('orders')
    .select('*, order_items(*), payments(*), order_status_history(*), refunds(*)')
    .order('created_at', { ascending: false });

  if (orderStatus) query = query.eq('order_status', orderStatus);
  if (paymentStatus) query = query.eq('payment_status', paymentStatus);

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  let results = data || [];
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (o) =>
        o.order_number.toLowerCase().includes(q)
        || o.customer_name.toLowerCase().includes(q)
        || o.customer_email.toLowerCase().includes(q)
        || o.customer_phone.includes(q)
    );
  }
  return results;
}

export async function adminUpdateOrderStatus({ orderId, previousStatus, newStatus, note = '', adminUser }) {
  const client = requireClient();
  const { error } = await client.from('orders').update({ order_status: newStatus }).eq('id', orderId);
  if (error) throw new Error(error.message);

  await client.from('order_status_history').insert({
    order_id: orderId,
    previous_status: previousStatus,
    new_status: newStatus,
    changed_by: adminUser?.id || null,
    changed_by_label: adminUser?.email ? `admin (${adminUser.email})` : 'admin',
    note: note || `Status updated to ${newStatus.replace(/_/g, ' ')}.`,
  });
}

export async function adminUpdateOrderNotes(orderId, internalNotes) {
  const client = requireClient();
  const { error } = await client.from('orders').update({ internal_notes: internalNotes }).eq('id', orderId);
  if (error) throw new Error(error.message);
}

// ---------- Payments & Refunds ----------
export async function adminFetchPayments() {
  const client = requireClient();
  const { data, error } = await client
    .from('payments')
    .select('*, order:orders(id, order_number, customer_name, customer_email, total_amount), refunds(*)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function adminInitiateRefund({ paymentId, amountPaise = null, reason }) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('create-refund', {
    body: {
      paymentId,
      amount: amountPaise,
      reason,
    },
  });

  if (error) {
    let msg = error.message || 'Refund request failed.';
    try {
      const parsed = await error.context?.json?.();
      if (parsed?.error) msg = parsed.error;
    } catch {
      // keep default
    }
    throw new Error(msg);
  }
  return data;
}

export async function adminFetchWebhookEvents() {
  const client = requireClient();
  const { data, error } = await client
    .from('webhook_events')
    .select('*')
    .order('received_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data || [];
}

// ---------- Customers ----------
export async function adminFetchCustomers() {
  const client = requireClient();
  const [profilesRes, ordersRes] = await Promise.all([
    client.from('profiles').select('*').order('created_at', { ascending: false }),
    client.from('orders').select('id, user_id, order_number, customer_name, customer_email, customer_phone, total_amount, payment_status, order_status, created_at'),
  ]);
  if (profilesRes.error) throw new Error(profilesRes.error.message);

  const orders = ordersRes.data || [];
  return (profilesRes.data || []).map((profile) => {
    const custOrders = orders.filter(
      (o) => o.user_id === profile.id || o.customer_email?.toLowerCase() === profile.email?.toLowerCase()
    );
    return {
      ...profile,
      total_orders: custOrders.length,
      orders: custOrders,
    };
  });
}

// ---------- Contact Messages ----------
export async function adminFetchContactMessages() {
  const client = requireClient();
  const { data, error } = await client.from('contact_messages').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function adminUpdateContactStatus(id, status) {
  const client = requireClient();
  const { error } = await client.from('contact_messages').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------- Store Settings ----------
export async function adminUpdateStoreSettings(settings) {
  const client = requireClient();
  const payload = {
    business_name: settings.business_name.trim(),
    business_subtitle: settings.business_subtitle.trim(),
    business_tagline: settings.business_tagline.trim(),
    announcement_text: settings.announcement_text.trim(),
    address: settings.address.trim(),
    contact_email: (settings.contact_email || '').trim(),
    contact_phone: (settings.contact_phone || '').trim(),
    flat_shipping_amount: Number(settings.flat_shipping_amount) || 0,
    free_shipping_threshold: Number(settings.free_shipping_threshold) || 0,
    min_order_amount: Number(settings.min_order_amount) || 0,
    delivery_enabled: Boolean(settings.delivery_enabled),
    shipping_policy_summary: (settings.shipping_policy_summary || '').trim(),
    social_links: settings.social_links || { instagram: '', facebook: '', whatsapp: '' },
  };
  const { data, error } = await client.from('store_settings').update(payload).eq('id', 1).select().single();
  if (error) throw new Error(error.message);
  return data;
}
