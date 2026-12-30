/**
 * Edge Function: get-upload-url
 *
 * Issues a single-use signed upload URL for the PRIVATE `customer-uploads` bucket.
 * Validates MIME type (JPG/JPEG/PNG/WebP), file size (<= 8 MB), and assigns a
 * unique server-generated path so uploads can never collide or overwrite.
 */

import { createServiceClient } from '../_shared/supabase.js';
import {
  getOptionalUser,
  handleCorsPreflight,
  jsonResponse,
} from '../_shared/http.js';
import {
  extensionForMime,
  validateUploadMetadata,
} from '../_shared/pricing.js';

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
    const body = await req.json();
    const mimeType = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const fileSize = Number(body?.fileSize);
    const fileName = typeof body?.fileName === 'string' ? body.fileName.trim() : '';

    const check = validateUploadMetadata({ mimeType, fileSize, fileName });
    if (!check.valid) {
      return jsonResponse(req, 400, { error: check.errors[0], details: check.errors });
    }

    const ext = extensionForMime(mimeType);
    if (!ext) {
      return jsonResponse(req, 400, { error: 'Unsupported image format.' });
    }

    const user = await getOptionalUser(req, supabase);
    const folder = user ? user.id : 'guest';
    const objectPath = `${folder}/${crypto.randomUUID()}.${ext}`;

    const { data, error } = await supabase.storage
      .from('customer-uploads')
      .createSignedUploadUrl(objectPath);

    if (error || !data?.signedUrl) {
      console.error('Signed upload URL error:', error?.message);
      return jsonResponse(req, 500, { error: 'Unable to prepare secure photo upload.' });
    }

    return jsonResponse(req, 200, {
      objectPath,
      signedUrl: data.signedUrl,
      token: data.token,
    });
  } catch (err) {
    console.error('get-upload-url error:', err?.message);
    return jsonResponse(req, 500, { error: 'Unexpected error preparing image upload.' });
  }
});
