/**
 * Edge Function: get-signed-asset-url
 *
 * Returns a short-lived signed READ URL (10 min expiry) for private customer
 * customization photos in `customer-uploads`.
 *
 * Access granted ONLY to:
 *   1. Authorized admins.
 *   2. Authenticated owner of the path (`<user.id>/...`).
 */

import { createServiceClient } from '../_shared/supabase.js';
import {
  getOptionalUser,
  handleCorsPreflight,
  jsonResponse,
} from '../_shared/http.js';

Deno.serve(async (req) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed.' });
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch {
    return jsonResponse(req, 500, { error: 'Server configuration error.' });
  }

  try {
    const user = await getOptionalUser(req, supabase);
    if (!user) {
      return jsonResponse(req, 401, { error: 'Authentication required to view private images.' });
    }

    const body = await req.json();
    const objectPath = typeof body?.objectPath === 'string' ? body.objectPath.trim() : '';

    if (!objectPath || objectPath.includes('..') || !/^([a-f0-9-]+|guest)\/[a-zA-Z0-9._-]+$/.test(objectPath)) {
      return jsonResponse(req, 400, { error: 'Invalid image path.' });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .maybeSingle();

    const isAdmin = profile?.role === 'admin' && profile?.is_active === true;
    const isOwner = objectPath.startsWith(`${user.id}/`);

    if (!isAdmin && !isOwner) {
      return jsonResponse(req, 403, { error: 'You are not authorized to access this photograph.' });
    }

    const { data, error } = await supabase.storage
      .from('customer-uploads')
      .createSignedUrl(objectPath, 600); // 10 minutes TTL

    if (error || !data?.signedUrl) {
      return jsonResponse(req, 404, { error: 'Photograph could not be retrieved.' });
    }

    return jsonResponse(req, 200, { signedUrl: data.signedUrl, expiresIn: 600 });
  } catch (err) {
    console.error('get-signed-asset-url error:', err?.message);
    return jsonResponse(req, 500, { error: 'Unable to generate secure image URL.' });
  }
});
