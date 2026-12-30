import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DEFAULT_STORE_SETTINGS } from '../lib/constants';
import {
  PREVIEW_CATEGORIES,
  PREVIEW_PRODUCTS,
  PREVIEW_TESTIMONIALS,
} from '../data/previewCatalog';

export async function fetchStoreSettings() {
  if (!isSupabaseConfigured || !supabase) {
    return DEFAULT_STORE_SETTINGS;
  }
  const { data, error } = await supabase
    .from('store_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_STORE_SETTINGS;
  }
  return { ...DEFAULT_STORE_SETTINGS, ...data };
}

export async function fetchCategories() {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_CATEGORIES;
  }
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });

  if (error) throw new Error(error.message);
  return data || [];
}

export async function fetchProducts({ categorySlug = null, search = '', featuredOnly = false } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    let list = [...PREVIEW_PRODUCTS];
    if (categorySlug) {
      list = list.filter((p) => p.category?.slug === categorySlug);
    }
    if (featuredOnly) {
      list = list.filter((p) => p.is_featured);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q)
          || p.description.toLowerCase().includes(q)
          || (p.material || '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  let query = supabase
    .from('products')
    .select(`
      *,
      category:categories(id, name, slug),
      variants:product_variants(id, variant_name, size, material, price, discounted_price, stock_quantity, is_active, display_order),
      reviews:product_reviews(id, rating, is_approved)
    `)
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false });

  if (featuredOnly) {
    query = query.eq('is_featured', true);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  let results = (data || []).map((p) => ({
    ...p,
    variants: (p.variants || [])
      .filter((v) => v.is_active)
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0)),
    reviews: (p.reviews || []).filter((r) => r.is_approved),
  }));

  if (categorySlug) {
    results = results.filter((p) => p.category?.slug === categorySlug);
  }

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (p) =>
        p.name.toLowerCase().includes(q)
        || (p.description || '').toLowerCase().includes(q)
        || (p.material || '').toLowerCase().includes(q)
        || (p.category?.name || '').toLowerCase().includes(q)
    );
  }

  return results;
}

export async function fetchProductBySlug(slug) {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_PRODUCTS.find((p) => p.slug === slug) || null;
  }

  const { data, error } = await supabase
    .from('products')
    .select(`
      *,
      category:categories(id, name, slug, description),
      variants:product_variants(id, variant_name, size, material, price, discounted_price, stock_quantity, is_active, display_order),
      reviews:product_reviews(id, author_name, rating, comment, is_verified_purchase, is_approved, created_at)
    `)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return {
    ...data,
    variants: (data.variants || [])
      .filter((v) => v.is_active)
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0)),
    reviews: (data.reviews || []).filter((r) => r.is_approved),
  };
}

export async function fetchTestimonials() {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_TESTIMONIALS;
  }
  const { data, error } = await supabase
    .from('testimonials')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });

  if (error) return [];
  return data || [];
}

export async function submitContactMessage({ name, email, phone, subject, message }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Contact form submission requires Supabase to be configured. Please add your Supabase credentials in .env.'
    );
  }
  const { error } = await supabase.from('contact_messages').insert({
    name: name.trim(),
    email: email.trim(),
    phone: (phone || '').trim(),
    subject: (subject || 'General Inquiry').trim(),
    message: message.trim(),
  });
  if (error) throw new Error(error.message);
}

export async function submitProductReview({ productId, userId, authorName, rating, comment }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Reviews require Supabase authentication.');
  }
  const { error } = await supabase.from('product_reviews').insert({
    product_id: productId,
    user_id: userId,
    author_name: authorName.trim(),
    rating: Number(rating),
    comment: comment.trim(),
    is_approved: false,
  });
  if (error) throw new Error(error.message);
}
